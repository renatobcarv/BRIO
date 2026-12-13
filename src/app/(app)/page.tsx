import { redirect } from "next/navigation";
import { CardArt } from "@/components/card-art";
import Link from "next/link";
import { Hourglass, MiniBottle } from "@/components/meters";
import { Verse } from "@/components/ui";
import { Checklist } from "@/components/home/checklist";
import type { Mission } from "@/components/home/missions";
import { accessToken, googleReady, list as listGoogle } from "@/lib/google";
import { DailyText } from "@/components/home/daily-text";
import { HomeHero } from "@/components/home/home-hero";
import { rankOf as sisRank, type SistemaPrefs } from "@/lib/sistema";
import { Partner } from "@/components/home/partner";
import { Streak } from "@/components/home/streak";
import type { QuestPrefs } from "@/lib/quest";
import type { Program } from "@/lib/training";
import type { Workout } from "@/components/body/training-core";
import { settle, type ChallengesPrefs } from "@/lib/challenges";
import type { CleanPrefs } from "@/lib/challenge";
import { addDays, brl, monthLabel, monthStart, todayISO, toHMM } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { computeStreak } from "@/lib/streak";
import { cleanDays, cleanStats, type Mark } from "@/lib/clean";
import { signedPhoto } from "@/lib/storage";
import { goalStats, AREAS, type GoalRow } from "@/lib/goals";
import { createClient } from "@/lib/supabase/server";
import { loadGame } from "@/lib/game-data";
import { ATTRS, type Attr } from "@/lib/game";
import { XpProvider } from "@/components/game/xp";
import { HeroPlayer, ProfileBadge, QuickActions } from "@/components/home/hero";
import { NextMedals } from "@/components/game/next-medals";
import { EventCard } from "@/components/events/event-ui";
import { PetCard, type PetView } from "@/components/pet/pet";
import { isOwner } from "@/lib/edition";

export const dynamic = "force-dynamic";
const f1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Mini({ href, image, label, value, sub, color, pct, meter }: { href: string; image?: string; label: string; value: string; sub?: string; color: string; pct?: number; meter?: React.ReactNode }) {
  return (
    <Link href={href} className="glass rise group relative isolate block min-h-24 overflow-hidden p-3 hover:border-white/35 sm:p-4">
      {image && <img src={image} alt="" className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-65 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />}
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-black/95 via-black/65 to-black/20" />
      <div className="flex items-start justify-between gap-1"><p className="label" style={{ color }}>{label}</p>{meter && <span className="-mt-1 -mr-1 shrink-0">{meter}</span>}</div>
      <p className={`num text-2xl leading-none ${meter ? "-mt-1" : "mt-2"}`}>{value}</p>
      {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
      {pct != null && <div className="bar mt-3" style={{ height: 4 }}><i style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} /></div>}
    </Link>
  );
}

export default async function Hoje() {
  const sb = await createClient();
  // Nome de quem está logado (cadastro grava em user_metadata.name); sem nome, usa o começo do e-mail.
  const { data: me } = await sb.auth.getUser();
  // Tudo aberto; só o Pioneiro é da conta do dono.
  const full = true, owner = isOwner(me.user?.email);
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
  const game = await loadGame(sb, s, today);

  // Treino do dia na Missão diária: mesma sessão da tela de Treino (campanha ativa + histórico recente para o Mestre).
  const since = addDays(today, -42);
  const [progQ, wkQ] = await Promise.all([
    sb.from("training_programs").select("*").eq("active", true).maybeSingle(),
    sb.from("workouts").select("id,date,split_label,notes,duration_min,planned,program_id,week_no,phase,workout_sets(exercise,set_no,reps,kg,rpe)").gte("date", since).order("date", { ascending: false }).limit(60),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wk = ((wkQ.error ? [] : wkQ.data ?? []) as any[]).map((w) => ({ ...w, sets: (w.workout_sets ?? []).map((x: { kg: unknown; rpe: unknown }) => ({ ...x, kg: Number(x.kg) || 0, rpe: x.rpe != null ? Number(x.rpe) : null })) }));
  const training = { plan: s.workout_plan, program: progQ.error ? null : (progQ.data as Program | null) ?? null, workouts: wk as Workout[] };

  const sy = (s.prefs as { sistema?: SistemaPrefs }).sistema, sd = sy?.days?.[today];
  const sreq = sd?.missions.filter((m) => m.source !== "oculta") ?? [], sok = sreq.filter((m) => sd!.done.includes(m.id)).length;
  const sisRankLetter = sy?.profile ? sisRank(sy.days ?? {}, today).rank.id : undefined;
  const sisLine = !sy?.profile ? "Faça a avaliação do Sistema" : !sd ? "Suas missões de hoje estão prontas" : sok === sreq.length ? "Missões do dia concluídas" : `${sok} de ${sreq.length} missões feitas hoje`;
  const dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const heat = Array.from({ length: dim }, (_, i) => { const d = `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`; return { day: i + 1, on: complete.has(d), today: d === today }; });

  return (
    <XpProvider initialTotal={game.total} initialToday={game.today}>
      <HomeHero name={firstName} subtitle={sisLine} rank={sisRankLetter} month={monthLabel(month)} grid={heat}
        cards={[
          { href: "/financas", label: "Sobra do mês", value: brl(left), sub: `${brl(income)} entrou`, dots: ["#7c3aed", "#30d158", "#ff7a1a"] },
          { href: "/financas", label: `Gastos · ${monthLabel(month).split(" ")[0]}`, value: brl(spent), sub: `${topCats.length} ${topCats.length === 1 ? "categoria" : "categorias"}`, bars: (topCats.length ? topCats : [["", 1]] as [string, number][]).map(([k, v]) => ({ color: catMap.get(k)?.color ?? "#3f3f46", w: spent ? v / spent : 1 })) },
        ]} />
      <div className="stagger home-dash">
      <div className="dash-main min-w-0">
      <ProfileBadge name={firstName} />
      {full && <section className="rise mt-4" aria-label="Quadro dos sonhos">
        <div className="flex items-end justify-between mb-2"><p className="label">Quadro dos sonhos · por quem você caça</p><Link href="/sonhos" className="label !text-[10px] underline underline-offset-4 min-h-11 inline-flex items-center">ver tudo</Link></div>
        <div className="flex gap-2 overflow-x-auto snap-x pb-1 -mx-1 px-1">
          {s.partner_name && <Link href="/sonhos" className="dream-mini snap-start shrink-0 relative w-[150px] h-[190px] overflow-hidden rounded-[8px] border border-[#3a0000] bg-[#0b0b0b]">
            {photo && <img src={photo} alt={s.partner_name} className="absolute inset-0 h-full w-full object-cover" />}
            <span className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
            <span className="absolute left-2.5 right-2.5 bottom-2.5"><span className="label !text-[9px] !text-[#ffb21e] block">Meu maior motivo</span><span className="font-display text-xl uppercase italic leading-none block mt-1">{s.partner_name}</span></span>
          </Link>}
          {dreams.map((d) => (
            <Link key={d.id} href="/sonhos" className="dream-mini snap-start shrink-0 relative isolate w-[150px] h-[190px] overflow-hidden rounded-[8px] border border-white/10 bg-[#0b0b0b]">
              {dUrl(d.image_path) ? <img src={dUrl(d.image_path)!} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <CardArt name="sonhos" cover />}
              <span className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
              <span className="absolute left-2.5 right-2.5 bottom-2.5"><span className="label !text-[9px] block">{d.target_date ? `até ${d.target_date.split("-").reverse().slice(0, 2).join("/")}` : d.category}</span><span className="text-[14px] font-semibold leading-tight block mt-1 line-clamp-3">{d.title}</span></span>
            </Link>))}
          {dreams.length === 0 && <Link href="/sonhos" className="snap-start shrink-0 w-[150px] h-[190px] rounded-[8px] border border-dashed border-white/20 grid place-items-center text-center p-3 text-sm text-white/60">+ Coloque seu primeiro sonho</Link>}
        </div>
      </section>}

      <HeroPlayer attrs={(Object.keys(ATTRS) as Attr[]).map((k) => ({ key: k, label: ATTRS[k].label, color: ATTRS[k].color, value: game.attrs[k] }))} />
      <NextMedals list={game.achievements} />
      {full && (() => { const ev = game.events.find((e) => e.stage === "ativo" || e.stage === "contagem"); return ev ? <Link href="/eventos" className="block mt-4"><EventCard e={ev} compact /></Link> : null; })()}
      <div className="mt-4"><QuickActions today={today} contacts={contactsQ.error ? [] : contactsQ.data ?? []} waterMl={ml} waterGoal={s.water_goal_ml} /></div>
      <div className="mt-4"><Checklist date={today} items={s.checklist} done={[...(byDay.get(today) ?? [])]} streak={count} best={best} agenda={agendaAll} google={googleOn} quest={((s.prefs as { quest?: QuestPrefs } | undefined)?.quest) ?? {}}
        training={training}
        challenges={settle(((s.prefs as { challenges?: ChallengesPrefs } | undefined)?.challenges) ?? {}, today).p.active ?? []}
        custom={((s.prefs as { challenges?: ChallengesPrefs } | undefined)?.challenges?.custom) ?? []} /></div>
      </div>
      <div className="dash-side min-w-0">
      {full && game.petReady && <PetCard p={(game.pet as PetView | null) ?? null} />}
      {full && <Streak count={clean.count} best={clean.best} todayDone={clean.todayDone} week={week} next={clean.next} ready={!cleanQ.error} started={clean.started} nextAt={clean.nextAt}
        challenge={((s.prefs as { clean?: CleanPrefs } | undefined)?.clean) ?? {}} history={{ clean: [...cleanSet], relapses: marks.filter((m) => m.kind === "recaida").map((m) => m.date) }} />}
      <div className={`grid ${owner ? "grid-cols-3" : "grid-cols-2"} gap-3 mt-4`}>
        {owner && <Mini href="/pioneiro" image="/cards/pioneiro.webp" label="Pioneiro" color="#f5f5f7" value={toHMM(pMin)} sub={`de ${toHMM(pGoalMin)}`} pct={pGoalMin ? pMin / pGoalMin : 0} meter={<Hourglass pct={pGoalMin ? pMin / pGoalMin : 0} size={24} />} />}
        <Mini href="/status?aba=corpo" image="/atalhos/agua.webp" label="Água" color="#30d158" value={`${f1(ml / 1000)} L`} sub={`de ${f1(s.water_goal_ml / 1000)} L`} pct={ml / s.water_goal_ml} meter={<MiniBottle pct={ml / s.water_goal_ml} size={22} />} />
        <Mini href="/status?aba=corpo&sub=peso" image="/atalhos/peso.webp" label="Peso" color="#30d158" value={kg ? f1(kg) : "—"} sub={`meta ${f1(s.weight_goal_kg)} kg`} />
      </div>

      {/* Relatório financeiro */}
      <Link href="/financas" className="glass rise relative isolate overflow-hidden block p-5 mt-4" style={{ ["--accent" as string]: "#ffb21e" }}>
        <CardArt name="financas" />
        <div className="flex items-center justify-between"><p className="label" style={{ color: "#ffb21e" }}>Finanças · <span className="capitalize">{monthLabel(month)}</span></p><span className="text-muted text-sm">ver ›</span></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3 mt-3">
          <div><p className="label">Entrou</p><p className="num text-lg md:text-xl" style={{ color: "#30d158" }}>{brl(income)}</p></div>
          <div><p className="label">Saiu</p><p className="num text-lg md:text-xl">{brl(spent)}</p></div>
          <div className="col-span-2 sm:col-span-1"><p className="label">Sobra</p><p className="num text-2xl md:text-xl" style={{ color: left >= 0 ? "#f5f5f7" : "#ff453a" }}>{brl(left)}</p></div>
        </div>
        <div className="bar mt-4" style={{ height: 6 }}><i style={{ width: `${income ? Math.min(100, (spent / income) * 100) : 0}%`, background: spent > income ? "#ff453a" : "#ffb21e" }} /></div>
        <div className="flex justify-between text-xs text-muted mt-1.5">
          <span>{income ? `${Math.round((spent / income) * 100)}% da renda usada` : "Sem receitas lançadas"}</span>
          <span>Poupança {income ? Math.round((left / income) * 100) : 0}%</span>
        </div>
        {(topCats.length > 0 || pending > 0) && (
          <div className="flex flex-wrap gap-2 mt-3">
            {topCats.map(([k, v]) => <span key={k} className="tag"><i className="h-2 w-2 rounded-full" style={{ background: catMap.get(k)?.color ?? "#9a978f" }} />{catMap.get(k)?.label ?? k} {brl(v)}</span>)}
            {pending > 0 && <span className="tag" style={{ color: "#ff453a" }}>A pagar {brl(pending)}</span>}
          </div>
        )}
      </Link>

      {/* Metas */}
      <Link href="/metas" className="glass rise relative isolate overflow-hidden block p-5 mt-4">
        <CardArt name="metas" />
        <div className="flex items-center justify-between"><p className="label" style={{ color: "#ff9f0a" }}>Metas</p><span className="text-muted text-sm">ver ›</span></div>
        {goalList.length === 0 ? <p className="font-display italic text-muted text-lg mt-2">Defina sua primeira meta.</p> : (
          <ul className="grid gap-4 mt-3">
            {goalList.map((g) => {
              const st = goalStats(g, today), c = AREAS[g.area]?.color ?? "#ff9f0a";
              return (
                <li key={g.id}>
                  <div className="flex justify-between gap-3 text-sm"><span className="truncate">{g.title}</span><span className="num shrink-0" style={{ color: c }}>{Math.round(st.pct * 100)}%</span></div>
                  <div className="bar mt-1.5" style={{ height: 5 }}><i style={{ width: `${st.pct * 100}%`, background: c }} /></div>
                  <p className="text-xs text-muted mt-1">{st.left > 0 ? `faltam ${f1(st.left)} ${g.unit}` : "concluída"}{st.daysLeft != null && st.left > 0 ? ` · ${st.daysLeft} dias` : ""}{st.late ? " · atrasada" : ""}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Link>

      {full && <div className="mt-4"><DailyText key={dailyText} initial={dailyText} today={today} reflected={(refl.data ?? []).length > 0} /></div>}
      {s.partner_name && <Partner name={s.partner_name} photo={photo} phrase={s.partner_phrase ?? ""} />}
      <Verse area="inicio" />
      </div>
      </div>
    </XpProvider>
  );
}
