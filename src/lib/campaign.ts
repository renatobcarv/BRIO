// Campanha: um objetivo principal com prazo (12, 16 ou 26 semanas), dividido em 4 pilares.
// Cada pilar tem alvos medidos sozinhos pelos registros do BRIO. A meta desce em cascata:
// campanha → semana (cota com recuperação do atraso) → dia (o que falta ÷ dias que restam).
// Lógica pura e testável: sem banco, sem IA. Os números nunca vêm da IA.

import type { Facts } from "./sistema.ts";

export type Pillar = "corpo" | "mente" | "financas" | "espirito";
export type MetricKind = "peso" | "treinos" | "estudo" | "leitura" | "biblia" | "pioneiro" | "guardar" | "gastos" | "manual";
export type Per = "total" | "semana" | "mes";

export type Goal = { id: string; pillar: Pillar; kind: MetricKind; label: string; target: number; start?: number; per: Per };
export type Review = { worked: string; stuck: string; change: string; at: string };
export type Campaign = {
  id: string; name: string; identity: string; startDate: string; weeks: number; mode: "normal" | "caverna";
  goals: Goal[]; createdAt: string; manual?: Record<string, string[]>; reviews?: Record<string, Review>; endedAt?: string;
};

export const PILLARS: Record<Pillar, { label: string; color: string; sub: string }> = {
  corpo: { label: "Corpo", color: "#ff6b4a", sub: "peso, treino, alimentação" },
  mente: { label: "Mente", color: "#5ac8fa", sub: "estudo e leitura" },
  financas: { label: "Finanças", color: "#30d158", sub: "guardar e gastar certo" },
  espirito: { label: "Espírito", color: "#c7a6ff", sub: "Bíblia e ministério" },
};
export const PILLAR_ORDER: Pillar[] = ["corpo", "mente", "financas", "espirito"];

/** Métricas que o BRIO mede sozinho. `better`: "up" = mais é melhor, "down" = menos é melhor. */
export const METRICS: Record<MetricKind, { label: string; unit: string; pillar: Pillar; per: Per; def: number; step: number; better: "up" | "down"; href: string; fact?: keyof Facts; days?: boolean }> = {
  peso: { label: "Peso", unit: "kg", pillar: "corpo", per: "total", def: 80, step: 0.5, better: "down", href: "/status?aba=corpo&sub=peso" },
  treinos: { label: "Treinos", unit: "treinos", pillar: "corpo", per: "semana", def: 4, step: 1, better: "up", href: "/treino", fact: "treino", days: true },
  estudo: { label: "Estudo", unit: "min", pillar: "mente", per: "semana", def: 300, step: 15, better: "up", href: "/estudos", fact: "estudo" },
  leitura: { label: "Leitura", unit: "páginas", pillar: "mente", per: "semana", def: 70, step: 5, better: "up", href: "/livros", fact: "leitura" },
  biblia: { label: "Bíblia", unit: "dias", pillar: "espirito", per: "semana", def: 6, step: 1, better: "up", href: "/espiritual?aba=biblia", fact: "biblia", days: true },
  pioneiro: { label: "Ministério", unit: "min", pillar: "espirito", per: "mes", def: 900, step: 30, better: "up", href: "/pioneiro", fact: "pioneiro" },
  guardar: { label: "Guardar", unit: "R$", pillar: "financas", per: "mes", def: 500, step: 50, better: "up", href: "/financas?aba=caixinhas" },
  gastos: { label: "Limite de gastos", unit: "R$", pillar: "financas", per: "semana", def: 400, step: 50, better: "down", href: "/financas?aba=lancamentos" },
  manual: { label: "Compromisso", unit: "dias", pillar: "corpo", per: "semana", def: 5, step: 1, better: "up", href: "/sistema/campanha", days: true },
};

const D = (iso: string) => Date.parse(iso + "T12:00:00Z");
export const addDays = (iso: string, n: number) => new Date(D(iso) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((D(a) - D(b)) / 864e5);
const WEEKS_PER_MONTH = 52 / 12;

/** Converte a meta do alvo para "por semana" (o total é tratado à parte). */
export const weeklyOf = (g: Goal) => (g.per === "mes" ? g.target / WEEKS_PER_MONTH : g.target);

export type MeasureInput = {
  facts: Map<string, Facts>;
  weights: { date: string; kg: number }[];
  savedNow: number;
  spendByDay: Map<string, number>;
};

/** Quanto do alvo foi feito entre duas datas (inclusive). */
export function doneBetween(g: Goal, c: Campaign, inp: MeasureInput, from: string, to: string): number {
  const m = METRICS[g.kind];
  if (g.kind === "gastos") { let s = 0; for (let d = from; d <= to; d = addDays(d, 1)) s += inp.spendByDay.get(d) ?? 0; return s; }
  if (g.kind === "manual") { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (c.manual?.[d]?.includes(g.id)) n++; return n; }
  if (!m.fact) return 0;
  let s = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) { const v = inp.facts.get(d)?.[m.fact] ?? 0; s += m.days ? (v > 0 ? 1 : 0) : v; }
  return s;
}

export type GoalView = {
  goal: Goal; pillar: Pillar; label: string; unit: string; href: string;
  quota: number; done: number; pct: number; left: number; today: number;
  total?: { start: number; target: number; current: number | null; expected: number; pct: number };
  note: string;
};
export type WeekView = { n: number; from: string; to: string; score: number | null };
export type CampaignView = {
  c: Campaign; week: number; weeks: number; weekFrom: string; weekTo: string; dayOfWeek: number; daysLeftWeek: number;
  daysLeft: number; progress: number; score: number; goals: GoalView[]; pillars: Record<Pillar, number | null>;
  history: WeekView[]; ended: boolean; needReview: boolean;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("pt-BR");

/** Placar de UMA semana para um alvo (sem a recuperação de atraso). Usado no histórico. */
function weekPct(g: Goal, c: Campaign, inp: MeasureInput, from: string, to: string): number | null {
  if (g.per === "total") return null;
  const q = weeklyOf(g), done = doneBetween(g, c, inp, from, to);
  if (METRICS[g.kind].better === "down") return done <= q ? 1 : clamp01(2 - done / q);
  return q > 0 ? clamp01(done / q) : null;
}

/** A visão completa da Campanha hoje: semana atual, cotas com recuperação, pilares, histórico. */
export function campaignView(c: Campaign, inp: MeasureInput, today: string): CampaignView {
  const elapsed = Math.max(0, daysBetween(today, c.startDate));
  const weeks = c.weeks, ended = !!c.endedAt || elapsed >= weeks * 7;
  const week = Math.min(weeks, Math.floor(elapsed / 7) + 1);
  const weekFrom = addDays(c.startDate, (week - 1) * 7), weekTo = addDays(weekFrom, 6);
  const dayOfWeek = Math.min(7, daysBetween(today, weekFrom) + 1), daysLeftWeek = Math.max(1, 8 - dayOfWeek);
  const end = addDays(c.startDate, weeks * 7 - 1), daysLeft = Math.max(0, daysBetween(end, today));
  const progress = clamp01(elapsed / (weeks * 7));
  const weeksLeft = Math.max(1, weeks - week + 1);
  const latestKg = [...inp.weights].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.kg ?? null;

  const goals: GoalView[] = c.goals.map((g) => {
    const m = METRICS[g.kind];
    if (g.per === "total") {
      const firstKg = [...inp.weights].sort((a, b) => a.date.localeCompare(b.date))[0]?.kg ?? null;
      const start = g.start ?? firstKg ?? latestKg ?? g.target, current = latestKg;
      const expected = start + (g.target - start) * Math.min(1, week / weeks);
      const span = g.target - start, pct = current == null ? 0 : span === 0 ? 1 : clamp01((current - start) / span);
      const onTrack = current == null ? null : m.better === "down" ? current <= expected + 0.05 : current >= expected - 0.05;
      return {
        goal: g, pillar: g.pillar, label: g.label || m.label, unit: m.unit, href: m.href, quota: expected, done: current ?? start, pct, left: Math.abs(g.target - (current ?? start)), today: 0,
        total: { start, target: g.target, current, expected, pct },
        note: current == null ? "Registre seu peso para medir" : onTrack ? `No ritmo: meta da semana ${fmt(expected)} ${m.unit}` : `Atrás do ritmo: era para estar em ${fmt(expected)} ${m.unit}`,
      };
    }
    const base = weeklyOf(g);
    if (g.kind === "guardar") {
      // Acumulado: o que entrou nas caixinhas desde o início contra o que já devia ter entrado até o fim desta semana.
      const saved = Math.max(0, inp.savedNow - (g.start ?? 0)), expected = base * week, left = Math.max(0, expected - saved);
      return { goal: g, pillar: g.pillar, label: g.label || m.label, unit: m.unit, href: m.href, quota: expected, done: saved, left, pct: expected > 0 ? clamp01(saved / expected) : 1, today: 0,
        total: { start: 0, target: base * weeks, current: saved, expected, pct: clamp01(saved / (base * weeks)) },
        note: left <= 0 ? "Em dia com o que devia guardar" : `Faltam R$ ${fmt(left)} para ficar em dia` };
    }
    if (m.better === "down") {
      const done = doneBetween(g, c, inp, weekFrom, today), left = base - done;
      return { goal: g, pillar: g.pillar, label: g.label || m.label, unit: m.unit, href: m.href, quota: base, done, left: Math.max(0, left), pct: done <= base ? 1 : clamp01(2 - done / base),
        today: Math.max(0, left) / daysLeftWeek, note: left >= 0 ? `Cabem ${fmt(left / daysLeftWeek)} ${m.unit} por dia até domingo` : `Passou ${fmt(-left)} ${m.unit} do limite` };
    }
    // Cota com recuperação: o atraso das semanas anteriores é dividido pelas semanas que restam (teto +25%).
    const before = week > 1 ? doneBetween(g, c, inp, c.startDate, addDays(weekFrom, -1)) : 0;
    const owed = Math.max(0, base * (week - 1) - before);
    const quota = Math.min(m.days ? 7 : Infinity, roundUp(Math.min(base * 1.25, base + owed / weeksLeft), m.step));
    const done = doneBetween(g, c, inp, weekFrom, today), left = Math.max(0, quota - done);
    const doneToday = doneBetween(g, c, inp, today, today);
    const need = m.days ? (left > 0 && doneToday === 0 ? 1 : 0) : roundUp(left / daysLeftWeek, m.step);
    return {
      goal: g, pillar: g.pillar, label: g.label || m.label, unit: m.unit, href: m.href, quota, done, left, pct: quota > 0 ? clamp01(done / quota) : 1, today: need,
      note: left <= 0 ? "Cota da semana batida" : m.days && left > daysLeftWeek - (doneToday > 0 ? 1 : 0) ? `Faltam ${fmt(left)}: faça todos os dias que restam`
        : `Faltam ${fmt(left)} ${m.unit} · restam ${daysLeftWeek} ${daysLeftWeek === 1 ? "dia" : "dias"}${owed > 0 ? " (inclui atraso)" : ""}`,
    };
  });

  const pillars = Object.fromEntries(PILLAR_ORDER.map((p) => {
    const gs = goals.filter((g) => g.pillar === p);
    return [p, gs.length ? gs.reduce((a, g) => a + g.pct, 0) / gs.length : null];
  })) as Record<Pillar, number | null>;
  const active = goals.length ? goals : [];
  // Placar da semana = média dos alvos, com a parte do tempo já passada pesando (não pune segunda-feira).
  const raw = active.length ? active.reduce((a, g) => a + g.pct, 0) / active.length : 0;
  const score = clamp01(raw);

  const history: WeekView[] = [];
  for (let n = 1; n <= weeks; n++) {
    const from = addDays(c.startDate, (n - 1) * 7), to = addDays(from, 6);
    if (n > week) { history.push({ n, from, to, score: null }); continue; }
    if (n === week) { history.push({ n, from, to, score }); continue; }
    const ps = c.goals.map((g) => weekPct(g, c, inp, from, to)).filter((x): x is number => x != null);
    history.push({ n, from, to, score: ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null });
  }
  const lastFull = week - 1;
  const needReview = !ended && ((dayOfWeek >= 7 && !c.reviews?.[String(week)]) || (lastFull >= 1 && !c.reviews?.[String(lastFull)] && dayOfWeek <= 2));
  return { c, week, weeks, weekFrom, weekTo, dayOfWeek, daysLeftWeek, daysLeft, progress, score, goals, pillars, history, ended, needReview };
}

function roundUp(x: number, step: number) { return step <= 0 ? x : Math.ceil(x / step - 1e-9) * step; }

/** Cascata para o dia: o quanto cada missão do Sistema precisa render hoje para a Campanha andar. */
export function dailyNeeds(v: CampaignView): Partial<Record<"treino" | "estudo" | "leitura" | "biblia" | "pioneiro", { target: number; why: string }>> {
  const map: Record<string, "treino" | "estudo" | "leitura" | "biblia" | "pioneiro"> = { treinos: "treino", estudo: "estudo", leitura: "leitura", biblia: "biblia", pioneiro: "pioneiro" };
  const out: ReturnType<typeof dailyNeeds> = {};
  if (v.ended) return out;
  for (const g of v.goals) {
    const k = map[g.goal.kind]; if (!k || g.today <= 0) continue;
    out[k] = { target: g.today, why: `Campanha · ${PILLARS[g.pillar].label}: ${g.note.toLowerCase()}.` };
  }
  return out;
}

/** Resumo curto para a IA (Vigia) cobrar pelo placar da semana. */
export function campaignBrief(v: CampaignView) {
  return {
    campanha: v.c.name, semana: `${v.week} de ${v.weeks}`, diasRestantes: v.daysLeft, placarSemana: Math.round(v.score * 100) + "%",
    alvos: v.goals.map((g) => ({ pilar: PILLARS[g.pillar].label, alvo: g.label, situacao: g.note, href: g.href })),
  };
}

/** Uma Campanha nova com os padrões sensatos (a pessoa ajusta tudo no app). */
export function newCampaign(today: string, kg: number | null): Campaign {
  const g = (kind: MetricKind, target?: number, extra: Partial<Goal> = {}): Goal => ({ id: kind, pillar: METRICS[kind].pillar, kind, label: METRICS[kind].label, target: target ?? METRICS[kind].def, per: METRICS[kind].per, ...extra });
  return {
    id: `c${today.replaceAll("-", "")}`, name: "", identity: "", startDate: today, weeks: 16, mode: "normal", createdAt: today,
    goals: [g("peso", kg ? Math.round((kg - 8) * 2) / 2 : 80, { start: kg ?? undefined }), g("treinos"), g("estudo"), g("guardar"), g("biblia")],
  };
}

/** Sanea o que vem do formulário: alvos coerentes, sem duplicados, no máximo 2 por pilar. */
export function sanitize(c: Campaign): Campaign {
  const seen = new Set<string>(), per: Record<string, number> = {};
  const goals = c.goals.filter((g) => {
    if (!(g.kind in METRICS) || !(g.pillar in PILLARS) || !Number.isFinite(g.target) || g.target <= 0) return false;
    const key = g.kind === "manual" ? g.id : g.kind; if (seen.has(key)) return false; seen.add(key);
    per[g.pillar] = (per[g.pillar] ?? 0) + 1; return per[g.pillar] <= 2;
  }).map((g) => ({ ...g, per: METRICS[g.kind].per, label: String(g.label || METRICS[g.kind].label).slice(0, 40) }));
  return { ...c, name: c.name.trim().slice(0, 60), identity: c.identity.trim().slice(0, 140), weeks: [12, 16, 26].includes(c.weeks) ? c.weeks : 16, mode: c.mode === "caverna" ? "caverna" : "normal", goals };
}
