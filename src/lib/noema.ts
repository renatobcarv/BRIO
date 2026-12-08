// NOEMA: lógica pura (sem IA nem banco) — contrato editorial, rubrica, nota e revisão espaçada.
import { z } from "zod";

export const LEVELS = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" } as const;
export const INTENSITY = { immersive: "Imersivo", balanced: "Equilibrado", focus: "Foco profundo" } as const;
export type Level = keyof typeof LEVELS;
export type Intensity = keyof typeof INTENSITY;

/** Fonte real (OpenAlex / Wikipédia). Nunca inventada pela IA: a IA só pode citar ids desta lista. */
export type Source = { id: string; kind: "artigo" | "enciclopedia" | "preprint" | "revisao" | "material"; title: string; authors: string; year: number | null; doi: string | null; url: string; venue: string | null; open: boolean; excerpt: string | null;
  /** PDF de acesso aberto (só quando a fonte autoriza: RB05). */
  pdf?: string | null };

/** Direção visual por assunto (seção 05): muda o tom da colagem e dos ornamentos. */
/** Versões traduzidas de diagramas (o texto DENTRO da imagem fica em outra língua) e nomes de arquivo em outro alfabeto. */
export const FOREIGN = /\b(cantonese|chinese|mandarin|japanese|korean|arabic|persian|russian|ukrainian|hebrew|hindi|thai|greek|catalan|german|french|italian|spanish|polish|dutch|turkish) (version|translation|language)|version of file|[\u0400-\u04ff\u0590-\u06ff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/i;
export const THEMES = {
  ciencias: { label: "Ciências", art: "gravuras e diagramas científicos" }, saude: { label: "Saúde e mente", art: "gravuras anatômicas" },
  tecnologia: { label: "Tecnologia", art: "diagramas e código" }, historia: { label: "História", art: "documentos e mapas antigos" },
  economia: { label: "Economia", art: "dados e gráficos" }, filosofia: { label: "Filosofia e letras", art: "manuscritos e esculturas" },
  astronomia: { label: "Astronomia", art: "mapas celestes" }, geral: { label: "Geral", art: "colagem editorial" },
} as const;
export type Theme = keyof typeof THEMES;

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
  z.object({ type: z.literal("code"), title: z.string().max(80), language: z.string().max(20), code: z.string().max(3000), explanation: z.string().max(900) }),
  z.object({ type: z.literal("stats"), items: z.array(z.object({ value: z.string().max(14), label: z.string().max(90) })).min(2).max(4), sourceIds: z.array(sid).max(4).default([]) }),
  z.object({ type: z.literal("steps"), title: z.string().max(80), items: z.array(z.object({ label: z.string().max(40), detail: z.string().max(160).default("") })).min(3).max(6) }),
  z.object({ type: z.literal("quote"), text: z.string().max(220), sourceIds: z.array(sid).max(2).default([]) }),
  z.object({ type: z.literal("data"), title: z.string().max(100), unit: z.string().max(20).default(""), items: z.array(z.object({ label: z.string().max(40), value: z.number() })).min(2).max(10), note: z.string().max(400).default(""), sourceIds: z.array(sid).max(4).default([]) }),
]);
export type Block = z.infer<typeof Block>;
export const Concept = z.object({ id: z.string().max(20), name: z.string().max(80), objective: z.string().max(240), weight: z.number().min(1).max(5) });
export type Concept = z.infer<typeof Concept>;
/** Imagem do board de colagem: só de acervos abertos (Wikimedia), sempre com crédito e licença. */
export const CollageImg = z.object({ src: z.string().url().regex(/^https:\/\/(upload|thumb)\.wikimedia\.org\//), caption: z.string().max(200), credit: z.string().max(120), license: z.string().max(60), page: z.string().url(), w: z.number().optional(), h: z.number().optional() });
export type CollageImg = z.infer<typeof CollageImg>;
/** Vídeo do tema: YouTube (id verificado pela API oficial, embed sem cookies) ou arquivo aberto do Wikimedia Commons. */
export const Video = z.object({ kind: z.enum(["youtube", "commons"]), id: z.string().max(400), title: z.string().max(200), channel: z.string().max(120), thumb: z.string().url().optional(), page: z.string().url(), license: z.string().max(60).optional() });
export type Video = z.infer<typeof Video>;
export const Plan = z.object({ objectives: z.array(z.string().max(240)).min(2).max(6), concepts: z.array(Concept).min(3).max(8), blocks: z.array(Block).min(4).max(24), theme: z.enum(Object.keys(THEMES) as [Theme, ...Theme[]]).catch("geral").default("geral"), imageQuery: z.string().max(80).optional().catch(undefined), collage: z.array(CollageImg).max(16).default([]), videos: z.array(Video).max(6).optional() });
export type Plan = z.infer<typeof Plan>;

/** Remove citações a fontes inexistentes e blocos que ficaram sem fonte quando ela é obrigatória (RB02). */
export function sanitizePlan(raw: unknown, sources: Source[]): Plan | null {
  const ids = new Set(sources.map((s) => s.id));
  const r = raw as { blocks?: unknown[] } | null;
  if (!r || !Array.isArray(r.blocks)) return null;
  const blocks = r.blocks.map((b) => Block.safeParse(b)).filter((x) => x.success).map((x) => x.data!)
    .map((b) => ("sourceIds" in b ? { ...b, sourceIds: b.sourceIds.filter((i) => ids.has(i)) } : b) as Block)
    .filter((b) => (b.type === "evidence" || b.type === "research" || b.type === "data" || b.type === "stats" ? b.sourceIds.length > 0 : true)) // dado sem fonte = dado inventado
    .map((b) => (b.type === "diagram" ? { ...b, links: b.links.filter(([a, c]) => a >= 0 && c >= 0 && a < b.nodes.length && c < b.nodes.length) } : b));
  // A IA às vezes escreve "[s2]" no meio do texto: vira citação de verdade (sourceIds) e sai do texto.
  const tok = /\s?[\[(]((?:[swm]\d+)(?:\s*[,;]\s*[swm]\d+)*)[\])]/g;
  const fix = (b: Block): Block => {
    if (b.type !== "article") return b;
    const found = new Set(b.sourceIds);
    const paragraphs = b.paragraphs.map((p) => p.replace(tok, (_, ids: string) => { ids.split(/\s*,\s*/).forEach((i) => ids && found.add(i)); return ""; }));
    return { ...b, paragraphs, sourceIds: [...found].filter((i) => ids.has(i)).slice(0, 6) };
  };
  const p = Plan.safeParse({ ...r, blocks: blocks.map(fix) });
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
  corrections: { conceptId: string; studentStatement: string; feedback: string; sourceIds: string[]; contest?: { argument: string; verdict: "aceita" | "mantida"; reply: string } }[];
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

/** Mapa de domínio: nível por conceito a partir da agenda de revisão (passo atual + último resultado). */
export type Mastery = "dominado" | "consolidando" | "aprendendo" | "fragil";
export const MASTERY_LABEL: Record<Mastery, string> = { dominado: "Dominado", consolidando: "Consolidando", aprendendo: "Aprendendo", fragil: "Frágil" };
export function masteryOf(step: number, last: Status | null): Mastery {
  if (last === "incorreto" || last === "ausente") return "fragil";
  if (step >= 3 && last === "demonstrado") return "dominado";
  if (step >= 1) return "consolidando";
  return "aprendendo";
}

/** Exporta a sessão em Markdown (título, objetivos, conteúdo, fontes e resultado). */
export function toMarkdown(r: { topic: string; plan: Plan; sources: Source[]; assessment?: Assessment | null }) {
  const L: string[] = [`# ${r.topic}`, "", "## Objetivos", ...r.plan.objectives.map((o) => `- ${o}`), ""];
  const cite = (ids: string[] = []) => (ids.length ? ` [${ids.join(", ")}]` : "");
  for (const b of r.plan.blocks) {
    if (b.type === "hero") L.push(`> ${b.dek}`, "");
    if (b.type === "article") L.push(`## ${b.heading}${cite(b.sourceIds)}`, "", ...b.paragraphs.flatMap((p) => [p, ""]));
    if (b.type === "concept") L.push(`**${b.term}**: ${b.definition}${cite(b.sourceIds)}`, "");
    if (b.type === "evidence") L.push(`> “${b.claim}” — ${b.finding}${cite(b.sourceIds)}`, "");
    if (b.type === "timeline") L.push("### Linha do tempo", ...b.items.map((t) => `- **${t.when}**: ${t.what}`), "");
    if (b.type === "comparison") L.push(`| | ${b.left} | ${b.right} |`, "|---|---|---|", ...b.rows.map((x) => `| ${x.aspect} | ${x.a} | ${x.b} |`), "");
    if (b.type === "diagram") L.push(`### ${b.title}`, ...b.links.map(([a, c, l]) => `- ${b.nodes[a]} → ${l} → ${b.nodes[c]}`), "");
    if (b.type === "code") L.push(`### ${b.title}`, "```" + b.language, b.code, "```", b.explanation, "");
    if (b.type === "data") L.push(`### ${b.title}`, ...b.items.map((x) => `- ${x.label}: ${x.value}${b.unit ? ` ${b.unit}` : ""}`), b.note, "");
    if (b.type === "reflection") L.push(`*Reflexão:* ${b.prompt}`, "");
  }
  if (r.assessment) {
    const a = r.assessment;
    L.push("## Resultado", `Nota de conhecimento: ${a.knowledgeScore} (${grade(a.knowledgeScore)})`, "", a.summary, "");
    L.push(...a.concepts.map((c) => `- ${r.plan.concepts.find((x) => x.id === c.conceptId)?.name ?? c.conceptId}: ${STATUS_LABEL[c.status]}${c.note ? ` — ${c.note}` : ""}`), "");
  }
  L.push("## Fontes", ...r.sources.map((s) => `- [${s.id}] ${s.authors}${s.year ? ` (${s.year})` : ""}. *${s.title}*. ${s.url}`));
  return L.join("\n");
}
