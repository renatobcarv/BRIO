"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { KINDS, weekKey, type SistemaPrefs } from "@/lib/sistema";
import { todayISO } from "@/lib/date";

const T = z.string().regex(/^\d{2}:\d{2}$/);
const L = z.number().int().min(1).max(5);
const Profile = z.object({
  purpose: z.string().trim().min(3).max(300), identity: z.string().trim().max(300),
  wake: T, sleep: T, workStart: T.nullable(), workEnd: T.nullable(), free: z.number().int().min(10).max(600),
  levels: z.object({ corpo: L, mente: L, espirito: L, financas: L }),
  weak: z.array(z.enum(["manha", "noite", "fds", "cansaco", "celular", "comeco"])).max(6),
  anchors: z.array(z.enum(KINDS as [string, ...string[]])).max(4),
  custom: z.array(z.string().trim().min(2).max(80)).max(3),
  tone: z.enum(["duro", "firme"]),
});

async function edit(fn: (s: SistemaPrefs) => SistemaPrefs) {
  const sb = await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error || !data) return "Não foi possível carregar suas preferências.";
  const prefs = (data.prefs ?? {}) as Record<string, unknown>;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, sistema: fn((prefs.sistema ?? {}) as SistemaPrefs) } }).not("id", "is", null);
  revalidatePath("/sistema"); revalidatePath("/");
  return e2 ? e2.message : null;
}

/** Despertar: salva o perfil. Se as missões de hoje já existiam, refaz com o perfil novo. */
export async function saveProfile(input: z.input<typeof Profile>): Promise<string | null> {
  const p = Profile.safeParse(input);
  if (!p.success) return p.error.issues[0]?.message ?? "Dados inválidos.";
  if (p.data.anchors.length + p.data.custom.length < 1) return "Escolha pelo menos uma missão inegociável.";
  if (p.data.anchors.length + p.data.custom.length > 5) return "No máximo 5 missões. Poucas e inegociáveis.";
  const today = todayISO();
  return edit((s) => { const days = { ...(s.days ?? {}) }; delete days[today]; return { ...s, profile: { ...p.data, createdAt: s.profile?.createdAt ?? today } as NonNullable<SistemaPrefs["profile"]>, days, difficulty: s.difficulty ?? 1 }; });
}

/** Marca/desmarca uma missão manual de hoje. */
export async function toggleManual(id: string): Promise<string | null> {
  const k = z.string().max(40).parse(id), today = todayISO();
  return edit((s) => {
    const d = s.days?.[today]; if (!d) return s;
    const m = d.missions.find((x) => x.id === k); if (!m || m.kind !== "manual") return s;
    const manual = d.manual.includes(k) ? d.manual.filter((x) => x !== k) : [...d.manual, k];
    const done = manual.includes(k) ? [...new Set([...d.done, k])] : d.done.filter((x) => x !== k);
    return { ...s, days: { ...s.days, [today]: { ...d, manual, done } } };
  });
}

/** Avaliação da semana: leve, justa ou pesada. Pesa na recalibração de segunda. */
export async function sendFeedback(f: "leve" | "justa" | "pesada"): Promise<string | null> {
  const v = z.enum(["leve", "justa", "pesada"]).parse(f);
  return edit((s) => ({ ...s, feedback: { ...(s.feedback ?? {}), [weekKey(todayISO())]: v } }));
}

/** Refaz as missões de hoje (mantém o que já foi feito manualmente). */
export async function regenerate(): Promise<string | null> {
  const today = todayISO();
  return edit((s) => { const days = { ...(s.days ?? {}) }; delete days[today]; return { ...s, days }; });
}

const Sub = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });
export async function savePush(sub: unknown, on: boolean): Promise<string | null> {
  const sb = await createClient();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return "Entre de novo.";
  const p = Sub.safeParse(sub);
  if (!p.success) return "Inscrição inválida.";
  const r = on
    ? await sb.from("push_subscriptions").upsert({ user_id: u.user.id, endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth }, { onConflict: "endpoint" })
    : await sb.from("push_subscriptions").delete().eq("endpoint", p.data.endpoint);
  if (r.error) return r.error.message.includes("push_subscriptions") ? "Rode a migração 20261212000000_sistema_push.sql no Supabase." : r.error.message;
  return edit((s) => ({ ...s, push: on }));
}
