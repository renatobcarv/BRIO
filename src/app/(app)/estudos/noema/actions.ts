"use server";
// NOEMA: sessões de aprendizagem ativa. Fontes vêm de APIs reais (OpenAlex, Wikipédia); a IA só cita ids dessa lista.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { aiJSON } from "@/lib/ai/providers";
import { firstStep, dueAfter, knowledgeScore, nextStep, sanitizePlan, xpFor, CollageImg, type Assessment, type Plan, type Source, type Status } from "@/lib/noema";

const err = (e: { message: string } | null) => (e ? (/relation|does not exist|schema cache/i.test(e.message) ? "Rode a migração 20261209000000_noema.sql no Supabase." : e.message) : null);
const UA = { "User-Agent": "BRIO-Estudos/1.0 (aprendizagem ativa)" };

async function getJSON<T>(url: string, ms = 7000): Promise<T | null> {
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms), next: { revalidate: 86400 } }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
}
const abstractOf = (inv: Record<string, number[]> | null | undefined) => {
  if (!inv) return null; const w: string[] = [];
  for (const [t, pos] of Object.entries(inv)) for (const p of pos) w[p] = t;
  const s = w.filter(Boolean).join(" "); return s ? s.slice(0, 900) : null;
};

/** Busca fontes reais e rastreáveis. Sem fonte, não há sessão (RB02). */
async function research(topic: string): Promise<Source[]> {
  const out: Source[] = [];
  const os = await getJSON<[string, string[]]>(`https://pt.wikipedia.org/w/api.php?action=opensearch&format=json&limit=1&search=${encodeURIComponent(topic)}`);
  const title = os?.[1]?.[0];
  if (title) {
    const w = await getJSON<{ title: string; extract?: string; content_urls?: { desktop?: { page?: string } } }>(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
    if (w?.extract) out.push({ id: "w1", kind: "enciclopedia", title: w.title, authors: "Colaboradores da Wikipédia", year: null, doi: null, url: w.content_urls?.desktop?.page ?? `https://pt.wikipedia.org/wiki/${encodeURIComponent(title)}`, venue: "Wikipédia", open: true, excerpt: w.extract.slice(0, 1200) });
  }
  type OA = { results?: { id: string; display_name?: string; publication_year?: number; doi?: string | null; type?: string; open_access?: { is_oa?: boolean; oa_url?: string | null }; primary_location?: { source?: { display_name?: string } | null; landing_page_url?: string | null } | null; authorships?: { author?: { display_name?: string } }[]; abstract_inverted_index?: Record<string, number[]> | null }[] };
  const oa = await getJSON<OA>(`https://api.openalex.org/works?search=${encodeURIComponent(topic)}&filter=has_abstract:true&sort=relevance_score:desc&per-page=8&select=id,display_name,publication_year,doi,type,open_access,primary_location,authorships,abstract_inverted_index`);
  (oa?.results ?? []).forEach((r, i) => {
    const doi = r.doi ? r.doi.replace("https://doi.org/", "") : null, url = r.doi ?? r.open_access?.oa_url ?? r.primary_location?.landing_page_url ?? r.id;
    if (!r.display_name || !url || !/^https:\/\//.test(url)) return;
    const au = (r.authorships ?? []).map((a) => a.author?.display_name).filter(Boolean) as string[];
    out.push({ id: `s${i + 1}`, kind: r.type === "review" ? "revisao" : r.type === "preprint" ? "preprint" : "artigo", title: r.display_name.slice(0, 240), authors: au.length > 3 ? `${au.slice(0, 3).join(", ")} et al.` : au.join(", ") || "Autoria não informada", year: r.publication_year ?? null, doi, url, venue: r.primary_location?.source?.display_name ?? null, open: !!r.open_access?.is_oa, excerpt: abstractOf(r.abstract_inverted_index) });
  });
  return out;
}

const strip = (h = "") => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
/** Board de colagem: imagens abertas do Wikimedia Commons sobre o tema, com crédito e licença (nunca imagem sem origem). */
async function collage(topic: string, extra?: string): Promise<CollageImg[]> {
  type C = { query?: { pages?: Record<string, { title: string; index?: number; imageinfo?: { thumburl?: string; thumbwidth?: number; thumbheight?: number; descriptionurl?: string; mime?: string; extmetadata?: Record<string, { value?: string }> }[] }> } };
  const q = (s: string) => getJSON<C>(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=14&gsrsearch=${encodeURIComponent(s + " filetype:bitmap")}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640`);
  const res = [await q(topic), extra && extra !== topic ? await q(extra) : null];
  const seen = new Set<string>(), out: CollageImg[] = [];
  for (const r of res) for (const p of Object.values(r?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
    const ii = p.imageinfo?.[0], m = ii?.extmetadata ?? {};
    if (!ii?.thumburl || !/jpe?g|png|webp/.test(ii.mime ?? "") || seen.has(ii.thumburl)) continue;
    const lic = strip(m.LicenseShortName?.value); if (!lic) continue;
    seen.add(ii.thumburl);
    const c = CollageImg.safeParse({ src: ii.thumburl, caption: strip(m.ImageDescription?.value).slice(0, 200) || p.title.replace(/^File:|\.[a-z]+$/gi, ""), credit: strip(m.Artist?.value).slice(0, 120) || "Wikimedia Commons", license: lic.slice(0, 60), page: ii.descriptionurl ?? "https://commons.wikimedia.org", w: ii.thumbwidth, h: ii.thumbheight });
    if (c.success) out.push(c.data);
    if (out.length >= 9) return out;
  }
  return out;
}

const PLAN_SCHEMA = {
  type: "object", required: ["objectives", "concepts", "blocks"],
  properties: {
    objectives: { type: "array", items: { type: "string" } },
    concepts: { type: "array", items: { type: "object", required: ["id", "name", "objective", "weight"], properties: { id: { type: "string" }, name: { type: "string" }, objective: { type: "string" }, weight: { type: "number" } } } },
    blocks: { type: "array", items: { type: "object", required: ["type"], properties: {
      type: { type: "string", enum: ["hero", "article", "concept", "evidence", "research", "timeline", "comparison", "diagram", "reflection"] },
      title: { type: "string" }, dek: { type: "string" }, heading: { type: "string" }, paragraphs: { type: "array", items: { type: "string" } },
      term: { type: "string" }, definition: { type: "string" }, claim: { type: "string" }, finding: { type: "string" },
      sourceIds: { type: "array", items: { type: "string" } }, items: { type: "array", items: { type: "object", properties: { when: { type: "string" }, what: { type: "string" } } } },
      left: { type: "string" }, right: { type: "string" }, rows: { type: "array", items: { type: "object", properties: { aspect: { type: "string" }, a: { type: "string" }, b: { type: "string" } } } },
      nodes: { type: "array", items: { type: "string" } }, links: { type: "array", items: { type: "array", items: {} } }, prompt: { type: "string" },
    } } },
  },
};

const NewZ = z.object({ topic: z.string().trim().min(2).max(160), level: z.enum(["iniciante", "intermediario", "avancado"]), goal: z.string().trim().max(400).optional(), minutes: z.number().int().min(5).max(60), intensity: z.enum(["immersive", "balanced", "focus"]) });
export async function createNoema(input: z.input<typeof NewZ>): Promise<{ id?: string; error?: string }> {
  const p = NewZ.safeParse(input); if (!p.success) return { error: "Preencha o tema (2 a 160 letras)." };
  const d = p.data, [sources, images] = await Promise.all([research(d.topic), d.intensity === "focus" ? Promise.resolve([]) : collage(d.topic)]);
  if (sources.length < 2) return { error: "Não encontrei fontes verificáveis suficientes para esse tema. Tente outro termo (ou em inglês)." };
  const system = `Você é o motor editorial do NOEMA, uma plataforma de aprendizagem ativa em português do Brasil.
Monte uma sessão de estudo de ${d.minutes} minutos, nível ${d.level}, como uma revista científica interativa.
REGRAS: use SOMENTE as fontes fornecidas, citando-as pelos ids exatos (ex.: "s1", "w1"). Nunca invente fontes, autores, DOIs ou números.
Se uma fonte só tem resumo, não diga que leu o texto integral. Quando não houver evidência, diga que é explicação geral, sem citar.
Escreva em português claro, com mecanismos, causas e exemplos. Sem HTML, sem markdown.
Estrutura: 1 hero, 3–6 article, 2–4 concept, 1–3 evidence, 1 research (com todos os ids relevantes), opcionalmente timeline/comparison/diagram, e 1 reflection final.
Conceitos: 3–8, ids curtos ("c1"...), peso 1–5 pela importância; objetivos verificáveis. Diagrama: links como [índiceOrigem, índiceDestino, "rótulo"].`;
  const user = `Tema: ${d.topic}\nObjetivo do estudante: ${d.goal || "compreender o essencial e saber explicar"}\nFontes:\n${sources.map((s) => `[${s.id}] ${s.title} (${s.authors}, ${s.year ?? "s/d"}; ${s.kind}${s.venue ? `; ${s.venue}` : ""})\nResumo: ${s.excerpt ?? "(sem resumo)"}`).join("\n\n")}`;
  const raw = await aiJSON<unknown>(null, system, user, PLAN_SCHEMA);
  if (raw && typeof raw === "object" && "error" in (raw as object)) return { error: (raw as { error: string }).error };
  const base = sanitizePlan(raw, sources);
  if (!base) return { error: "A IA devolveu um plano inválido. Tente de novo." };
  const plan = { ...base, collage: images };
  const sb = await createClient();
  const { data, error } = await sb.from("noema_sessions").insert({ topic: d.topic, level: d.level, goal: d.goal || null, minutes: d.minutes, intensity: d.intensity, sources, plan, state: "ready", checkpoint: { stage: "briefing" } }).select("id").single();
  revalidatePath("/estudos/noema");
  return error ? { error: err(error)! } : { id: data.id };
}

/** Salva etapa e progresso no servidor (RB01): recarregar a página recupera o estado. */
const CkZ = z.object({ stage: z.enum(["briefing", "immersion", "recall", "transcript", "challenge", "debrief"]), elapsedMs: z.number().min(0).max(36e5 * 3).optional(), recallMs: z.number().min(0).max(36e5).optional(), draft: z.string().max(20000).optional() });
const STATE_OF = { briefing: "ready", immersion: "studying", recall: "recording", transcript: "transcript_review", challenge: "questioning", debrief: "completed" } as const;
export async function saveCheckpoint(id: string, ck: z.input<typeof CkZ>) {
  const p = CkZ.safeParse(ck); if (!p.success || !z.string().uuid().safeParse(id).success) return { error: "Dados inválidos." };
  const sb = await createClient();
  const { data: cur } = await sb.from("noema_sessions").select("checkpoint,state").eq("id", id).maybeSingle();
  if (!cur) return { error: "Sessão não encontrada." };
  if (cur.state === "completed" && p.data.stage !== "debrief") return { error: "Sessão já concluída." };
  const { error } = await sb.from("noema_sessions").update({ checkpoint: { ...(cur.checkpoint as object), ...p.data }, state: STATE_OF[p.data.stage], updated_at: new Date().toISOString() }).eq("id", id);
  return error ? { error: err(error)! } : { ok: true };
}

const ASSESS_SCHEMA = {
  type: "object", required: ["criteria", "communication", "concepts", "corrections", "questions", "summary"],
  properties: {
    criteria: { type: "object", required: ["precisao", "cobertura", "compreensao", "aplicacao"], properties: { precisao: { type: "number" }, cobertura: { type: "number" }, compreensao: { type: "number" }, aplicacao: { type: "number" } } },
    communication: { type: "number" },
    concepts: { type: "array", items: { type: "object", required: ["conceptId", "status", "note"], properties: { conceptId: { type: "string" }, status: { type: "string", enum: ["demonstrado", "parcial", "ausente", "incorreto", "incerto"] }, note: { type: "string" } } } },
    corrections: { type: "array", items: { type: "object", required: ["conceptId", "studentStatement", "feedback", "sourceIds"], properties: { conceptId: { type: "string" }, studentStatement: { type: "string" }, feedback: { type: "string" }, sourceIds: { type: "array", items: { type: "string" } } } } },
    questions: { type: "array", items: { type: "object", required: ["conceptId", "type", "question"], properties: { conceptId: { type: "string" }, type: { type: "string", enum: ["definicao", "compreensao", "aplicacao", "analise", "critica"] }, question: { type: "string" } } } },
    summary: { type: "string" },
  },
};
const ASSESSOR = `Você é o avaliador do NOEMA. Avalie a explicação oral (transcrita) de um estudante contra os conceitos e as fontes.
Rubrica 0–100: precisao (corretude frente às evidências), cobertura (objetivos abordados, não palavras-chave), compreensao (relações, causas, mecanismos), aplicacao (exemplos, transferência).
communication (0–100) é separada: clareza e organização. Não penalize sotaque, pausas, repetições ou erros de transcrição. Nunca infira inteligência.
Para cada conceito: demonstrado, parcial, ausente (não mencionou), incorreto (afirmou algo errado) ou incerto (fontes insuficientes para julgar). Ausência de menção NÃO é erro factual.
Correções: só para afirmações erradas ou imprecisas, citando o trecho do estudante e ids de fontes da lista (nunca invente). Aceite formulações alternativas válidas.
Perguntas: 2–4, uma por lacuna de maior peso, abertas, sem induzir a resposta. Resumo: 2–4 frases, encorajador e honesto. Português do Brasil.`;

function ctx(plan: Plan, sources: Source[]) {
  return `Conceitos:\n${plan.concepts.map((c) => `[${c.id}] ${c.name} (peso ${c.weight}): ${c.objective}`).join("\n")}\n\nFontes:\n${sources.map((s) => `[${s.id}] ${s.title}: ${s.excerpt ?? "(sem resumo)"}`).join("\n")}`;
}
function clean(a: Omit<Assessment, "knowledgeScore" | "confidence" | "rubricVersion">, plan: Plan, sources: Source[]): Assessment {
  const ids = new Set(sources.map((s) => s.id)), cids = new Set(plan.concepts.map((c) => c.id));
  const concepts = plan.concepts.map((c) => { const f = (a.concepts ?? []).find((x) => x.conceptId === c.id); return { conceptId: c.id, status: (f?.status ?? "ausente") as Status, note: String(f?.note ?? "").slice(0, 600) }; });
  const criteria = { precisao: +a.criteria?.precisao || 0, cobertura: +a.criteria?.cobertura || 0, compreensao: +a.criteria?.compreensao || 0, aplicacao: +a.criteria?.aplicacao || 0 };
  const ks = knowledgeScore(criteria, concepts, plan);
  return {
    rubricVersion: "noema-r1", criteria, communication: Math.max(0, Math.min(100, +a.communication || 0)), concepts,
    corrections: (a.corrections ?? []).filter((c) => cids.has(c.conceptId)).slice(0, 8).map((c) => ({ ...c, sourceIds: (c.sourceIds ?? []).filter((i) => ids.has(i)) })),
    questions: (a.questions ?? []).filter((q) => cids.has(q.conceptId) && q.question).slice(0, 4), summary: String(a.summary ?? "").slice(0, 1200),
    knowledgeScore: ks.score, confidence: ks.confidence,
  };
}

export async function assessRecall(id: string, transcript: string): Promise<{ assessment?: Assessment; error?: string }> {
  const t = z.string().trim().min(30, "Explique um pouco mais (pelo menos algumas frases).").max(20000).safeParse(transcript);
  if (!t.success) return { error: t.error.issues[0].message };
  const sb = await createClient();
  const { data: s } = await sb.from("noema_sessions").select("plan,sources,state").eq("id", id).maybeSingle();
  if (!s) return { error: "Sessão não encontrada." };
  if (s.state === "completed") return { error: "Sessão já concluída." };
  const plan = s.plan as Plan, sources = s.sources as Source[];
  const raw = await aiJSON<Omit<Assessment, "knowledgeScore" | "confidence" | "rubricVersion">>(null, ASSESSOR, `${ctx(plan, sources)}\n\nExplicação do estudante (transcrição revisada por ele):\n"""${t.data}"""`, ASSESS_SCHEMA);
  if ("error" in (raw as object)) return { error: (raw as { error: string }).error };
  const assessment = clean(raw as never, plan, sources);
  const { error } = await sb.from("noema_sessions").update({ transcript: t.data, assessment, state: "questioning", checkpoint: { stage: "challenge" }, updated_at: new Date().toISOString() }).eq("id", id);
  return error ? { error: err(error)! } : { assessment };
}

const ReZ = { type: "object", required: ["concepts", "feedback"], properties: {
  concepts: { type: "array", items: { type: "object", required: ["conceptId", "status", "note"], properties: { conceptId: { type: "string" }, status: { type: "string", enum: ["demonstrado", "parcial", "ausente", "incorreto", "incerto"] }, note: { type: "string" } } } },
  feedback: { type: "array", items: { type: "object", required: ["conceptId", "text", "sourceIds"], properties: { conceptId: { type: "string" }, text: { type: "string" }, sourceIds: { type: "array", items: { type: "string" } } } } },
} };
export type Report = { assessment: Assessment; answers: { conceptId: string; question: string; answer: string; feedback: string; sourceIds: string[] }[]; xp: number; reviews: { concept: string; due: string }[] };

export async function submitAnswers(id: string, answers: { conceptId: string; question: string; answer: string }[]): Promise<{ report?: Report; error?: string }> {
  const A = z.array(z.object({ conceptId: z.string().max(20), question: z.string().max(600), answer: z.string().max(6000) })).max(6).safeParse(answers);
  if (!A.success) return { error: "Respostas inválidas." };
  const sb = await createClient();
  const { data: s } = await sb.from("noema_sessions").select("plan,sources,assessment,state").eq("id", id).maybeSingle();
  if (!s?.assessment) return { error: "Faça a explicação primeiro." };
  if (s.state === "completed") return { error: "Sessão já concluída." };
  const plan = s.plan as Plan, sources = s.sources as Source[], ids = new Set(sources.map((x) => x.id));
  let a = s.assessment as Assessment, fb: Report["answers"] = [];
  const real = A.data.filter((x) => x.answer.trim().length > 3);
  if (real.length) {
    const r = await aiJSON<{ concepts: { conceptId: string; status: Status; note: string }[]; feedback: { conceptId: string; text: string; sourceIds: string[] }[] }>(null,
      `${ASSESSOR}\nAgora reavalie SOMENTE os conceitos perguntados, considerando a explicação anterior mais as respostas. Um conceito só melhora se a resposta demonstrar. Dê feedback curto por resposta, com fontes da lista.`,
      `${ctx(plan, sources)}\n\nAvaliação anterior: ${JSON.stringify(a.concepts)}\n\nRespostas:\n${real.map((x) => `[${x.conceptId}] P: ${x.question}\nR: ${x.answer}`).join("\n\n")}`, ReZ);
    if (!("error" in (r as object))) {
      const rr = r as { concepts: { conceptId: string; status: Status; note: string }[]; feedback: { conceptId: string; text: string; sourceIds: string[] }[] };
      const asked = new Set(real.map((x) => x.conceptId));
      const concepts = a.concepts.map((c) => { const n = rr.concepts?.find((x) => x.conceptId === c.conceptId); return n && asked.has(c.conceptId) ? { ...c, status: n.status, note: String(n.note).slice(0, 600) } : c; });
      const ks = knowledgeScore(a.criteria, concepts, plan);
      a = { ...a, concepts, knowledgeScore: Math.max(a.knowledgeScore, ks.score), confidence: ks.confidence };
      fb = real.map((x) => { const f = rr.feedback?.find((y) => y.conceptId === x.conceptId); return { ...x, feedback: String(f?.text ?? "").slice(0, 900), sourceIds: (f?.sourceIds ?? []).filter((i) => ids.has(i)) }; });
    } else fb = real.map((x) => ({ ...x, feedback: "", sourceIds: [] }));
  }
  // Revisão por conceito.
  const today = todayISO(), rows = plan.concepts.map((c) => { const st = a.concepts.find((x) => x.conceptId === c.id)?.status ?? "ausente", step = firstStep(st); return { session_id: id, concept_id: c.id, concept: c.name, due_at: dueAfter(today, step), step, last_status: st, history: [{ date: today, status: st }] }; });
  await sb.from("noema_reviews").upsert(rows, { onConflict: "session_id,concept_id" });
  const report: Report = { assessment: a, answers: fb, xp: xpFor(a.concepts, a.corrections.length), reviews: rows.map((r) => ({ concept: r.concept, due: r.due_at })) };
  const { error } = await sb.from("noema_sessions").update({ assessment: a, answers: fb, report, state: "completed", checkpoint: { stage: "debrief" }, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/estudos/noema");
  return error ? { error: err(error)! } : { report };
}

/** Revisita: mini recall de um conceito vencido. */
export async function reviewConcept(reviewId: string, explanation: string): Promise<{ status?: Status; feedback?: string; due?: string; error?: string }> {
  const t = z.string().trim().min(15, "Explique em pelo menos uma frase.").max(6000).safeParse(explanation);
  if (!t.success) return { error: t.error.issues[0].message };
  const sb = await createClient();
  const { data: r } = await sb.from("noema_reviews").select("id,session_id,concept_id,concept,step,history").eq("id", reviewId).maybeSingle();
  if (!r) return { error: "Revisão não encontrada." };
  const { data: s } = await sb.from("noema_sessions").select("plan,sources").eq("id", r.session_id).maybeSingle();
  if (!s) return { error: "Sessão não encontrada." };
  const plan = s.plan as Plan, c = plan.concepts.find((x) => x.id === r.concept_id);
  const out = await aiJSON<{ status: Status; feedback: string }>(null, `${ASSESSOR}\nAvalie só este conceito numa revisão rápida, sem consulta. Devolva status e um feedback curto (2–3 frases) com o que faltou.`,
    `Conceito: ${r.concept} — ${c?.objective ?? ""}\n\nFontes:\n${(s.sources as Source[]).map((x) => `[${x.id}] ${x.title}: ${x.excerpt ?? ""}`).join("\n")}\n\nExplicação:\n"""${t.data}"""`,
    { type: "object", required: ["status", "feedback"], properties: { status: { type: "string", enum: ["demonstrado", "parcial", "ausente", "incorreto", "incerto"] }, feedback: { type: "string" } } });
  if ("error" in (out as object)) return { error: (out as { error: string }).error };
  const o = out as { status: Status; feedback: string }, today = todayISO(), step = nextStep(r.step, o.status), due = dueAfter(today, step);
  const { error } = await sb.from("noema_reviews").update({ step, due_at: due, last_status: o.status, history: [...((r.history as unknown[]) ?? []), { date: today, status: o.status }] }).eq("id", reviewId);
  revalidatePath("/estudos/noema");
  return error ? { error: err(error)! } : { status: o.status, feedback: String(o.feedback).slice(0, 900), due };
}

export async function deleteNoema(id: string) {
  const sb = await createClient(); const { error } = await sb.from("noema_sessions").delete().eq("id", id); revalidatePath("/estudos/noema"); return error ? { error: err(error)! } : { ok: true };
}
