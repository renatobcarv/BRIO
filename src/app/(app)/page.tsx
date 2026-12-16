import { redirect } from "next/navigation";
import { CardArt } from "@/components/card-art";
import Link from "next/link";
import { Verse } from "@/components/ui";
import type { Mission } from "@/components/home/missions";
import { accessToken, googleReady, list as listGoogle } from "@/lib/google";
import { DailyText } from "@/components/home/daily-text";
import { HomeHero } from "@/components/home/home-hero";
import { CampanhaCard } from "@/components/campanha/card";
import { loadCampaign } from "@/lib/sistema-data";
import { rankOf as sisRank, type SistemaPrefs } from "@/lib/sistema";
import { addDays, brl, monthLabel, monthStart, todayISO } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { computeStreak } from "@/lib/streak";
import { Streak } from "@/components/home/streak";
import type { CleanPrefs } from "@/lib/challenge";
import { cleanDays, cleanStats, type Mark } from "@/lib/clean";
import { signedPhoto } from "@/lib/storage";
import { goalStats, type GoalRow } from "@/lib/goals";
import { createClient } from "@/lib/supabase/server";
import { loadGame } from "@/lib/game-data";
import { XpProvider } from "@/components/game/xp";
import { QuickActions } from "@/components/home/hero";
import { isOwner } from "@/lib/edition";

export const dynamic = "force-dynamic";


export default async function Hoje() {
  const sb = await createClient();
  // Nome de quem está logado (cadastro grava em user_metadata.name); sem nome, usa o começo do e-mail.
  const { data: me } = await sb.auth.getUser();
  // Tudo aberto; só o Pioneiro é da conta do dono.
  const full = true;
  const raw = String(me.user?.user_metadata?.name ?? me.user?.email?.split("@")[0].split(/[._\-\d]/)[0] ?? "").trim().split(/\s+/)[0];
  const firstName = raw ? raw[0].toUpperCase() + raw.slice(1) : "você";
  const today = todayISO();
  const month = monthStart(today);
  const [s, checks, streakQ, pioneer, pGoal, water, weight, fin, goals, refl, cleanQ] = await Promise.all([
    getSettings(sb),
    sb.from("daily_checks").select("date,item_key").gte("date", addDays(today, -400)).eq("done", true),
    sb.from("streaks").select("*").maybeSingle(),
    sb.from("pioneer_entries").select("minutes").gte("date", month).lte("date", today),
    sb.from("pioneer_month_goals").select("goal_minutes").eq("month", month).maybeSingle(),
    sb.from("water_logs").select("ml").eq("date", today),
    sb.from("weight_logs").select("kg,date").order("date", { ascending: false }).limit(1).maybeSingle(),
    sb.from("finance_items").select("kind,amount,category,paid").eq("month", month),
    sb.from("goals").select("*").order("featured", { ascending: false }).order("deadline", { nullsFirst: false }).limit(3),
    sb.from("journal_entries").select("id").eq("date", today).like("text", "Texto do dia:%").limit(1),
    sb.from("clean_marks").select("date,kind,at:created_at").gte("date", addDays(today, -800)),
  ]);
  // Conta nova (criada com módulos no cadastro) que ainda não fez o onboarding: começa por ele.
  if (s.prefs?.modules && !s.prefs.onboarded) redirect("/boas-vindas");
  // Missões de hoje = agenda do dia (eventos e tarefas), marcáveis na Home e espelhadas no Google Agenda.
  const [evQ, gQ] = await Promise.all([
    sb.from("calendar_events").select("id,title,start_time,end_time,done,kind,google_id").eq("date", today).order("start_time", { ascending: true, nullsFirst: false }),
    sb.from("google_calendar").select("calendar_id").maybeSingle(),
  ]);
  const missions = (evQ.error ? [] : evQ.data ?? []).map((e) => ({ id: e.id as string, title: e.title as string, start_time: (e.start_time as string | null) ?? null, end_time: (e.end_time as string | null) ?? null, done: !!e.done, kind: (e.kind as string) ?? "evento", google: !!e.google_id }));
  const googleOn = !gQ.error && !!gQ.data;
  // Eventos do Google de hoje (os que não vieram do BRIO) e refeições do plano com horário.
  let gToday: Mission[] = [];
  if (googleOn && googleReady()) {
    try {
      const gc = await sb.from("google_calendar").select("refresh_token,calendar_id").maybeSingle();
      const gdone = new Set(((s.prefs?.gdone ?? {}) as Record<string, string[]>)[today] ?? []);
      if (gc.data) gToday = (await listGoogle(await accessToken(gc.data.refresh_token), gc.data.calendar_id, today, today)).filter((e) => !e.fromBrio && !e.cancelled && e.date === today)
        .map((e) => ({ id: `g:${e.id}`, title: e.title, start_time: e.start_time, end_time: e.end_time, done: gdone.has(e.id), kind: "evento", google: true, source: "google" as const }));
    } catch { /* Google fora do ar: segue sem */ }
  }
  const mealsQ = await sb.from("meals").select("slot,done").eq("date", today);
  const mealDone = new Set((mealsQ.data ?? []).filter((m) => m.done).map((m) => m.slot as string));
  const mealItems: Mission[] = s.meal_slots.map((m) => { const r = /(\d{1,2})(?:h|:)(\d{2})?/i.exec(m.label); return r ? { id: `m:${m.key}`, title: m.label.replace(/\s*[·-]?\s*\d{1,2}(h|:)\d{0,2}\s*$/i, "").trim() || m.label, start_time: `${r[1].padStart(2, "0")}:${(r[2] ?? "00").padStart(2, "0")}`, end_time: null, done: mealDone.has(m.key), kind: "refeicao", google: false, source: "refeicao" as const, slot: m.key } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
  const agendaAll: Mission[] = [...missions.map((m) => ({ ...m, source: "brio" as const })), ...gToday, ...mealItems];
  const contactsQ = await sb.from("field_contacts").select("id,name,address").neq("status", "encerrado").order("next_visit", { nullsFirst: false }).limit(30);

  // Sequência
  const keys = s.checklist.map((c) => c.key);
  const byDay = new Map<string, Set<string>>();
  for (const c of checks.data ?? []) { if (!byDay.has(c.date)) byDay.set(c.date, new Set()); byDay.get(c.date)!.add(c.item_key); }
  const complete = new Set([...byDay].filter(([, set]) => keys.every((k) => set.has(k))).map(([d]) => d));
  const st = streakQ.data;
  const excused = new Set<string>(st?.excused_dates ?? []);
  const count = computeStreak({ today, completeDays: complete, excused, resetDate: st?.last_date ?? null });
  const best = Math.max(st?.best ?? 0, count);
  if (st && best > st.best) await sb.from("streaks").update({ best, count }).eq("id", st.id);
  // Dias limpos + semana atual (seg → dom)
  const marks = (cleanQ.error ? [] : cleanQ.data ?? []) as Mark[];
  const clean = cleanStats(marks, today);
  const cleanSet = new Set(cleanDays(marks, today, Date.now()));
  const monday = addDays(today, -((new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i), m = marks.find((x) => x.date === d);
    return { date: d, label: ["S", "T", "Q", "Q", "S", "S", "D"][i], today: d === today,
      state: (d > today ? "future" : m?.kind === "recaida" ? "relapse" : cleanSet.has(d) ? "done" : "none") as "done" | "relapse" | "none" | "future" };
  });

  // Finanças do mês
  const items = (fin.data ?? []).map((f) => ({ ...f, amount: Number(f.amount) }));
  const income = items.filter((f) => f.kind === "receita").reduce((a, f) => a + f.amount, 0);
  const spent = items.filter((f) => f.kind !== "receita").reduce((a, f) => a + f.amount, 0);
  const pending = items.filter((f) => f.kind !== "receita" && f.paid === false).reduce((a, f) => a + f.amount, 0);
  const left = income - spent;
  const catMap = new Map(s.finance_categories.map((c) => [c.key, c]));
  const byCat = new Map<string, number>();
  for (const f of items.filter((f) => f.kind !== "receita")) byCat.set(f.category ?? "outros", (byCat.get(f.category ?? "outros") ?? 0) + f.amount);
  const topCats = [...byCat].sort((a, b) => b[1] - a[1]).slice(0, 3);

  // Outros resumos
  const pMin = (pioneer.data ?? []).reduce((a, r) => a + r.minutes, 0);
  const pGoalMin = pGoal.data?.goal_minutes ?? s.pioneer_goal_minutes;
  const ml = (water.data ?? []).reduce((a, r) => a + r.ml, 0);
  const kg = weight.data ? Number(weight.data.kg) : null;
  const goalList = (goals.data ?? []).map((g) => ({ ...g, target: Number(g.target), current: Number(g.current), start_value: Number(g.start_value) }) as GoalRow);
  const photo = await signedPhoto(sb, s.partner_photo_path);
  const dq = await sb.from("dreams").select("id,title,category,target_date,image_path").is("done_at", null).order("position").order("created_at").limit(5);
  const dreams = dq.error ? [] : dq.data ?? [];
  const dPaths = dreams.map((d) => d.image_path).filter(Boolean) as string[];
  const dSigned = dPaths.length ? (await sb.storage.from("privado").createSignedUrls(dPaths, 3600)).data ?? [] : [];
  const dUrl = (p: string | null) => (p ? dSigned.find((x) => x.path === p)?.signedUrl ?? null : null);
  const dailyText = s.daily_text_date === today ? s.daily_text ?? "" : "";
  const [game, camp] = await Promise.all([loadGame(sb, s, today), loadCampaign(sb, s, today).catch(() => null)]);


  const sy = (s.prefs as { sistema?: SistemaPrefs }).sistema, sd = sy?.days?.[today];
  const sreq = sd?.missions.filter((m) => m.source !== "oculta") ?? [], sok = sreq.filter((m) => sd!.done.includes(m.id)).length;
  const sisRankLetter = sy?.profile ? sisRank(sy.days ?? {}, today).rank.id : undefined;
  const sisLine = !sy?.profile ? "Faça a avaliação do Sistema" : !sd ? "Suas missões de hoje estão prontas" : sok === sreq.length ? "Missões do dia concluídas" : `${sok} de ${sreq.length} missões feitas hoje`;
  const dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const heat = Array.from({ length: dim }, (_, i) => { const d = `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`; return { day: i + 1, on: complete.has(d), today: d === today }; });

  const habDone = [...(byDay.get(today) ?? [])].filter((k) => keys.includes(k)).length;
  const nowHM = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  const hmMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const leftTxt = (t: string) => { const d = hmMin(t) - hmMin(nowHM); return d <= 0 ? "prazo passou" : d >= 60 ? `faltam ${Math.floor(d / 60)}h${String(d % 60).padStart(2, "0")}` : `faltam ${d} min`; };
  const nextMission = sreq.filter((m) => !sd!.done.includes(m.id)).sort((x, y) => x.deadline.localeCompare(y.deadline))[0];
  const nextEvent = agendaAll.filter((e) => !e.done && e.start_time && e.start_time.slice(0, 5) >= nowHM).sort((x, y) => x.start_time!.localeCompare(y.start_time!))[0];
  const agora = nextEvent && (!nextMission || nextEvent.start_time!.slice(0, 5) < nextMission.deadline) && hmMin(nextEvent.start_time!.slice(0, 5)) - hmMin(nowHM) <= 90
    ? { title: nextEvent.title, when: nextEvent.start_time!.slice(0, 5), left: leftTxt(nextEvent.start_time!.slice(0, 5)), sub: "Na sua agenda", href: "/agenda", cta: "Abrir agenda" }
    : nextMission ? { title: nextMission.title, when: `até ${nextMission.deadline}`, left: leftTxt(nextMission.deadline), sub: nextMission.detail, href: nextMission.href ?? "/sistema", cta: nextMission.kind === "manual" ? "Abrir no Sistema" : "Registrar" } : null;
  const vigiaTop = sd?.vigia?.notes.find((n) => n.level === "cobranca") ?? sd?.vigia?.notes[0];

  return (
    <XpProvider initialTotal={game.total} initialToday={game.today}>
      <HomeHero name={firstName} subtitle={sisLine} rank={sisRankLetter}
        cards={[
          { href: "/sistema", label: "Missões", value: `${sok}/${sreq.length}`, sub: sreq.length ? "de hoje" : "abra o Sistema", bars: [{ color: "#fafafa", w: sreq.length ? sok / sreq.length : 0 }, { color: "#27272a", w: sreq.length ? 1 - sok / sreq.length : 1 }] },
          { href: "/sistema#rotina", label: "Hábitos", value: `${habDone}/${keys.length}`, sub: `sequência ${count}`, bars: [{ color: "#fafafa", w: keys.length ? habDone / keys.length : 0 }, { color: "#27272a", w: keys.length ? 1 - habDone / keys.length : 1 }] },
          { href: "#dias-limpos", label: "Dias limpos", value: String(clean.count), sub: `recorde ${clean.best}`, bars: [{ color: clean.todayDone ? "#30d158" : "#27272a", w: 1 }] },
          { href: "/financas", label: "Sobra do mês", value: brl(left), sub: `${brl(income)} entrou`, bars: income > 0 ? [{ color: left >= 0 ? "#fafafa" : "#ff453a", w: Math.max(0, left) / income }, { color: "#3f3f46", w: Math.min(spent, income) / income }] : [{ color: "#27272a", w: 1 }] },
        ]} />
      <div className="stagger home-dash">
      <div className="dash-main min-w-0">
      <div className="rise mb-4"><CampanhaCard v={camp} /></div>
      {/* Agora: o próximo passo */}
      <section className="rise" aria-label="Agora">
        {agora ? <Link href={agora.href} className="glass block p-5">
          <p className="text-[13px] text-muted">Agora{agora.when ? ` · ${agora.when}` : ""}{agora.left ? ` · ${agora.left}` : ""}</p>
          <p className="mt-1 text-[22px] font-semibold leading-tight tracking-[-.02em]">{agora.title}</p>
          {agora.sub && <p className="mt-1 text-[14px] text-muted">{agora.sub}</p>}
          <span className="mt-4 inline-flex h-11 items-center rounded-full bg-[#fafafa] px-5 text-[14px] font-medium text-[#09090b]">{agora.cta}</span>
        </Link> : <div className="glass p-5"><p className="text-[13px] text-muted">Agora</p><p className="mt-1 text-[22px] font-semibold tracking-[-.02em]">{sreq.length ? "Tudo feito por hoje." : "Abra o Sistema para receber as missões."}</p></div>}
        {vigiaTop && <Link href={vigiaTop.href} className="mt-2 flex items-center gap-3 rounded-[16px] border border-white/[.06] bg-[#121214]/70 px-4 py-3 text-[14px]">
          <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: vigiaTop.level === "cobranca" ? "#ff453a" : vigiaTop.level === "alerta" ? "#ff9f0a" : "#30d158" }} />
          <span className="min-w-0 flex-1 truncate">{vigiaTop.text}</span><span className="text-muted">›</span></Link>}
      </section>

      {/* Missões de hoje */}
      {sreq.length > 0 && <section className="rise glass mt-4 p-2" aria-label="Missões de hoje">
        <div className="flex items-baseline justify-between px-3 pb-1 pt-3"><h2 className="text-[20px] font-semibold tracking-[-.02em]">Missões de hoje</h2><Link href="/sistema" className="text-[13px] text-muted">Ver no Sistema ›</Link></div>
        <ul>{[...sreq].sort((x, y) => Number(sd!.done.includes(x.id)) - Number(sd!.done.includes(y.id)) || x.deadline.localeCompare(y.deadline)).map((m) => {
          const ok = sd!.done.includes(m.id), late = !ok && m.deadline < nowHM;
          return <li key={m.id}><Link href={m.href ?? "/sistema"} className="flex min-h-14 items-center gap-3 rounded-[14px] px-3 hover:bg-white/[.04]">
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[12px] ${ok ? "border-[#30d158] bg-[#30d158] text-[#09090b]" : "border-white/25"}`}>{ok ? "✓" : ""}</span>
            <span className={`min-w-0 flex-1 truncate text-[15px] ${ok ? "text-muted line-through" : ""}`}>{m.title}</span>
            {late && <span className="h-2 w-2 shrink-0 rounded-full bg-[#ff453a]" aria-label="atrasada" />}
            <span className="shrink-0 text-[13px] text-muted num">{ok ? "feita" : `até ${m.deadline}`}</span></Link></li>; })}</ul>
      </section>}

      {full && <section className="rise mt-6" aria-label="Quadro dos sonhos">
        <div className="mb-3 flex items-end justify-between"><div><h2 className="text-[20px] font-semibold tracking-[-.02em]">Quadro dos sonhos</h2><p className="text-[13px] text-muted">Por quem você caça</p></div><Link href="/sonhos" className="rounded-full bg-[#18181b] border border-white/[.08] px-4 py-2 text-[13px] font-medium hover:bg-[#27272a]">Ver tudo</Link></div>
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none]">
          {s.partner_name && <Link href="/sonhos" className="dream-tile snap-start">
            {photo && <img src={photo} alt={s.partner_name} />}
            <span className="dream-shade" />
            <span className="dream-txt"><span className="dream-pill">Meu maior motivo</span><span className="dream-t !text-[20px]">{s.partner_name}</span></span>
          </Link>}
          {dreams.map((d) => (
            <Link key={d.id} href="/sonhos" className="dream-tile snap-start">
              {dUrl(d.image_path) ? <img src={dUrl(d.image_path)!} alt="" /> : <CardArt name="sonhos" cover />}
              <span className="dream-shade" />
              <span className="dream-txt"><span className="dream-pill">{d.target_date ? `até ${d.target_date.split("-").reverse().slice(0, 2).join("/")}` : d.category}</span><span className="dream-t">{d.title}</span></span>
            </Link>))}
          <Link href="/sonhos" className="dream-tile dream-add snap-start"><span className="grid h-11 w-11 place-items-center rounded-full bg-[#27272a] text-xl">+</span><span className="text-[13px] text-muted">Novo sonho</span></Link>
        </div>
      </section>}
      </div>
      <div className="dash-side min-w-0">
      {/* Dia: atalhos e Texto do dia */}
      <section className="rise" aria-label="Dia">
        <h2 className="mb-3 text-[20px] font-semibold tracking-[-.02em]">Dia</h2>
        {full && <div id="dias-limpos" className="mb-4 scroll-mt-6"><Streak count={clean.count} best={clean.best} todayDone={clean.todayDone} week={week} next={clean.next} ready={!cleanQ.error} started={clean.started} nextAt={clean.nextAt}
          challenge={((s.prefs as { clean?: CleanPrefs } | undefined)?.clean) ?? {}} history={{ clean: [...cleanSet], relapses: marks.filter((m) => m.kind === "recaida").map((m) => m.date) }} /></div>}
        <QuickActions today={today} contacts={contactsQ.error ? [] : contactsQ.data ?? []} waterMl={ml} waterGoal={s.water_goal_ml} />
        {full && <div className="mt-4"><DailyText key={dailyText} initial={dailyText} today={today} reflected={(refl.data ?? []).length > 0} /></div>}
      </section>

      {/* Mês: finanças + metas num cartão */}
      <section className="rise glass mt-6 p-5" aria-label="Mês">
        <div className="flex items-baseline justify-between"><h2 className="text-[20px] font-semibold tracking-[-.02em]">Mês</h2><span className="text-[13px] capitalize text-muted">{monthLabel(month)}</span></div>
        <Link href="/financas" className="mt-4 block">
          <div className="flex justify-between text-[14px]"><span>Renda usada</span><span className="num text-muted">{brl(spent)} de {brl(income)}</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#27272a]"><i className="block h-full rounded-full" style={{ width: `${income ? Math.min(100, (spent / income) * 100) : 0}%`, background: spent > income ? "#ff453a" : "#fafafa" }} /></div>
          {pending > 0 && <p className="mt-1.5 text-[12px] text-[#ff9f0a]">A pagar {brl(pending)}</p>}
        </Link>
        {goalList.map((g) => { const st = goalStats(g, today); return <Link key={g.id} href="/metas" className="mt-4 block">
          <div className="flex justify-between gap-3 text-[14px]"><span className="truncate">{g.title}</span><span className="num shrink-0 text-muted">{Math.round(st.pct * 100)}%</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#27272a]"><i className="block h-full rounded-full bg-[#fafafa]" style={{ width: `${st.pct * 100}%` }} /></div></Link>; })}
        {goalList.length === 0 && <Link href="/metas" className="mt-4 block text-[14px] text-muted">Defina sua primeira meta ›</Link>}
      </section>
      <Verse area="inicio" />
      </div>
      </div>
    </XpProvider>
  );
}
