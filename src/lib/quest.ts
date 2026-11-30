// Missão diária de treino: exercícios fixos com meta. Dia não fechado = penalidade no dia seguinte (metas +50%).
// Fica em settings.prefs.quest. Lógica pura e testável.

export type QuestItem = { key: string; label: string; target: number; unit: string; step: number };
export type QuestPrefs = { items?: QuestItem[]; since?: string; log?: Record<string, Record<string, number>> };

export const DEFAULT_QUEST: QuestItem[] = [
  { key: "flexoes", label: "Flexões", target: 30, unit: "reps", step: 10 },
  { key: "abdominais", label: "Abdominais", target: 30, unit: "reps", step: 10 },
  { key: "agachamentos", label: "Agachamentos", target: 30, unit: "reps", step: 10 },
  { key: "corrida", label: "Corrida", target: 2, unit: "km", step: 0.5 },
];
export const PENALTY = 1.5;
export const QUEST_XP = 40, PENALTY_XP = 20;

const prevDay = (d: string) => new Date(Date.parse(d + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
const round = (x: number, step: number) => Math.ceil(x / step) * step;

/** Meta de um item num dia (com penalidade se o dia anterior falhou). */
export const targetOf = (it: QuestItem, penalty: boolean) => (penalty ? round(it.target * PENALTY, it.step) : it.target);

/** O dia foi cumprido? (considera a penalidade daquele dia). */
function dayDone(q: QuestPrefs, items: QuestItem[], date: string, penalty: boolean) {
  const l = q.log?.[date] ?? {};
  return items.length > 0 && items.every((it) => (l[it.key] ?? 0) >= targetOf(it, penalty));
}

/** Penalidade de um dia: o dia anterior era dia de missão e não foi cumprido. Olha só 1 dia para trás (sem efeito cascata). */
export function penaltyOn(q: QuestPrefs, date: string) {
  const y = prevDay(date), items = q.items ?? DEFAULT_QUEST;
  if (!q.since || y < q.since) return false;
  return !dayDone(q, items, y, false) && !dayDone(q, items, y, true);
}

/** Estado de hoje: metas, progresso, se fechou e a sequência de dias cumpridos. */
export function questToday(q: QuestPrefs, today: string) {
  const items = q.items ?? DEFAULT_QUEST, penalty = penaltyOn(q, today), l = q.log?.[today] ?? {};
  const rows = items.map((it) => { const t = targetOf(it, penalty), v = l[it.key] ?? 0; return { ...it, target: t, value: v, pct: Math.min(1, v / t), done: v >= t }; });
  let streak = 0;
  for (let d = dayDone(q, items, today, penalty) ? today : prevDay(today); q.since && d >= q.since && dayDone(q, items, d, penaltyOn(q, d)); d = prevDay(d)) streak++;
  return { items: rows, penalty, done: rows.every((r) => r.done), pct: rows.reduce((a, r) => a + r.pct, 0) / Math.max(1, rows.length), streak };
}

/** XP: cada dia cumprido vale QUEST_XP; cumprir um dia de penalidade dá PENALTY_XP extra. */
export function questXp(q: QuestPrefs) {
  const items = q.items ?? DEFAULT_QUEST, out: { date: string; xp: number; label: string }[] = [];
  for (const date of Object.keys(q.log ?? {})) {
    const p = penaltyOn(q, date);
    if (dayDone(q, items, date, p)) out.push({ date, xp: QUEST_XP + (p ? PENALTY_XP : 0), label: p ? "Missão diária cumprida sob penalidade" : "Missão diária de treino cumprida" });
  }
  return out;
}

/** Mantém só os últimos 90 dias de registro. */
export function trimLog(log: Record<string, Record<string, number>>) {
  return Object.fromEntries(Object.entries(log).sort(([a], [b]) => a.localeCompare(b)).slice(-90));
}
