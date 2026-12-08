// NOEMA: lógica pura (sem IA nem banco) — contrato editorial, rubrica, nota e revisão espaçada.
import { z } from "zod";

export const LEVELS = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" } as const;
export const INTENSITY = { immersive: "Imersivo", balanced: "Equilibrado", focus: "Foco profundo" } as const;
export type Level = keyof typeof LEVELS;
export type Intensity = keyof typeof INTENSITY;

/** Fonte real (OpenAlex / Wikipédia). Nunca inventada pela IA: a IA só pode citar ids desta lista. */
export type Source = { id: string; kind: "artigo" | "enciclopedia" | "preprint" | "revisao"; title: string; authors: string; year: number | null; doi: string | null; url: string; venue: string | null; open: boolean; excerpt: string | null };

/** Contrato generativo: união discriminada validada. Nunca HTML. */
const sid = z.string().max(20);
export const Block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hero"), title: z.string().max(140), dek: z.string().max(400) }),
  z.object({ type: z.literal("article"), heading: z.string().max(120), paragraphs: z.array(z.string().max(1400)).min(1).max(6), sourceIds: z.array(sid).max(6).default([]) }),
  z.object({ type: z.literal("concept"), term: z.string().max(80), definition: z.string().max(600), sourceIds: z.array(sid).max(4).default([]) }),
  z.object({ type: z.literal("evidence"), claim: z.string().max(500), finding: z.string().max(700), sourceIds: z.array(sid).min(1).max(4) }),
  z.object({ type: z.literal("research"), sourceIds: z.array(sid).min(1).max(12) }),
  z.object({ type: z.literal("timeline"), items: z.array(z.object({ when: z.string().max(40), what: z.string().max(240) })).min(2).max(10) }),
  z.object({ type: z.literal("comparison"), left: z.string().max(60), right: z.string().max(60), rows: z.array(z.object({ aspect: z.string().max(60), a: z.string().max(200), b: z.string().max(200) })).min(2).max(8) }),
  z.object({ type: z.literal("diagram"), title: z.string().max(80), nodes: z.array(z.string().max(40)).min(2).max(8), links: z.array(z.tuple([z.number().int(), z.number().int(), z.string().max(40)])).max(12) }),
  z.object({ type: z.literal("reflection"), prompt: z.string().max(300) }),
]);
export type Block = z.infer<typeof Block>;
export const Concept = z.object({ id: z.string().max(20), name: z.string().max(80), objective: z.string().max(240), weight: z.number().min(1).max(5) });
export type Concept = z.infer<typeof Concept>;
/** Imagem do board de colagem: só de acervos abertos (Wikimedia), sempre com crédito e licença. */
export const CollageImg = z.object({ src: z.string().url().regex(/^https:\/\/upload\.wikimedia\.org\//), caption: z.string().max(200), credit: z.string().max(120), license: z.string().max(60), page: z.string().url(), w: z.number().optional(), h: z.number().optional() });
export type CollageImg = z.infer<typeof CollageImg>;
export const Plan = z.object({ objectives: z.array(z.string().max(240)).min(2).max(6), concepts: z.array(Concept).min(3).max(8), blocks: z.array(Block).min(4).max(24), collage: z.array(CollageImg).max(12).default([]) });
export type Plan = z.infer<typeof Plan>;

/** Remove citações a fontes inexistentes e blocos que ficaram sem fonte quando ela é obrigatória (RB02). */
export function sanitizePlan(raw: unknown, sources: Source[]): Plan | null {
  const ids = new Set(sources.map((s) => s.id));
  const r = raw as { blocks?: unknown[] } | null;
  if (!r || !Array.isArray(r.blocks)) return null;
  const blocks = r.blocks.map((b) => Block.safeParse(b)).filter((x) => x.success).map((x) => x.data!)
    .map((b) => ("sourceIds" in b ? { ...b, sourceIds: b.sourceIds.filter((i) => ids.has(i)) } : b) as Block)
    .filter((b) => (b.type === "evidence" || b.type === "research" ? b.sourceIds.length > 0 : true))
    .map((b) => (b.type === "diagram" ? { ...b, links: b.links.filter(([a, c]) => a >= 0 && c >= 0 && a < b.nodes.length && c < b.nodes.length) } : b));
  const p = Plan.safeParse({ ...r, blocks });
  return p.success ? p.data : null;
}

/** Rubrica (seção 06): pesos fixos; Comunicação é separada e não entra na nota de conhecimento. */
export const RUBRIC = { precisao: 35, cobertura: 30, compreensao: 20, aplicacao: 15 } as const;
export const RUBRIC_LABEL = { precisao: "Precisão factual", cobertura: "Cobertura", compreensao: "Compreensão", aplicacao: "Aplicação" } as const;
export type Status = "demonstrado" | "parcial" | "ausente" | "incorreto" | "incerto";
export const STATUS_LABEL: Record<Status, string> = { demonstrado: "Demonstrado", parcial: "Parcial", ausente: "Ausente", incorreto: "Incorreto", incerto: "Incerto" };
const STATUS_VALUE: Record<Status, number | null> = { demonstrado: 1, parcial: 0.5, ausente: 0, incorreto: 0, incerto: null };

export type Assessment = {
  rubricVersion: string;
  criteria: Record<keyof typeof RUBRIC, number>; // 0–100 cada, dado pela IA
  communication: number; // 0–100, separado
  concepts: { conceptId: string; status: Status; note: string }[];
  corrections: { conceptId: string; studentStatement: string; feedback: string; sourceIds: string[] }[];
  questions: { conceptId: string; type: "definicao" | "compreensao" | "aplicacao" | "analise" | "critica"; question: string }[];
  summary: string;
  knowledgeScore: number; // calculado aqui, no servidor
  confidence: number; // 0–1
};

/** Nota de conhecimento calculada no servidor: rubrica (60%) + conceitos ponderados (40%). Incerto não conta contra. */
export function knowledgeScore(criteria: Record<keyof typeof RUBRIC, number>, concepts: { conceptId: string; status: Status }[], plan: Pick<Plan, "concepts">) {
  const clamp = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  const rub = (Object.keys(RUBRIC) as (keyof typeof RUBRIC)[]).reduce((a, k) => a + clamp(criteria[k]) * RUBRIC[k], 0) / 100;
  let num = 0, den = 0;
  for (const c of plan.concepts) { const st = concepts.find((x) => x.conceptId === c.id)?.status ?? "ausente", v = STATUS_VALUE[st]; if (v === null) continue; num += v * c.weight; den += c.weight; }
  const con = den ? (num / den) * 100 : rub;
  const known = plan.concepts.filter((c) => (concepts.find((x) => x.conceptId === c.id)?.status ?? "ausente") !== "incerto").length;
  return { score: Math.round(rub * 0.6 + con * 0.4), confidence: plan.concepts.length ? Math.round((known / plan.concepts.length) * 100) / 100 : 0 };
}

/** Classificação opcional (V1.1 do documento). Não mede inteligência, só esta explicação. */
export const grade = (n: number) => (n >= 95 ? "SS" : n >= 85 ? "S" : n >= 72 ? "A" : n >= 58 ? "B" : n >= 42 ? "C" : "D");

/** Revisão espaçada por conceito: 1, 3, 7, 14, 30 dias. Errou → volta ao começo; parcial → repete o passo. */
export const INTERVALS = [1, 3, 7, 14, 30] as const;
export function nextStep(step: number, status: Status) {
  if (status === "demonstrado") return Math.min(INTERVALS.length - 1, step + 1);
  if (status === "parcial" || status === "incerto") return Math.max(0, step);
  return 0;
}
export function dueAfter(todayIso: string, step: number) { const d = new Date(todayIso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + INTERVALS[Math.max(0, Math.min(INTERVALS.length - 1, step))]); return d.toISOString().slice(0, 10); }
/** Primeira agenda: demonstrado começa no passo 1 (3 dias); o resto, amanhã. */
export const firstStep = (s: Status) => (s === "demonstrado" ? 1 : 0);

/** XP por evidência de aprendizagem, nunca por tempo de tela. */
export const xpFor = (concepts: { status: Status }[], corrected: number, reviews = 0) => concepts.filter((c) => c.status === "demonstrado").length * 20 + concepts.filter((c) => c.status === "parcial").length * 8 + corrected * 10 + reviews * 12;

/** Timer por timestamps e pausas registradas (seção 09), não por contagem de setInterval. */
export type Clock = { startedAt: number | null; elapsedMs: number };
export const clockNow = (c: Clock, now: number) => c.elapsedMs + (c.startedAt ? now - c.startedAt : 0);
export const clockPause = (c: Clock, now: number): Clock => ({ startedAt: null, elapsedMs: clockNow(c, now) });
export const clockResume = (c: Clock, now: number): Clock => (c.startedAt ? c : { ...c, startedAt: now });

export const STAGES = ["briefing", "immersion", "recall", "transcript", "challenge", "debrief"] as const;
export type Stage = (typeof STAGES)[number];
