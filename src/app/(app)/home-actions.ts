"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { PLACES, TRIGGERS, keep, type CleanPrefs } from "@/lib/challenge";
import { trimLog, type QuestPrefs } from "@/lib/quest";

const Iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function toggleCheck(date: string, key: string, done: boolean) {
  const p = z.object({ date: Iso, key: z.string().min(1).max(60), done: z.boolean() }).parse({ date, key, done });
  const sb = await createClient();
  if (p.done) {
    await sb.from("daily_checks").upsert({ date: p.date, item_key: p.key, done: true }, { onConflict: "user_id,date,item_key" });
  } else {
    await sb.from("daily_checks").delete().eq("date", p.date).eq("item_key", p.key);
  }
  revalidatePath("/"); revalidatePath("/agenda");
}

async function streakRow() {
  const sb = await createClient();
  let { data } = await sb.from("streaks").select("*").maybeSingle();
  if (!data) data = (await sb.from("streaks").insert({}).select("*").single()).data;
  return { sb, row: data! };
}

/** Imprevisto: hoje não soma, mas protege a sequência. */
export async function excuseToday() {
  const { sb, row } = await streakRow();
  const t = todayISO();
  const list: string[] = row.excused_dates ?? [];
  const next = list.includes(t) ? list.filter((d) => d !== t) : [...list, t];
  await sb.from("streaks").update({ excused_dates: next }).eq("id", row.id);
  revalidatePath("/");
}

/** Zera a sequência e mantém o recorde. last_date = data do recomeço. */
export async function honestRestart() {
  const { sb, row } = await streakRow();
  await sb.from("streaks").update({ count: 0, last_date: todayISO() }).eq("id", row.id);
  revalidatePath("/");
}

export async function saveDailyText(text: string) {
  const t = z.string().max(4000).parse(text);
  const sb = await createClient();
  await sb.from("settings").update({ daily_text: t || null, daily_text_date: todayISO() }).not("id", "is", null);
  revalidatePath("/");
}

/** Reflexão sobre o texto do dia → vai para o diário espiritual. */
export async function saveDailyReflection(text: string) {
  const t = z.string().trim().min(1).max(2000).parse(text);
  const sb = await createClient();
  await sb.from("journal_entries").insert({ date: todayISO(), kind: "reflexao", text: `Texto do dia: ${t}` });
  revalidatePath("/"); revalidatePath("/espiritual");
}

// ── Dias limpos ──
const CLEAN_MISSING = "A tabela de dias limpos não existe. Rode supabase/migrations/20261113000000_dias_limpos.sql no SQL Editor do Supabase.";
export async function markClean(on: boolean): Promise<string | null> {
  const sb = await createClient();
  const date = todayISO();
  const { error } = on
    ? await sb.from("clean_marks").upsert({ date, kind: "limpo" }, { onConflict: "user_id,date" })
    : await sb.from("clean_marks").delete().eq("date", date).eq("kind", "limpo");
  if (error) return /relation|does not exist|schema cache/i.test(error.message) ? CLEAN_MISSING : error.message;
  revalidatePath("/"); revalidatePath("/status");
  return null;
}
// ── Desafio (fica em settings.prefs.clean) ──
async function editClean(fn: (c: CleanPrefs) => CleanPrefs): Promise<string | null> {
  const sb = await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error) return error.message;
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, clean: fn((prefs.clean ?? {}) as CleanPrefs) } }).not("id", "is", null);
  revalidatePath("/");
  return e2?.message ?? null;
}
const ChallengeIn = z.object({ goal: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]), why: z.string().trim().max(300), plan: z.string().trim().max(300) });
export async function saveChallenge(input: z.input<typeof ChallengeIn>) {
  const p = ChallengeIn.safeParse(input);
  if (!p.success) return "Dados inválidos.";
  return editClean((c) => ({ ...c, ...p.data }));
}
/** Compromisso da manhã: uma vez por dia. */
export async function pledgeToday() {
  const d = todayISO();
  return editClean((c) => ({ ...c, pledges: keep([...new Set([...(c.pledges ?? []), d])]) }));
}
/** Botão de emergência: registra se a onda foi vencida. */
export async function logUrge(won: boolean) {
  return editClean((c) => ({ ...c, urges: keep([...(c.urges ?? []), { date: todayISO(), won: !!won }]) }));
}
const Diag = z.object({ trigger: z.enum(TRIGGERS), place: z.enum(PLACES) });

/** Recomeço honesto: registra a queda de hoje; a sequência volta a zero e o recorde fica. */
export async function relapse(diag?: z.input<typeof Diag>): Promise<string | null> {
  if (diag) { const d = Diag.safeParse(diag); if (d.success) { const hour = (new Date().getUTCHours() + 21) % 24; await editClean((c) => ({ ...c, log: keep([...(c.log ?? []), { date: todayISO(), hour, ...d.data }]) })); } }
  const sb = await createClient();
  const { error } = await sb.from("clean_marks").upsert({ date: todayISO(), kind: "recaida", created_at: new Date().toISOString() }, { onConflict: "user_id,date" });
  if (error) return /relation|does not exist|schema cache/i.test(error.message) ? CLEAN_MISSING : error.message;
  revalidatePath("/"); revalidatePath("/status");
  return null;
}
/** Define desde quando você está limpo. A partir daí todo dia sem recaída conta sozinho. */
export async function startClean(date: string): Promise<string | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayISO()) return "Escolha uma data até hoje.";
  const sb = await createClient();
  const { data: last } = await sb.from("clean_marks").select("date").eq("kind", "recaida").order("date", { ascending: false }).limit(1).maybeSingle();
  if (last && date <= last.date) return `Escolha um dia depois da última recaída (${last.date.split("-").reverse().join("/")}).`;
  // Início da sequência atual = o dia escolhido: tira marcas anteriores da mesma sequência.
  let del = sb.from("clean_marks").delete().eq("kind", "limpo").lt("date", date);
  if (last) del = del.gt("date", last.date);
  await del;
  const { error } = await sb.from("clean_marks").upsert({ date, kind: "limpo" }, { onConflict: "user_id,date" });
  if (error) return /relation|does not exist|schema cache/i.test(error.message) ? CLEAN_MISSING : error.message;
  revalidatePath("/"); revalidatePath("/status");
  return null;
}

// ── Missão diária de treino (settings.prefs.quest) ──
async function editQuest(fn: (q: QuestPrefs) => QuestPrefs): Promise<string | null> {
  const sb = await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error) return error.message;
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, quest: fn((prefs.quest ?? {}) as QuestPrefs) } }).not("id", "is", null);
  revalidatePath("/");
  return e2?.message ?? null;
}
/** Registra quanto já fez hoje de um exercício da missão. */
export async function setQuestCount(key: string, value: number) {
  const k = z.string().min(1).max(40).parse(key), v = z.number().min(0).max(100000).parse(value), d = todayISO();
  return editQuest((q) => ({ ...q, since: q.since ?? d, log: trimLog({ ...(q.log ?? {}), [d]: { ...(q.log?.[d] ?? {}), [k]: v } }) }));
}
const QuestItemIn = z.object({ key: z.string().min(1).max(40), label: z.string().trim().min(1).max(40), target: z.number().positive().max(100000), unit: z.string().trim().min(1).max(10), step: z.number().positive().max(1000) });
/** Define os exercícios e metas da missão. */
export async function saveQuest(items: z.input<typeof QuestItemIn>[]) {
  const p = z.array(QuestItemIn).min(1).max(8).safeParse(items);
  if (!p.success) return "Revise os exercícios.";
  return editQuest((q) => ({ ...q, items: p.data, since: q.since ?? todayISO() }));
}
