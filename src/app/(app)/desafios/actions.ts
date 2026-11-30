"use server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { KITS, MAX_ACTIVE, TIERS, canToggleRest, def, settle, unlocked, type ChallengeDef, type ChallengesPrefs, type TierDays } from "@/lib/challenges";

type SB = Awaited<ReturnType<typeof createClient>>;
async function edit(fn: (p: ChallengesPrefs) => ChallengesPrefs | string, sbIn?: SB): Promise<string | null> {
  const sb = sbIn ?? await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error) return error.message;
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  const cur = settle((prefs.challenges ?? {}) as ChallengesPrefs, todayISO()).p;
  const next = fn(cur);
  if (typeof next === "string") return next;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, challenges: next } }).not("id", "is", null);
  revalidatePath("/desafios"); revalidatePath("/"); revalidatePath("/agenda");
  return e2?.message ?? null;
}

const Days = z.union(TIERS.map((t) => z.literal(t.days)) as unknown as [z.ZodLiteral<7>, z.ZodLiteral<14>, z.ZodLiteral<30>, z.ZodLiteral<60>, z.ZodLiteral<90>]);
const Time = z.string().regex(/^\d{2}:\d{2}$/).nullable();
const tag = (id: string) => `BRIO desafio ${id}`;
const add = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/** Lembrete diário na agenda (aparece no BRIO e no calendário do celular pelo link de assinatura). */
async function addReminders(sb: SB, id: string, name: string, days: number, time: string, restDow: number[] = []) {
  const start = todayISO();
  const rows = Array.from({ length: days }, (_, i) => i).filter((i) => !restDow.includes(new Date(Date.parse(add(start, i) + "T12:00:00Z")).getUTCDay())).map((i) => ({ title: `Desafio: ${name}`, date: add(start, i), start_time: time, end_time: null, category: "pessoal", notes: tag(id), remind_min: 0, kind: "tarefa" }));
  await sb.from("calendar_events").insert(rows);
}
async function dropReminders(sb: SB, id: string) {
  await sb.from("calendar_events").delete().eq("notes", tag(id)).gte("date", todayISO());
}

function check(p: ChallengesPrefs, id: string, days: TierDays, extra = 0): string | null {
  const act = p.active ?? [];
  if (!def(id, p.custom)) return "Desafio inválido.";
  if (act.some((a) => a.id === id)) return `${def(id, p.custom)!.name} já está ativo.`;
  if (act.length + extra >= MAX_ACTIVE) return `No máximo ${MAX_ACTIVE} desafios ao mesmo tempo. Foco vence quantidade.`;
  if (id.startsWith("c") && days > unlocked(p)) return "Esse nível ainda está bloqueado. Conclua o anterior.";
  return null;
}

/** Começa um desafio no nível escolhido (se liberado), com lembrete opcional. */
export async function startChallenge(id: string, days: number, remind: string | null = null, rest = 0, restDow: number[] = []) {
  const d = Days.safeParse(days), t = Time.safeParse(remind), r = z.union([z.literal(0), z.literal(3), z.literal(4), z.literal(7)]).safeParse(rest), w = z.array(z.number().int().min(0).max(6)).max(3).safeParse([...new Set(restDow)]);
  if (!d.success || !t.success || !r.success || !w.success) return "Desafio inválido.";
  const sb = await createClient();
  let name = "";
  const e = await edit((p) => {
    const bad = check(p, id, d.data as TierDays); if (bad) return bad;
    name = def(id, p.custom)!.name;
    return { ...p, remind: t.data ?? p.remind ?? null, active: [...(p.active ?? []), { id, days: d.data as TierDays, start: todayISO(), log: {}, ...(r.data ? { rest: r.data, restDays: [] } : {}), ...(w.data.length ? { restDow: w.data } : {}) }] };
  }, sb);
  if (!e && t.data) await addReminders(sb, id, name, d.data, t.data, w.data);
  return e;
}

/** Começa um kit inteiro de uma vez. */
export async function startKit(kitId: string, days: number, remind: string | null = null) {
  const kit = KITS.find((k) => k.id === kitId), d = Days.safeParse(days), t = Time.safeParse(remind);
  if (!kit || !d.success || !t.success) return "Kit inválido.";
  const sb = await createClient();
  const started: { id: string; name: string }[] = [];
  const e = await edit((p) => {
    const ids = kit.ids.filter((id) => !(p.active ?? []).some((a) => a.id === id));
    if ((p.active ?? []).length + ids.length > MAX_ACTIVE) return `O kit precisa de ${ids.length} vagas; você tem ${MAX_ACTIVE - (p.active ?? []).length}. Conclua ou desista de algum antes.`;
    if (d.data > unlocked(p)) return "Esse nível ainda está bloqueado.";
    for (const id of ids) started.push({ id, name: def(id)!.name });
    return { ...p, remind: t.data ?? p.remind ?? null, active: [...(p.active ?? []), ...ids.map((id) => ({ id, days: d.data as TierDays, start: todayISO(), log: {} }))] };
  }, sb);
  if (!e && t.data) for (const s of started) await addReminders(sb, s.id, s.name, d.data, t.data);
  return e;
}

/** Registra o progresso de hoje num item do desafio. */
export async function setChallengeCount(id: string, key: string, value: number) {
  const v = z.number().min(0).max(1_000_000).parse(value), k = z.string().min(1).max(30).parse(key), t = todayISO();
  return edit((p) => ({ ...p, active: (p.active ?? []).map((a) => (a.id === id ? { ...a, log: { ...a.log, [t]: { ...(a.log[t] ?? {}), [k]: v } } } : a)) }));
}

/** Desiste de um desafio ativo (fica no histórico como não concluído) e tira os lembretes futuros. */
export async function abandonChallenge(id: string) {
  const sb = await createClient();
  const e = await edit((p) => {
    const a = (p.active ?? []).find((x) => x.id === id);
    if (!a) return p;
    return { ...p, active: (p.active ?? []).filter((x) => x.id !== id), history: [...(p.history ?? []), { ...a, end: todayISO(), ok: false }] };
  }, sb);
  if (!e) await dropReminders(sb, id);
  return e;
}

const ItemIn = z.object({ label: z.string().trim().min(1).max(40), target: z.number().positive().max(1_000_000), unit: z.string().trim().max(10), check: z.boolean() });
const CustomIn = z.object({ name: z.string().trim().min(2).max(40), desc: z.string().trim().max(160), goal: z.string().trim().max(200).default(""), area: z.string().max(20), items: z.array(ItemIn).min(1).max(8) });

/** Cria um desafio próprio (qualquer área da vida). Metas exatas, sem escala de intensidade. */
export async function createCustom(input: z.input<typeof CustomIn>) {
  const p0 = CustomIn.safeParse(input);
  if (!p0.success) return { error: "Revise o nome e as metas.", id: null };
  const id = `u${randomBytes(5).toString("hex")}`;
  const c: ChallengeDef = { id, n: 0, name: p0.data.name, cat: "vida", desc: p0.data.desc || `Desafio pessoal · ${p0.data.area}`, goal: p0.data.goal || undefined,
    items: p0.data.items.map((it, i) => ({ key: `i${i}`, label: it.label, target: it.check ? 1 : it.target, unit: it.check ? "" : it.unit, step: it.check ? 1 : Math.max(0.25, +(it.target / 10).toPrecision(1)), check: it.check, fixed: true })) };
  const e = await edit((p) => ((p.custom ?? []).length >= 30 ? "Limite de 30 desafios próprios." : { ...p, custom: [...(p.custom ?? []), c] }));
  return { error: e, id: e ? null : id };
}

/** Apaga um desafio próprio que não esteja ativo. */
export async function deleteCustom(id: string) {
  return edit((p) => ((p.active ?? []).some((a) => a.id === id) ? "Desista do desafio antes de apagá-lo." : { ...p, custom: (p.custom ?? []).filter((c) => c.id !== id) }));
}

/** Marca ou desmarca um dia de descanso (hoje ou adiante, dentro da cota). O lembrete daquele dia sai ou volta. */
export async function toggleRestDay(id: string, date: string) {
  const dt = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(date), today = todayISO();
  const sb = await createClient();
  let nowRest = false, name = "", time: string | null = null;
  const e = await edit((p) => {
    const a = (p.active ?? []).find((x) => x.id === id);
    if (!a) return "Desafio não encontrado.";
    if (!canToggleRest(a, dt, today)) return "Não dá para marcar folga nesse dia (passado ou sem folgas restantes).";
    const set = new Set(a.restDays ?? []); if (set.has(dt)) set.delete(dt); else set.add(dt);
    nowRest = set.has(dt); name = def(id, p.custom)?.name ?? ""; time = p.remind ?? null;
    return { ...p, active: (p.active ?? []).map((x) => (x.id === id ? { ...x, restDays: [...set].sort() } : x)) };
  }, sb);
  if (!e) {
    if (nowRest) await sb.from("calendar_events").delete().eq("notes", tag(id)).eq("date", dt);
    else if (time) { const { data } = await sb.from("calendar_events").select("id").eq("notes", tag(id)).limit(1); if (data?.length) await sb.from("calendar_events").insert({ title: `Desafio: ${name}`, date: dt, start_time: time, end_time: null, category: "pessoal", notes: tag(id), remind_min: 0, kind: "tarefa" }); }
  }
  return e;
}
