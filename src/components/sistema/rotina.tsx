import { Checklist } from "@/components/home/checklist";
import type { Mission } from "@/components/home/missions";
import { accessToken, googleReady, list as listGoogle } from "@/lib/google";
import type { QuestPrefs } from "@/lib/quest";
import type { Program } from "@/lib/training";
import type { Workout } from "@/components/body/training-core";
import { settle, type ChallengesPrefs } from "@/lib/challenges";
import { addDays } from "@/lib/date";
import { computeStreak } from "@/lib/streak";
import type { getSettings } from "@/lib/settings";
import type { createClient } from "@/lib/supabase/server";

type SB = Awaited<ReturnType<typeof createClient>>;
type S = Awaited<ReturnType<typeof getSettings>>;

/** Hábitos + rotina do dia (Missão diária), carregados no servidor. Vive dentro do Sistema. */
export async function Rotina({ sb, s, today }: { sb: SB; s: S; today: string }) {
  const [checks, streakQ, evQ, gQ, mealsQ, progQ, wkQ] = await Promise.all([
    sb.from("daily_checks").select("date,item_key").gte("date", addDays(today, -400)).eq("done", true),
    sb.from("streaks").select("*").maybeSingle(),
    sb.from("calendar_events").select("id,title,start_time,end_time,done,kind,google_id").eq("date", today).order("start_time", { ascending: true, nullsFirst: false }),
    sb.from("google_calendar").select("calendar_id").maybeSingle(),
    sb.from("meals").select("slot,done").eq("date", today),
    sb.from("training_programs").select("*").eq("active", true).maybeSingle(),
    sb.from("workouts").select("id,date,split_label,notes,duration_min,planned,program_id,week_no,phase,workout_sets(exercise,set_no,reps,kg,rpe)").gte("date", addDays(today, -42)).order("date", { ascending: false }).limit(60),
  ]);
  const missions = (evQ.error ? [] : evQ.data ?? []).map((e) => ({ id: e.id as string, title: e.title as string, start_time: (e.start_time as string | null) ?? null, end_time: (e.end_time as string | null) ?? null, done: !!e.done, kind: (e.kind as string) ?? "evento", google: !!e.google_id }));
  const googleOn = !gQ.error && !!gQ.data;
  let gToday: Mission[] = [];
  if (googleOn && googleReady()) {
    try {
      const gc = await sb.from("google_calendar").select("refresh_token,calendar_id").maybeSingle();
      const gdone = new Set(((s.prefs?.gdone ?? {}) as Record<string, string[]>)[today] ?? []);
      if (gc.data) gToday = (await listGoogle(await accessToken(gc.data.refresh_token), gc.data.calendar_id, today, today)).filter((e) => !e.fromBrio && !e.cancelled && e.date === today)
        .map((e) => ({ id: `g:${e.id}`, title: e.title, start_time: e.start_time, end_time: e.end_time, done: gdone.has(e.id), kind: "evento", google: true, source: "google" as const }));
    } catch { /* Google fora do ar: segue sem */ }
  }
  const mealDone = new Set((mealsQ.data ?? []).filter((m) => m.done).map((m) => m.slot as string));
  const mealItems: Mission[] = s.meal_slots.map((m) => { const r = /(\d{1,2})(?:h|:)(\d{2})?/i.exec(m.label); return r ? { id: `m:${m.key}`, title: m.label.replace(/\s*[·-]?\s*\d{1,2}(h|:)\d{0,2}\s*$/i, "").trim() || m.label, start_time: `${r[1].padStart(2, "0")}:${(r[2] ?? "00").padStart(2, "0")}`, end_time: null, done: mealDone.has(m.key), kind: "refeicao", google: false, source: "refeicao" as const, slot: m.key } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
  const agenda: Mission[] = [...missions.map((m) => ({ ...m, source: "brio" as const })), ...gToday, ...mealItems];

  const keys = s.checklist.map((c) => c.key);
  const byDay = new Map<string, Set<string>>();
  for (const c of checks.data ?? []) { if (!byDay.has(c.date)) byDay.set(c.date, new Set()); byDay.get(c.date)!.add(c.item_key); }
  const complete = new Set([...byDay].filter(([, set]) => keys.every((k) => set.has(k))).map(([d]) => d));
  const st = streakQ.data;
  const count = computeStreak({ today, completeDays: complete, excused: new Set<string>(st?.excused_dates ?? []), resetDate: st?.last_date ?? null });
  const best = Math.max(st?.best ?? 0, count);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wk = ((wkQ.error ? [] : wkQ.data ?? []) as any[]).map((w) => ({ ...w, sets: (w.workout_sets ?? []).map((x: { kg: unknown; rpe: unknown }) => ({ ...x, kg: Number(x.kg) || 0, rpe: x.rpe != null ? Number(x.rpe) : null })) }));
  const training = { plan: s.workout_plan, program: progQ.error ? null : (progQ.data as Program | null) ?? null, workouts: wk as Workout[] };
  const ch = (s.prefs as { challenges?: ChallengesPrefs } | undefined)?.challenges ?? {};
  return <Checklist date={today} items={s.checklist} done={[...(byDay.get(today) ?? [])]} streak={count} best={best} agenda={agenda} google={googleOn}
    quest={((s.prefs as { quest?: QuestPrefs } | undefined)?.quest) ?? {}} training={training} challenges={settle(ch, today).p.active ?? []} custom={ch.custom ?? []} />;
}
