"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { METRICS, PILLARS, sanitize, type Campaign } from "@/lib/campaign";

const Goal = z.object({
  id: z.string().min(1).max(40), pillar: z.enum(Object.keys(PILLARS) as [string, ...string[]]), kind: z.enum(Object.keys(METRICS) as [string, ...string[]]),
  label: z.string().max(40), target: z.number().positive().max(1e7), start: z.number().min(0).max(1e7).optional(), per: z.enum(["total", "semana", "mes"]),
});
const Input = z.object({
  name: z.string().trim().min(2).max(60), identity: z.string().trim().max(140), weeks: z.union([z.literal(12), z.literal(16), z.literal(26)]),
  mode: z.enum(["normal", "caverna"]), goals: z.array(Goal).min(1).max(8),
});

type Prefs = Record<string, unknown> & { sistema?: Record<string, unknown> & { campaign?: Campaign; pastCampaigns?: Campaign[] } };
async function edit(fn: (sis: NonNullable<Prefs["sistema"]>) => NonNullable<Prefs["sistema"]>) {
  const sb = await createClient();
  const { data, error } = await sb.from("settings").select("prefs").maybeSingle();
  if (error || !data) return "Não foi possível carregar suas preferências.";
  const prefs = (data.prefs ?? {}) as Prefs;
  const { error: e2 } = await sb.from("settings").update({ prefs: { ...prefs, sistema: fn(prefs.sistema ?? {}) } }).not("id", "is", null);
  if (e2) return "Não foi possível salvar.";
  revalidatePath("/sistema"); revalidatePath("/sistema/campanha"); revalidatePath("/");
  return null;
}

/** Cria (ou reescreve) a Campanha. Pontos de partida (peso, guardado) são lidos agora, nunca do cliente. */
export async function startCampaign(input: z.input<typeof Input>): Promise<string | null> {
  const p = Input.safeParse(input);
  if (!p.success) return "Confira o nome e os alvos da Campanha.";
  const sb = await createClient(), today = todayISO();
  const [w, sv] = await Promise.all([
    sb.from("weight_logs").select("kg").order("date", { ascending: false }).limit(1).maybeSingle(),
    sb.from("savings_boxes").select("saved"),
  ]);
  const kg = w.data ? Number(w.data.kg) : null, saved = ((sv.data ?? []) as { saved: number }[]).reduce((a, x) => a + Number(x.saved || 0), 0);
  const goals = p.data.goals.map((g) => ({ ...g, start: g.kind === "peso" ? (g.start ?? kg ?? undefined) : g.kind === "guardar" ? saved : undefined })) as Campaign["goals"];
  const c = sanitize({ id: `c${Date.now().toString(36)}`, name: p.data.name, identity: p.data.identity, startDate: today, weeks: p.data.weeks, mode: p.data.mode, goals, createdAt: new Date().toISOString() });
  if (!c.goals.length) return "Defina pelo menos um alvo válido.";
  // Missões de hoje são refeitas para já seguirem a Campanha.
  return edit((sis) => { const days = { ...((sis.days ?? {}) as Record<string, unknown>) }; delete days[today]; return { ...sis, campaign: c, days }; });
}

/** Marca (ou desmarca) um compromisso manual da Campanha no dia de hoje. */
export async function toggleCampaignManual(goalId: string): Promise<string | null> {
  const today = todayISO();
  return edit((sis) => {
    const c = sis.campaign; if (!c) return sis;
    const cur = c.manual?.[today] ?? [], next = cur.includes(goalId) ? cur.filter((x) => x !== goalId) : [...cur, goalId];
    return { ...sis, campaign: { ...c, manual: { ...(c.manual ?? {}), [today]: next } } };
  });
}

const Rev = z.object({ week: z.number().int().min(1).max(26), worked: z.string().trim().max(400), stuck: z.string().trim().max(400), change: z.string().trim().max(400) });
/** Revisão semanal: o que funcionou, o que travou, o que muda. */
export async function saveReview(input: z.input<typeof Rev>): Promise<string | null> {
  const p = Rev.safeParse(input); if (!p.success) return "Revisão inválida.";
  return edit((sis) => { const c = sis.campaign; if (!c) return sis;
    return { ...sis, campaign: { ...c, reviews: { ...(c.reviews ?? {}), [String(p.data.week)]: { worked: p.data.worked, stuck: p.data.stuck, change: p.data.change, at: new Date().toISOString() } } } }; });
}

/** Encerra a Campanha atual e guarda no histórico. */
export async function endCampaign(): Promise<string | null> {
  return edit((sis) => { const c = sis.campaign; if (!c) return sis;
    return { ...sis, campaign: undefined, pastCampaigns: [...(sis.pastCampaigns ?? []), { ...c, endedAt: new Date().toISOString() }].slice(-10) }; });
}
