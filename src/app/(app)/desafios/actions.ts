"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { MAX_ACTIVE, TIERS, def, settle, unlocked, type ChallengesPrefs, type TierDays } from "@/lib/challenges";

async function edit(fn: (p: ChallengesPrefs) => ChallengesPrefs | string): Promise<string | null> {
  const sb = await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error) return error.message;
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  const cur = settle((prefs.challenges ?? {}) as ChallengesPrefs, todayISO()).p;
  const next = fn(cur);
  if (typeof next === "string") return next;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, challenges: next } }).not("id", "is", null);
  revalidatePath("/desafios"); revalidatePath("/");
  return e2?.message ?? null;
}

const Days = z.union(TIERS.map((t) => z.literal(t.days)) as unknown as [z.ZodLiteral<7>, z.ZodLiteral<14>, z.ZodLiteral<30>, z.ZodLiteral<60>, z.ZodLiteral<90>]);

/** Começa um desafio no nível escolhido (se liberado). */
export async function startChallenge(id: string, days: number) {
  const d = Days.safeParse(days);
  if (!def(id) || !d.success) return "Desafio inválido.";
  return edit((p) => {
    const act = p.active ?? [];
    if (act.some((a) => a.id === id)) return "Esse desafio já está ativo.";
    if (act.length >= MAX_ACTIVE) return `No máximo ${MAX_ACTIVE} desafios ao mesmo tempo. Foco vence quantidade.`;
    if (d.data > unlocked(p)) return "Esse nível ainda está bloqueado. Conclua o anterior.";
    return { ...p, active: [...act, { id, days: d.data as TierDays, start: todayISO(), log: {} }] };
  });
}

/** Registra o progresso de hoje num item do desafio. */
export async function setChallengeCount(id: string, key: string, value: number) {
  const v = z.number().min(0).max(1_000_000).parse(value), k = z.string().min(1).max(20).parse(key), t = todayISO();
  return edit((p) => ({ ...p, active: (p.active ?? []).map((a) => (a.id === id ? { ...a, log: { ...a.log, [t]: { ...(a.log[t] ?? {}), [k]: v } } } : a)) }));
}

/** Desiste de um desafio ativo (fica no histórico como não concluído). */
export async function abandonChallenge(id: string) {
  return edit((p) => {
    const a = (p.active ?? []).find((x) => x.id === id);
    if (!a) return p;
    return { active: (p.active ?? []).filter((x) => x.id !== id), history: [...(p.history ?? []), { ...a, end: todayISO(), ok: false }] };
  });
}
