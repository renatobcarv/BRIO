import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Settings } from "./settings";
import { aiJSON } from "./ai/providers";
import { accessToken, googleReady, listAll } from "./google";
import { campaignBrief, campaignView, dailyNeeds, daysBetween as cDays, type Campaign, type CampaignView } from "./campaign.ts";
import { questXp, type QuestPrefs } from "./quest.ts";
import {
  CATALOG, NO_FACTS, clampDiff, deadlineOf, completionRate, corrections, gaps, hiddenMission, isDone, rankOf, recalibrate, ruleMissions, ruleNotes, streakOf, trimDays, weekKey,
  type Day, type Facts, type Mission, type Note, type Profile, type SistemaPrefs,
} from "./sistema.ts";

const shift = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const spDate = (iso: string) => new Date(Date.parse(iso) - 3 * 36e5).toISOString().slice(0, 10);

/** Registros reais por dia (últimos n dias) para conferir as missões automaticamente. */
export async function factsByDay(sb: SupabaseClient, s: Settings, today: string, n = 14): Promise<Map<string, Facts>> {
  const from = shift(today, -n);
  const q = async <T,>(p: PromiseLike<{ data: T[] | null; error: unknown }>) => { const r = await p; return r.error ? [] : r.data ?? []; };
  const [w, b, st, wa, sl, rs, me, pi, fi, ca] = await Promise.all([
    q<{ date: string }>(sb.from("workouts").select("date").gte("date", from)),
    q<{ date_read: string }>(sb.from("bible_reading").select("date_read").gte("date_read", from)),
    q<{ date: string; minutes: number }>(sb.from("study_entries").select("date,minutes").gte("date", from)),
    q<{ date: string; ml: number }>(sb.from("water_logs").select("date,ml").gte("date", from)),
    q<{ date: string; hours: number }>(sb.from("sleep_logs").select("date,hours").gte("date", from)),
    q<{ date: string; from_page: number; to_page: number }>(sb.from("reading_sessions").select("date,from_page,to_page").gte("date", from)),
    q<{ date: string }>(sb.from("meals").select("date").eq("done", true).gte("date", from)),
    q<{ date: string; minutes: number }>(sb.from("pioneer_entries").select("date,minutes").gte("date", from)),
    q<{ created_at: string }>(sb.from("finance_items").select("created_at").gte("created_at", from + "T03:00:00Z")),
    q<{ date: string; done: boolean | null; start_time: string | null }>(sb.from("calendar_events").select("date,done,start_time").gte("date", from)),
  ]);
  const m = new Map<string, Facts>();
  const at = (d: string) => { let f = m.get(d); if (!f) { f = { ...NO_FACTS }; m.set(d, f); } return f; };
  for (const x of w) at(x.date).treino++;
  for (const x of questXp(((s.prefs as { quest?: QuestPrefs }).quest) ?? {})) if (x.date >= from) at(x.date).treino++;
  for (const x of b) at(x.date_read).biblia++;
  for (const x of st) at(x.date).estudo += Number(x.minutes) || 0;
  for (const x of wa) at(x.date).agua += Number(x.ml) || 0;
  for (const x of sl) at(x.date).sono = Math.max(at(x.date).sono, Number(x.hours) || 0);
  for (const x of rs) at(x.date).leitura += Math.max(0, x.to_page - x.from_page);
  for (const x of me) at(x.date).refeicoes++;
  for (const x of pi) at(x.date).pioneiro += Number(x.minutes) || 0;
  for (const x of fi) at(spDate(x.created_at)).financas++;
  for (const x of ca) { at(x.date).agendaTotal++; if (x.done) at(x.date).agenda++; }
  // Compromissos do Google marcados como feitos no BRIO
  for (const [d, ids] of Object.entries(((s.prefs as { gdone?: Record<string, string[]> }).gdone) ?? {})) if (d >= from && Array.isArray(ids)) at(d).agenda += ids.length;
  return m;
}

/** Lê a Campanha ativa e mede tudo pelos registros. null = ainda não há Campanha. */
export async function loadCampaign(sb: SupabaseClient, s: Settings, today: string): Promise<CampaignView | null> {
  const c = ((s.prefs as { sistema?: SistemaPrefs & { campaign?: Campaign } }).sistema)?.campaign;
  if (!c?.startDate || !c.goals?.length) return null;
  const n = Math.min(200, Math.max(1, cDays(today, c.startDate) + 1));
  const [facts, w, sv, fi] = await Promise.all([
    factsByDay(sb, s, today, n),
    sb.from("weight_logs").select("date,kg").gte("date", c.startDate).order("date"),
    sb.from("savings_boxes").select("saved"),
    sb.from("finance_items").select("date,amount,kind").gte("date", c.startDate).neq("kind", "receita"),
  ]);
  const spendByDay = new Map<string, number>();
  for (const r of (fi.error ? [] : fi.data ?? []) as { date: string | null; amount: number }[]) if (r.date) spendByDay.set(r.date, (spendByDay.get(r.date) ?? 0) + Number(r.amount));
  return campaignView(c, {
    facts,
    weights: ((w.error ? [] : w.data ?? []) as { date: string; kg: number }[]).map((x) => ({ date: x.date, kg: Number(x.kg) })),
    savedNow: ((sv.error ? [] : sv.data ?? []) as { saved: number }[]).reduce((a, x) => a + Number(x.saved || 0), 0),
    spendByDay,
  }, today);
}

type AiOut = { briefing: string; missions: { id: string; title: string; detail: string; target: number; deadline: string }[] };

/** A IA personaliza as missões do dia (título, porquê, meta e prazo) dentro dos limites das regras. Se falhar, ficam as regras. */
async function personalize(provider: string | null | undefined, p: Profile, base: Mission[], ctx: { today: string; rate: number | null; streak: number; agenda: string[]; rank: string; agora: string; diaSemana: string; treino: string | null }): Promise<AiOut | null> {
  if (!base.length) return null;
  const sys = `Você é o SISTEMA do BRIO: uma voz que acompanha a pessoa todos os dias, em português do Brasil. Tom ${p.tone === "duro" ? "direto e exigente, sem ofender" : "firme e encorajador"}.
Personalize as missões do dia: título curto e concreto (até 60 caracteres), "detail" com o porquê em 1 frase ligada ao propósito da pessoa, meta e prazo.
Regras: mantenha os mesmos ids; a meta pode variar no máximo 25% da sugerida; prazos no formato HH:MM, DEPOIS do horário atual ("agora"), antes do horário de dormir e fora dos compromissos da agenda (ex.: trabalho). Nunca diga que a manhã está livre se já passou dela.
"briefing": 2 frases de abertura do dia, citando o propósito e algo concreto da agenda se houver. Nada de símbolos religiosos, signos ou superstição. Sem emojis.`;
  const user = JSON.stringify({ hoje: ctx.today, diaSemana: ctx.diaSemana, agora: ctx.agora, treinoPlanejadoHoje: ctx.treino ?? "descanso", proposito: p.purpose, identidade: p.identity, rotina: { acorda: p.wake, dorme: p.sleep, trabalho: [p.workStart, p.workEnd], minutosLivres: p.free },
    pontosFracos: p.weak, rank: ctx.rank, sequencia: ctx.streak, cumprimento7dias: ctx.rate, agendaHoje: ctx.agenda.slice(0, 12),
    missoes: base.map((m) => ({ id: m.id, tipo: m.kind, titulo: m.title, meta: m.target, unidade: m.unit, prazo: m.deadline, origem: m.source })) });
  const r = await within(aiJSON<AiOut>(provider, sys, user, { type: "object", properties: { briefing: { type: "string" }, missions: { type: "array", items: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, detail: { type: "string" }, target: { type: "number" }, deadline: { type: "string" } }, required: ["id", "title", "detail", "target", "deadline"] } } }, required: ["briefing", "missions"] }, 1500), 18000);
  return r && !("error" in r) ? r : null;
}

/** Nunca deixa a IA ou o Google travarem a tela: passou do tempo, segue sem eles. */
const within = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
const nowSP = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const DOW = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** O que o dia real tem: compromissos (BRIO + todas as agendas do Google, ex.: trabalho) e se hoje é dia de treino no plano. */
async function contextToday(sb: SupabaseClient, s: Settings, today: string) {
  const d = new Date(today + "T12:00:00Z").getUTCDay();
  const ev = await sb.from("calendar_events").select("title,start_time,end_time,google_id").eq("date", today).order("start_time");
  const items: { t: string; e: string | null; title: string }[] = (ev.data ?? []).map((e) => ({ t: (e.start_time as string | null)?.slice(0, 5) ?? "", e: (e.end_time as string | null)?.slice(0, 5) ?? null, title: e.title as string }));
  if (googleReady()) {
    try {
      const gc = await sb.from("google_calendar").select("refresh_token,calendar_id").maybeSingle();
      if (gc.data) {
        const got = await within((async () => listAll(await accessToken(gc.data!.refresh_token as string), gc.data!.calendar_id as string, today, today))(), 6000);
        const events = got?.events ?? [];
        for (const g of events) if (!g.fromBrio && !g.cancelled && g.date === today && !items.some((x) => x.title === g.title && x.t === (g.start_time ?? "").slice(0, 5)))
          items.push({ t: (g.start_time ?? "").slice(0, 5), e: g.end_time?.slice(0, 5) ?? null, title: g.title });
      }
    } catch { /* Google fora do ar: segue só com a agenda do BRIO */ }
  }
  items.sort((a, b) => (a.t || "99").localeCompare(b.t || "99"));
  const plan = s.workout_plan?.days?.[String(d)] ?? [];
  const split = (s.workout_split ?? []).find((x) => x.dow === d);
  const treino = plan.length ? (split?.label || split?.focus || plan.slice(0, 3).map((x) => x.name).join(", ")) : null;
  return { diaSemana: DOW[d], agenda: items.map((x) => `${x.t || "dia todo"}${x.e ? `–${x.e}` : ""} ${x.title}`), treino };
}

type VigiaOut = { notes: Note[] };
/** O Vigia: lê tudo o que a pessoa fez (ou deixou de fazer) e fala com ela. Roda sozinho algumas vezes por dia. */
async function vigiar(p: Profile, g: ReturnType<typeof gaps>, ctx: { hora: string; feitas: number; total: number; pendentes: string[]; rate: number | null; streak: number; agenda: string[]; diaSemana: string; treino: string | null; treinou: boolean; campanha: ReturnType<typeof campaignBrief> | null }): Promise<Note[] | null> {
  const sys = `Você é o SISTEMA do BRIO, acompanhante autônomo que vigia a vida da pessoa e cobra, em português do Brasil. Tom ${p.tone === "duro" ? "direto e exigente, sem ofender" : "firme e encorajador"}.
Com base nos dados, escreva de 1 a 4 avisos curtos (até 160 caracteres cada), do mais urgente ao menos:
- "cobranca": área parada há vários dias ou padrão ruim (ex.: "3 dias sem estudar..."). Seja específico com números.
- "alerta": algo que ainda dá para salvar hoje (missões pendentes perto do prazo, hora avançada).
- "elogio": só se houver algo real para reconhecer.
Se houver campanha, ela é o objetivo principal: cobre pelo placar da semana dela (ex.: "faltam 2 treinos e restam 3 dias"). Considere a hora atual: nunca sugira horário que já passou. Considere a agenda do dia (trabalho e compromissos ocupam o tempo; sugira as janelas livres). Treino: se hoje é descanso no plano, não cobre treino de hoje; se é dia de treino e ainda não treinou, diga qual treino é. Ligue ao propósito da pessoa quando fizer sentido. Use o href da área correspondente. Sem emojis, sem símbolos religiosos, signos ou superstição.`;
  const user = JSON.stringify({ agora: ctx.hora, diaSemana: ctx.diaSemana, agendaHoje: ctx.agenda.slice(0, 15), treinoPlanejadoHoje: ctx.treino ?? "descanso", jaTreinouHoje: ctx.treinou, proposito: p.purpose, pontosFracos: p.weak, missoesHoje: { feitas: ctx.feitas, total: ctx.total, pendentes: ctx.pendentes }, cumprimento7dias: ctx.rate, sequencia: ctx.streak, campanha: ctx.campanha,
    areas: g.map((x) => ({ area: x.area, acao: x.what, diasParado: x.idle ?? "14+", href: x.href })) });
  const r = await within(aiJSON<VigiaOut>("gemini", sys, user, { type: "object", properties: { notes: { type: "array", items: { type: "object", properties: { area: { type: "string" }, level: { type: "string", enum: ["cobranca", "alerta", "elogio"] }, text: { type: "string" }, href: { type: "string" } }, required: ["area", "level", "text", "href"] } } }, required: ["notes"] }, 800), 12000);
  if (!r || "error" in r || !Array.isArray(r.notes) || !r.notes.length) return null;
  const hrefs = new Set([...g.map((x) => x.href), "/sistema", "/agenda", "/sistema/campanha", "/financas?aba=caixinhas", "/financas?aba=lancamentos", "/pioneiro", "/status?aba=corpo&sub=peso"]);
  return r.notes.slice(0, 4).map((n) => ({ area: String(n.area).slice(0, 20), level: (["cobranca", "alerta", "elogio"].includes(n.level) ? n.level : "alerta") as Note["level"], text: String(n.text).slice(0, 200), href: hrefs.has(n.href) ? n.href : "/sistema" }));
}

/** Prazo novo para missão gerada tarde: daqui a 2 h, sem passar de 1 h antes de dormir. */
function laterOf(agora: string, sleep: string) {
  const m = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5), cap = Math.max(m(agora) + 30, m(/^\d{2}:\d{2}$/.test(sleep) ? sleep : "23:00") - 60);
  const v = Math.min(m(agora) + 120, cap, 23 * 60 + 59);
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
}

function merge(base: Mission[], ai: AiOut | null, sleep: string): Mission[] {
  if (!ai) return base;
  const by = new Map(ai.missions.map((m) => [m.id, m]));
  return base.map((m) => {
    const x = by.get(m.id); if (!x) return m;
    const step = m.kind === "manual" ? 1 : CATALOG[m.kind].step;
    const t = Number.isFinite(x.target) ? Math.min(m.target * 1.25, Math.max(m.target * 0.75, x.target)) : m.target;
    const target = m.target === 1 ? 1 : Math.max(step, Math.round(t / step) * step);
    const dl = /^\d{2}:\d{2}$/.test(x.deadline) && x.deadline <= (sleep || "23:59") ? x.deadline : m.deadline;
    return { ...m, title: String(x.title || m.title).slice(0, 80), detail: String(x.detail || m.detail).slice(0, 200), target, deadline: dl };
  });
}

function ruleBriefing(p: Profile, n: number, streak: number) {
  const s = streak > 1 ? ` Você está há ${streak} dias sem falhar.` : "";
  return p.tone === "duro" ? `${n} missões hoje. Sem negociação.${s} Lembre por que começou: ${p.purpose.slice(0, 90)}.` : `${n} missões para hoje, uma de cada vez.${s} Tudo isso serve a um propósito: ${p.purpose.slice(0, 90)}.`;
}

/** Garante as missões de hoje, confere tudo com os registros e salva. Devolve o estado completo do Sistema. */
export async function loadSistema(sb: SupabaseClient, s: Settings, today: string, opts: { generate?: boolean; forceVigia?: boolean } = { generate: true }) {
  const sp = ((s.prefs as { sistema?: SistemaPrefs }).sistema ?? {}) as SistemaPrefs;
  const p = sp.profile;
  if (!p) return null;
  const facts = await factsByDay(sb, s, today);
  const F = (d: string) => facts.get(d) ?? NO_FACTS;
  const days: Record<string, Day> = { ...(sp.days ?? {}) };
  let diff = clampDiff(sp.difficulty ?? 1), changed = false;
  const recal = { ...(sp.recal ?? {}) };

  // Recalibração semanal (uma vez por semana, ao abrir na segunda ou depois).
  const wk = weekKey(today);
  if (recal[wk] == null && Object.keys(days).some((d) => d < wk)) {
    const prevWk = weekKey(shift(today, -7));
    diff = recalibrate(diff, completionRate(days, wk, 7), sp.feedback?.[prevWk]);
    recal[wk] = diff; changed = true;
  }

  // Confere os últimos 14 dias (registros feitos depois também contam).
  for (const [d, day] of Object.entries(days)) {
    if (d < shift(today, -14)) continue;
    const done = day.missions.filter((m) => isDone(m, F(d), day.manual)).map((m) => m.id);
    if (done.join() !== day.done.join()) { days[d] = { ...day, done }; changed = true; }
  }

  let ctxDay: Awaited<ReturnType<typeof contextToday>> | null = null;
  // Gera hoje, se ainda não existe.
  if (!days[today] && opts.generate !== false) {
    const f = F(today);
    let ms = [...ruleMissions(p, diff, today, f), ...corrections(days[shift(today, -1)], p, diff, today, f)];
    const hist = [...facts].map(([date, x]) => ({ date, f: x }));
    const hid = hiddenMission(hist, p, today);
    if (hid && !ms.some((m) => m.kind === hid.kind && m.source !== "oculta")) ms.push(hid);
    const r = rankOf(days, today);
    ctxDay = await contextToday(sb, s, today);
    // Cascata da Campanha: o que falta na semana vira a meta de hoje.
    const cv = await loadCampaign(sb, s, today).catch(() => null);
    const needs = cv ? dailyNeeds(cv) : {};
    const mustTrain = !!cv?.goals.find((x) => x.goal.kind === "treinos" && x.left >= cv.daysLeftWeek);
    if (!ctxDay.treino && !f.treino && !mustTrain) { ms = ms.filter((m) => !(m.kind === "treino" && m.source === "base")); delete needs.treino; }
    for (const [k, n] of Object.entries(needs) as [keyof typeof needs, { target: number; why: string }][]) {
      const c = CATALOG[k], i = ms.findIndex((m) => m.kind === k && m.source === "base");
      if (i >= 0) ms[i] = { ...ms[i], target: Math.max(ms[i].target, n.target), title: c.title(Math.max(ms[i].target, n.target)), detail: n.why };
      else if (ms.length < 6) ms.push({ id: k, kind: k, title: c.title(n.target), detail: n.why, target: n.target, unit: c.unit, attr: c.attr, xp: Math.round(c.xp * diff * 1.2), deadline: deadlineOf(k, p, today), source: "base", href: c.href });
    }
    const agora = nowSP();
    const ai = await personalize("gemini", p, ms, { today, rate: completionRate(days, today), streak: r.streak, rank: r.rank.id, agenda: ctxDay.agenda, agora, diaSemana: ctxDay.diaSemana, treino: ctxDay.treino });
    ms = merge(ms, ai, p.sleep).map((m) => (m.deadline <= agora && m.kind !== "sono" ? { ...m, deadline: laterOf(agora, p.sleep) } : m));
    days[today] = { missions: ms, manual: [], done: ms.filter((m) => isDone(m, f, [])).map((m) => m.id), gen: ai ? "ia" : "regras", briefing: ai?.briefing?.slice(0, 400) || ruleBriefing(p, ms.filter((m) => m.source !== "oculta").length, r.streak) };
    changed = true;
  }

  // Vigia: reavalia sozinho a cada 3 horas (missões pendentes, áreas paradas) e fala com a pessoa.
  const td = days[today];
  if (td && opts.generate !== false && (opts.forceVigia || !td.vigia || td.vigia.v !== 2 || Date.now() - Date.parse(td.vigia.at) > 3 * 3600_000)) {
    const g = gaps(facts, today), req = td.missions.filter((m) => m.source !== "oculta"), feitas = req.filter((m) => td.done.includes(m.id)).length;
    const hora = nowSP(), cx = ctxDay ?? await contextToday(sb, s, today);
    const ai = await vigiar(p, g, { hora, feitas, total: req.length, pendentes: req.filter((m) => !td.done.includes(m.id)).map((m) => `${m.title} (até ${m.deadline}${m.deadline <= hora ? ", prazo já passou" : ""})`), rate: completionRate(days, today), streak: rankOf(days, today).streak,
      agenda: cx.agenda, diaSemana: cx.diaSemana, treino: cx.treino, treinou: F(today).treino > 0, campanha: await loadCampaign(sb, s, today).then((v) => (v ? campaignBrief(v) : null)).catch(() => null) });
    days[today] = { ...td, vigia: { at: new Date().toISOString(), notes: ai ?? ruleNotes(g, p.tone, feitas, req.length), gen: ai ? "ia" : "regras", v: 2 } };
    changed = true;
  }

  const next: SistemaPrefs = { ...sp, days: trimDays(days), difficulty: diff, recal };
  if (changed) {
    const { data } = await sb.from("settings").select("prefs").maybeSingle();
    const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
    // Lê de novo na hora de gravar: o que outra tela salvou nesse meio tempo (Campanha, push) não se perde.
    const fresh = (prefs.sistema ?? {}) as SistemaPrefs & { campaign?: unknown; pastCampaigns?: unknown };
    await sb.from("settings").update({ prefs: { ...prefs, sistema: { ...fresh, ...next, campaign: fresh.campaign, pastCampaigns: fresh.pastCampaigns, push: fresh.push ?? next.push } } }).not("id", "is", null);
  }
  const rank = rankOf(next.days!, today);
  return { profile: p, sp: next, today: next.days![today] ?? null, facts: F(today), rank, streak: streakOf(next.days!, today), rate: completionRate(next.days!, today), difficulty: diff,
    needFeedback: new Date(today + "T12:00:00Z").getUTCDay() === 0 && !next.feedback?.[weekKey(today)] && Object.keys(next.days!).length >= 3 };
}
export type SistemaView = Awaited<ReturnType<typeof loadSistema>>;
