"use server";
// NOEMA: sessões de aprendizagem ativa. Fontes vêm de APIs reais (OpenAlex, Wikipédia); a IA só cita ids dessa lista.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { aiJSON } from "@/lib/ai/providers";
import { FOREIGN, Video, firstStep, dueAfter, knowledgeScore, nextStep, sanitizePlan, xpFor, CollageImg, THEMES, type Assessment, type Plan, type Source, type Status } from "@/lib/noema";

const err = (e: { message: string } | null) => (e ? (/relation|does not exist|schema cache/i.test(e.message) ? "Rode a migração 20261209000000_noema.sql no Supabase." : e.message) : null);
// Política da Wikimedia: User-Agent identificável com um contato (URL do app).
const UA = { "User-Agent": "BRIO-Estudos/1.0 (https://brio-steel.vercel.app; aprendizagem ativa)", "Api-User-Agent": "BRIO-Estudos/1.0 (https://brio-steel.vercel.app)" };

async function getJSON<T>(url: string, ms = 7000): Promise<T | null> {
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms), next: { revalidate: 86400 } }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
}
const abstractOf = (inv: Record<string, number[]> | null | undefined) => {
  if (!inv) return null; const w: string[] = [];
  for (const [t, pos] of Object.entries(inv)) for (const p of pos) w[p] = t;
  const s = w.filter(Boolean).join(" "); return s ? s.slice(0, 900) : null;
};

type OA = { results?: { id: string; display_name?: string; publication_year?: number; doi?: string | null; type?: string; open_access?: { is_oa?: boolean; oa_url?: string | null }; best_oa_location?: { pdf_url?: string | null } | null; primary_location?: { source?: { display_name?: string } | null; landing_page_url?: string | null } | null; authorships?: { author?: { display_name?: string } }[]; abstract_inverted_index?: Record<string, number[]> | null }[] };
const OA_SELECT = "id,display_name,publication_year,doi,type,open_access,best_oa_location,primary_location,authorships,abstract_inverted_index";
const oaSearch = (q: string, extra = "", n = 6) => getJSON<OA>(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&filter=has_abstract:true${extra}&sort=relevance_score:desc&per-page=${n}&select=${OA_SELECT}`);

/** Busca fontes reais e rastreáveis. Sem fonte, não há sessão (RB02). Devolve também os títulos da Wikipédia (pt e en) para achar imagens. */
async function research(topic: string): Promise<{ sources: Source[]; pt?: string; en?: string }> {
  const out: Source[] = [];
  const os = await getJSON<[string, string[]]>(`https://pt.wikipedia.org/w/api.php?action=opensearch&format=json&limit=4&search=${encodeURIComponent(topic)}`);
  let pt = os?.[1]?.[0], en: string | undefined;
  const related = (os?.[1] ?? []).slice(1, 4);
  if (pt) {
    // Artigo em português + o título do mesmo artigo em inglês (segue redirecionamentos).
    type LL = { query?: { redirects?: { from: string; to: string; tofragment?: string }[]; pages?: Record<string, { title: string; langlinks?: { "*": string }[] }> } };
    const [w, ll] = await Promise.all([
      getJSON<{ title: string; extract?: string; content_urls?: { desktop?: { page?: string } } }>(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pt)}`),
      getJSON<LL>(`https://pt.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=langlinks&lllang=en&titles=${encodeURIComponent(pt)}`),
    ]);
    const page = Object.values(ll?.query?.pages ?? {})[0];
    // Redirecionou para uma SEÇÃO de outro artigo (ex.: "Juros compostos" → "Juro#Juros compostos")? Então o artigo é mais amplo que o tema
    // e o título em inglês puxaria estudos fora do assunto. Sinônimo simples ("imunológico" → "imunitário") continua valendo.
    const same = !ll?.query?.redirects?.some((r) => r.tofragment);
    if (page?.title) pt = page.title;
    en = same ? page?.langlinks?.[0]?.["*"]?.replace(/\s*\(.*\)$/, "") : undefined;
    if (w?.extract) out.push({ id: "w1", kind: "enciclopedia", title: w.title, authors: "Colaboradores da Wikipédia", year: null, doi: null, url: w.content_urls?.desktop?.page ?? `https://pt.wikipedia.org/wiki/${encodeURIComponent(pt)}`, venue: "Wikipédia", open: true, excerpt: w.extract.slice(0, 1200) });
  }
  // Mais densidade: o artigo em inglês (costuma ser bem mais completo) e verbetes vizinhos em português.
  type Sum = { title: string; extract?: string; type?: string; content_urls?: { desktop?: { page?: string } } };
  const sums = await Promise.all([
    en ? getJSON<Sum>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(en)}`).then((x) => x && { ...x, lang: "en" }) : null,
    ...related.map((t) => getJSON<Sum>(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t)}`).then((x) => x && { ...x, lang: "pt" })),
  ]);
  for (const x of sums) if (x?.extract && x.type !== "disambiguation" && x.extract.length > 200 && !out.some((o) => o.title === x.title) && out.length < 4)
    out.push({ id: `w${out.length + 1}`, kind: "enciclopedia", title: x.title, authors: x.lang === "en" ? "Wikipedia contributors" : "Colaboradores da Wikipédia", year: null, doi: null, url: x.content_urls?.desktop?.page ?? `https://${x.lang}.wikipedia.org/wiki/${encodeURIComponent(x.title)}`, venue: x.lang === "en" ? "Wikipedia (inglês)" : "Wikipédia", open: true, excerpt: x.extract.slice(0, 1200) });
  // Estudos: os mais relevantes em português e, pelo título em inglês, os mais citados da literatura internacional.
  // Mais revisões (sínteses da área) e estudos abertos com PDF para leitura completa.
  const [ptr, enr, rev, opn] = await Promise.all([
    oaSearch(topic, "", en ? 5 : 10),
    en ? oaSearch(en, ",cited_by_count:>20", 8) : Promise.resolve(null),
    oaSearch(en ?? topic, ",type:review,cited_by_count:>10", 4),
    oaSearch(en ?? topic, ",is_oa:true,cited_by_count:>5", 4),
  ]);
  const seen = new Set<string>();
  [...(rev?.results ?? []), ...(enr?.results ?? []), ...(opn?.results ?? []), ...(ptr?.results ?? [])].forEach((r) => {
    const doi = r.doi ? r.doi.replace("https://doi.org/", "") : null, url = r.doi ?? r.open_access?.oa_url ?? r.primary_location?.landing_page_url ?? r.id;
    if (!r.display_name || !url || !/^https:\/\//.test(url) || seen.has(r.id) || out.length >= 18) return;
    seen.add(r.id);
    const au = (r.authorships ?? []).map((a) => a.author?.display_name).filter(Boolean) as string[];
    out.push({ id: `s${out.filter((x) => x.id.startsWith("s")).length + 1}`, kind: r.type === "review" ? "revisao" : r.type === "preprint" ? "preprint" : "artigo", title: r.display_name.slice(0, 240), authors: au.length > 3 ? `${au.slice(0, 3).join(", ")} et al.` : au.join(", ") || "Autoria não informada", year: r.publication_year ?? null, doi, url, venue: r.primary_location?.source?.display_name ?? null, open: !!r.open_access?.is_oa, excerpt: abstractOf(r.abstract_inverted_index), pdf: r.open_access?.is_oa && /^https:\/\//.test(r.best_oa_location?.pdf_url ?? "") ? r.best_oa_location!.pdf_url! : null });
  });
  return { sources: out, pt, en };
}

const strip = (h = "") => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
/** Nada de símbolos religiosos, ocultos ou de culto nas imagens; nem cédulas, selos e retratos genéricos que não ensinam. */
const BLOCKED = /church|igreja|cathedral|catedral|chapel|capela|cross|crucif|cruz|saint|santo|santa |bible|b[ií]blia|relig|spiritual|espírit|catequ|temple|templo|mosque|mesquita|altar|occult|ocult|tarot|zodiac|zod[ií]aco|astrolog|pentagram|deity|divindade|idol|[ií]dolo|angel|anjo|demon|dem[ôo]nio|buddha|buda|shrine|santu[áa]rio|halloween|witch|bruxa|bank ?note|c[ée]dula|stamp|selo postal/i;
type II = { thumburl?: string; thumbwidth?: number; thumbheight?: number; descriptionurl?: string; mime?: string; extmetadata?: Record<string, { value?: string }> };
type CQ = { query?: { pages?: Record<string, { title: string; index?: number; imageinfo?: II[] }> } };
const II_PROPS = "prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatalanguage=pt";
/** Legenda legível para quem fala português: alfabeto latino (descarta árabe, cirílico, CJK…). */
const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;
const toImg = (title: string, ii?: II, caption?: string): CollageImg | null => {
  const m = ii?.extmetadata ?? {}, lic = strip(m.LicenseShortName?.value), desc = strip(m.ImageDescription?.value);
  const cap = (caption || desc).trim();
  if (!ii?.thumburl || FOREIGN.test(`${title} ${caption ?? ""} ${desc}`) || !/jpe?g|png|webp|gif|svg/.test(ii.mime ?? "") || !lic || (cap && !LATIN.test(cap)) || BLOCKED.test(`${title} ${desc} ${caption ?? ""} ${strip(m.Categories?.value)}`)) return null;
  const c = CollageImg.safeParse({ src: ii.thumburl.replace(/\?utm_[^#]*$/, ""), caption: (caption || desc).slice(0, 200) || title.replace(/^(File|Arquivo):|\.[a-z]+$/gi, "").replace(/_/g, " "), credit: strip(m.Artist?.value).slice(0, 120) || "Wikimedia Commons", license: lic.slice(0, 60), page: ii.descriptionurl ?? "https://commons.wikimedia.org", w: ii.thumbwidth, h: ii.thumbheight });
  return c.success ? c.data : null;
};

/**
 * Board de colagem: primeiro as imagens dos próprios artigos da Wikipédia (en e pt), que são as mais relevantes;
 * depois completa com busca no Commons pelo título em inglês. Só imagens com licença e crédito.
 */
/** Acha o artigo da Wikipédia em inglês que melhor cobre um termo (ex.: "retrieval practice" → "Testing effect"). */
async function enArticles(q: string) {
  const r = await getJSON<{ query?: { search?: { title: string }[] } }>(`https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srlimit=3&srsearch=${encodeURIComponent(q)}`);
  return (r?.query?.search ?? []).map((x) => x.title);
}

async function collage(pt?: string, en?: string, query?: string): Promise<CollageImg[]> {
  // Sem artigo próprio: junta as imagens dos 3 artigos em inglês mais próximos do termo.
  // Sempre junta também os artigos em inglês vizinhos do tema: mais imagens, mais ângulos.
  // Só vizinhos que compartilham uma palavra-raiz com o tema ("Logical fallacy" → "Straw man" não; "List of fallacies" sim): evita puxar artigos tangenciais.
  const roots = (t: string) => t.toLowerCase().split(/[^a-z\u00c0-\u024f]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5));
  const base = roots(query ?? en ?? "");
  const extra = (en || query) ? (await enArticles(query ?? en!)).filter((t) => t !== en && (!en || roots(t).some((r) => base.includes(r)))) : [];
  if (!en && extra.length) en = extra.shift();
  type ML = { items?: { title: string; type: string; caption?: { text?: string } }[] };
  // Português primeiro (legendas no nosso idioma), depois inglês.
  const lists = await Promise.all([
    pt ? getJSON<ML>(`https://pt.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(pt.replace(/ /g, "_"))}`) : null,
    ...[en, ...extra.slice(1)].filter(Boolean).map((t) => getJSON<ML>(`https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(t!.replace(/ /g, "_"))}`)),
  ]);
  const files = new Map<string, string | undefined>();
  for (const l of lists) for (const it of l?.items ?? []) if (it.type === "image" && it.caption?.text) {
    // Mesmo nome que o Commons devolve: prefixo "File:" (pt usa "Ficheiro:"/"Arquivo:") e espaços no lugar de "_".
    const key = `File:${it.title.replace(/^[^:]+:/, "").replace(/_/g, " ")}`;
    if (!files.has(key)) files.set(key, it.caption.text);
  }
  const out: CollageImg[] = [], seen = new Set<string>();
  const push = (x: CollageImg | null) => { if (x && !seen.has(x.src) && out.length < 16) { seen.add(x.src); out.push(x); } };
  const titles = [...files.keys()].slice(0, 45);
  if (titles.length) {
    const r = await getJSON<CQ>(`https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(titles.join("|"))}&${II_PROPS}`);
    const byTitle = new Map(Object.values(r?.query?.pages ?? {}).map((p) => [p.title, p.imageinfo?.[0]]));
    for (const t of titles) push(toImg(t, byTitle.get(t), files.get(t)));
  }
  // Reserva: busca no Commons só com o título em inglês (busca em português traz muito ruído).
  const q = en ?? query;
  if (out.length < 10 && q) {
    const find = (term: string) => getJSON<CQ>(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent(`${term} filetype:bitmap`)}&${II_PROPS}`);
    const r = await find(`"${q}"`); // só frase exata: busca solta no acervo traz muito ruído
    // Commons é multilíngue: na reserva, só legendas que parecem português ou inglês.
    const PTEN = /\b(the|of|and|with|for|from|is|are|o|os|as|de|do|da|dos|das|em|um|uma|com|para|que)\b/i, OTHER = /\b(der|die|das|und|van|het|een|się|és|est|et|del|los|las|el|il|della)\b/i;
    for (const p of Object.values(r?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
      const im = toImg(p.title, p.imageinfo?.[0]);
      if (im && PTEN.test(im.caption) && !OTHER.test(im.caption)) push(im);
    }
  }
  return out;
}

const capKey = (c: string) => c.slice(0, 40).toLowerCase();
const dedupe = (l: CollageImg[]) => l.filter((x, i) => l.findIndex((y) => y.src === x.src || capKey(y.caption) === capKey(x.caption)) === i).slice(0, 16);

/**
 * Vídeos do tema. YouTube só pela API oficial (precisa de YOUTUBE_API_KEY na Vercel): ids reais, incorporáveis, busca segura,
 * em português primeiro. Sem chave, ou como complemento, vídeos abertos do Wikimedia Commons. Nada religioso ou místico.
 */
async function videos(topic: string, en?: string): Promise<Video[]> {
  const out: Video[] = [];
  const key = process.env.YOUTUBE_API_KEY;
  if (key) {
    type YT = { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; thumbnails?: { high?: { url?: string }; medium?: { url?: string } } } }[] };
    const yt = (q: string, lang: string) => getJSON<YT>(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5&safeSearch=strict&videoEmbeddable=true&relevanceLanguage=${lang}&q=${encodeURIComponent(q)}&key=${key}`);
    const [pt, enr] = await Promise.all([yt(`${topic} explicação`, "pt"), en ? yt(`${en} explained`, "en") : null]);
    for (const it of [...(pt?.items ?? []).slice(0, 3), ...(enr?.items ?? []).slice(0, 2)]) {
      const id = it.id?.videoId, sn = it.snippet; if (!id || !sn?.title) continue;
      const title = sn.title.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
      if (BLOCKED.test(`${title} ${sn.channelTitle}`) || out.some((v) => v.id === id)) continue;
      const v = Video.safeParse({ kind: "youtube", id, title: title.slice(0, 200), channel: (sn.channelTitle ?? "YouTube").slice(0, 120), thumb: sn.thumbnails?.high?.url ?? sn.thumbnails?.medium?.url, page: `https://www.youtube.com/watch?v=${id}` });
      if (v.success) out.push(v.data);
    }
  }
  if (out.length < 4 && en) {
    const r = await getJSON<CQ>(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(`"${en}" filetype:video`)}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatalanguage=pt`);
    for (const p of Object.values(r?.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0] as (II & { url?: string }) | undefined, m = ii?.extmetadata ?? {}, lic = strip(m.LicenseShortName?.value), desc = strip(m.ImageDescription?.value);
      if (!ii?.url || !/video\/(webm|ogg|mp4)/.test(ii.mime ?? "") || !lic || BLOCKED.test(`${p.title} ${desc}`) || FOREIGN.test(`${p.title} ${desc}`) || /\b(der|die|das|und|von|het|een|les|des|del|los|las|della|erkl\u00e4r)/i.test(`${p.title} ${desc}`)) continue; // só pt/en
      const v = Video.safeParse({ kind: "commons", id: ii.url, title: (desc || p.title.replace(/^File:|\.[a-z0-9]+$/gi, "")).slice(0, 200), channel: strip(m.Artist?.value).slice(0, 120) || "Wikimedia Commons", thumb: ii.thumburl, page: ii.descriptionurl ?? "https://commons.wikimedia.org", license: lic.slice(0, 60) });
      if (v.success && out.length < 6) out.push(v.data);
    }
  }
  return out;
}

/** Busca vídeos uma vez por sessão (também nas antigas) e guarda no plano; [] marca "já procurei". */
export async function fillVideos(id: string): Promise<{ videos?: Video[] }> {
  const sb = await createClient();
  const { data: s } = await sb.from("noema_sessions").select("topic,plan,intensity").eq("id", id).maybeSingle();
  if (!s || s.intensity === "focus") return {};
  const plan = s.plan as Plan;
  if (plan.videos) return { videos: plan.videos };
  const t = await research(s.topic).catch(() => null);
  const list = await videos(s.topic, t?.en ?? plan.imageQuery);
  await sb.from("noema_sessions").update({ plan: { ...plan, videos: list } }).eq("id", id);
  return { videos: list };
}

/** Sessões sem colagem (antigas ou sem artigo na Wikipédia): busca as imagens ao abrir e salva no plano. */
export async function fillCollage(id: string): Promise<{ collage?: CollageImg[] }> {
  const sb = await createClient();
  const { data: s } = await sb.from("noema_sessions").select("topic,plan,intensity").eq("id", id).maybeSingle();
  if (!s || s.intensity === "focus") return {};
  const plan = s.plan as Plan;
  if ((plan.collage ?? []).length >= 8) return { collage: plan.collage };
  const t = await research(s.topic).catch(() => null);
  let images = await collage(t?.pt, t?.en);
  if (images.length < 12) {
    // Sessão antiga sem termo em inglês: pede à IA só o termo de busca (chamada curta).
    let q = plan.imageQuery || t?.en;
    if (!q) { const o = await aiJSON<{ q: string }>(null, "Traduza o tema para 2–4 palavras em inglês que achariam diagramas didáticos dele no Wikimedia Commons. Só o termo.", s.topic, { type: "object", required: ["q"], properties: { q: { type: "string" } } }); q = "error" in (o as object) ? undefined : String((o as { q: string }).q).slice(0, 80); }
    if (q) images = dedupe([...images, ...(await collage(undefined, undefined, q))]);
  }
  if (images.length) await sb.from("noema_sessions").update({ plan: { ...plan, collage: images } }).eq("id", id);
  return { collage: images };
}

const PLAN_SCHEMA = {
  type: "object", required: ["objectives", "concepts", "blocks"],
  properties: {
    objectives: { type: "array", items: { type: "string" } },
    theme: { type: "string", enum: Object.keys(THEMES) },
    imageQuery: { type: "string", description: "2–4 palavras EM INGLÊS para buscar imagens didáticas do tema no Wikimedia Commons (ex.: \"retrieval practice memory\", \"photosynthesis diagram\")" },
    concepts: { type: "array", items: { type: "object", required: ["id", "name", "objective", "weight"], properties: { id: { type: "string" }, name: { type: "string" }, objective: { type: "string" }, weight: { type: "number" } } } },
    blocks: { type: "array", items: { type: "object", required: ["type"], properties: {
      type: { type: "string", enum: ["hero", "article", "concept", "evidence", "research", "timeline", "comparison", "diagram", "reflection", "code", "data", "stats", "steps", "quote"] },
      language: { type: "string" }, code: { type: "string" }, explanation: { type: "string" }, unit: { type: "string" }, note: { type: "string" }, value: { type: "number" }, label: { type: "string" },
      text: { type: "string" }, title: { type: "string" }, dek: { type: "string" }, heading: { type: "string" }, paragraphs: { type: "array", items: { type: "string" } },
      term: { type: "string" }, definition: { type: "string" }, claim: { type: "string" }, finding: { type: "string" },
      sourceIds: { type: "array", items: { type: "string" } }, items: { type: "array", items: { type: "object", properties: { when: { type: "string" }, what: { type: "string" }, label: { type: "string" }, value: { description: "number em data; texto curto (ex.: \"40%\", \"7 dias\") em stats" }, detail: { type: "string" } } } },
      left: { type: "string" }, right: { type: "string" }, rows: { type: "array", items: { type: "object", properties: { aspect: { type: "string" }, a: { type: "string" }, b: { type: "string" } } } },
      nodes: { type: "array", items: { type: "string" } }, links: { type: "array", items: { type: "array", items: {} } }, prompt: { type: "string" },
    } } },
  },
};

const NewZ = z.object({ material: z.object({ name: z.string().max(160), text: z.string().max(40000) }).optional(), topic: z.string().trim().min(2).max(160), level: z.enum(["iniciante", "intermediario", "avancado"]), goal: z.string().trim().max(400).optional(), minutes: z.number().int().min(5).max(60), intensity: z.enum(["immersive", "balanced", "focus"]) });
export async function createNoema(input: z.input<typeof NewZ>): Promise<{ id?: string; error?: string }> {
  const p = NewZ.safeParse(input); if (!p.success) return { error: "Preencha o tema (2 a 160 letras)." };
  const d = p.data, found = await research(d.topic), sources = found.sources;
  // Material próprio (PDF ou texto enviado): vira a fonte "m1", citável como as outras.
  const mat = d.material?.text.replace(/\s+/g, " ").trim();
  if (mat && mat.length > 200) sources.unshift({ id: "m1", kind: "material", title: d.material!.name.slice(0, 160) || "Seu material", authors: "Enviado por você", year: null, doi: null, url: "https://brio-steel.vercel.app/estudos/noema", venue: null, open: false, excerpt: mat.slice(0, 12000) });
  const imagesP = d.intensity === "focus" ? Promise.resolve([]) : collage(found.pt, found.en);
  const videosP = d.intensity === "focus" ? Promise.resolve([]) : videos(d.topic, found.en).catch(() => []);
  if (sources.length < 2) return { error: "Não encontrei fontes verificáveis suficientes para esse tema. Tente outro termo (ou em inglês)." };
  const system = `Você é o motor editorial do NOEMA, uma plataforma de aprendizagem ativa em português do Brasil.
Monte uma sessão de estudo de ${d.minutes} minutos, nível ${d.level}, como uma revista científica interativa.
REGRAS: use SOMENTE as fontes fornecidas, citando-as pelos ids exatos (ex.: "s1", "w1"). Nunca invente fontes, autores, DOIs ou números.
Cruze as fontes: use a maioria delas, aponte onde concordam e onde divergem. Se uma fonte só tem resumo, não diga que leu o texto integral. Quando não houver evidência, diga que é explicação geral, sem citar.
Escreva em português claro, com mecanismos, causas e exemplos. Sem HTML, sem markdown.
Estilo REVISTA VISUAL, não apostila: pouco texto corrido, muito gráfico. Cada "article" tem no máximo 2 parágrafos curtos (até 70 palavras cada), sem encher linguiça.
Estrutura: 1 hero, 4–6 article, e DEPOIS DE CADA article um bloco visual diferente, alternando entre: "steps" (processo em 3–6 etapas: label curto + detail de 1 frase), "diagram" (relações entre 4–7 ideias), "comparison" (antes/depois, mito/fato, A/B), "stats" (2–4 números grandes, value curto como "40%" ou "24 h", SÓ com números que estão nas fontes, com sourceIds), "timeline", "data" (só com números reais das fontes) e "quote" (frase-síntese marcante, até 25 palavras, sua ou da fonte).
Inclua ao menos 1 steps, 1 diagram e 1 comparison; 2–4 concept; 1–3 evidence curtas; 1 research (todos os ids relevantes) e 1 reflection final.
Tema de programação ou tecnologia: inclua 1–2 blocos "code" (title, language, code curto e correto, explanation). Só use "data" (title, unit, items com label e value numérico, note, sourceIds) quando houver números REAIS nas fontes; nunca invente dados.
Se houver fonte "m1" (material do estudante), priorize-a e cite-a.
Dê "imageQuery": 2–4 palavras em inglês que achariam diagramas ou ilustrações didáticas do tema.
Nunca escreva ids de fonte como "[s2]" ou "(s6, s12)" dentro do texto; use apenas o campo sourceIds.
Classifique "theme" em: ${Object.keys(THEMES).join(", ")}.
Conceitos: 3–8, ids curtos ("c1"...), peso 1–5 pela importância; objetivos verificáveis. Diagrama: links como [índiceOrigem, índiceDestino, "rótulo"].`;
  const user = `Tema: ${d.topic}\nObjetivo do estudante: ${d.goal || "compreender o essencial e saber explicar"}\nFontes:\n${sources.map((s) => `[${s.id}] ${s.title} (${s.authors}, ${s.year ?? "s/d"}; ${s.kind}${s.venue ? `; ${s.venue}` : ""})\nResumo: ${s.excerpt ?? "(sem resumo)"}`).join("\n\n")}`;
  const raw = await aiJSON<unknown>(null, system, user, PLAN_SCHEMA, 16000);
  if (raw && typeof raw === "object" && "error" in (raw as object)) return { error: (raw as { error: string }).error };
  const base = sanitizePlan(raw, sources);
  if (!base) return { error: "A IA devolveu um plano inválido. Tente de novo." };
  let images = await imagesP;
  // Sem artigo na Wikipédia (ou com poucas imagens): busca pelo termo em inglês que a IA sugeriu.
  if (d.intensity !== "focus" && images.length < 12 && base.imageQuery) images = dedupe([...images, ...(await collage(undefined, undefined, base.imageQuery))]);
  const plan = { ...base, collage: images, videos: await videosP };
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

/** Contestação (seção 06): o estudante argumenta contra uma correção; a IA rejulga com as fontes e a nota é recalculada no servidor. */
export async function contestCorrection(id: string, index: number, argument: string): Promise<{ assessment?: Assessment; error?: string }> {
  const t = z.string().trim().min(15, "Explique por que discorda (uma ou duas frases).").max(3000).safeParse(argument);
  if (!t.success) return { error: t.error.issues[0].message };
  const sb = await createClient();
  const { data: s } = await sb.from("noema_sessions").select("plan,sources,assessment,report").eq("id", id).maybeSingle();
  const a = s?.assessment as Assessment | undefined, c = a?.corrections[index];
  if (!s || !a || !c) return { error: "Correção não encontrada." };
  if (c.contest) return { error: "Esta correção já foi contestada." };
  const plan = s.plan as Plan, sources = s.sources as Source[];
  const out = await aiJSON<{ verdict: "aceita" | "mantida"; reply: string; status: Status }>(null,
    `${ASSESSOR}\nO estudante contesta uma correção. Rejulgue com honestidade usando SÓ as fontes. Se a afirmação dele for uma formulação alternativa válida ou a correção estiver errada, verdict "aceita" e dê o novo status do conceito. Se a correção estiver certa, verdict "mantida" e explique com gentileza, citando a fonte pelo id.`,
    `${ctx(plan, sources)}\n\nConceito: ${c.conceptId}\nO estudante disse: "${c.studentStatement}"\nCorreção dada: ${c.feedback}\nArgumento do estudante: """${t.data}"""`,
    { type: "object", required: ["verdict", "reply", "status"], properties: { verdict: { type: "string", enum: ["aceita", "mantida"] }, reply: { type: "string" }, status: { type: "string", enum: ["demonstrado", "parcial", "ausente", "incorreto", "incerto"] } } });
  if ("error" in (out as object)) return { error: (out as { error: string }).error };
  const o = out as { verdict: "aceita" | "mantida"; reply: string; status: Status };
  const corrections = a.corrections.map((x, i) => (i === index ? { ...x, contest: { argument: t.data, verdict: o.verdict, reply: String(o.reply).slice(0, 900) } } : x));
  let concepts = a.concepts;
  if (o.verdict === "aceita") concepts = concepts.map((x) => (x.conceptId === c.conceptId ? { ...x, status: o.status, note: `Revisto após contestação: ${String(o.reply).slice(0, 300)}` } : x));
  const ks = knowledgeScore(a.criteria, concepts, plan);
  const next: Assessment = { ...a, corrections, concepts, knowledgeScore: o.verdict === "aceita" ? Math.max(a.knowledgeScore, ks.score) : a.knowledgeScore, confidence: ks.confidence };
  const report = s.report ? { ...(s.report as Report), assessment: next } : null;
  const { error } = await sb.from("noema_sessions").update({ assessment: next, ...(report ? { report } : {}), updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/estudos/noema");
  return error ? { error: err(error)! } : { assessment: next };
}

/** Favoritos (RF20). Precisa da coluna "favorite" (migração 20261210000000_noema_extras.sql). */
export async function setFavorite(id: string, favorite: boolean) {
  const sb = await createClient();
  const { error } = await sb.from("noema_sessions").update({ favorite }).eq("id", id);
  revalidatePath("/estudos/noema");
  return error ? { error: /favorite/.test(error.message) ? "Rode a migração 20261210000000_noema_extras.sql no Supabase para usar favoritos." : error.message } : { ok: true };
}

export type Suggestion = { topic: string; why: string; level: "iniciante" | "intermediario" | "avancado"; goal: string; kind: "reforco" | "aprofundar" | "conectar" | "novo" };
/**
 * Tema proposto pela IA: lê o que você já estudou e os conceitos frágeis do mapa de domínio
 * e propõe 3 caminhos (reforçar, aprofundar, conectar ou algo novo). Sem histórico, propõe temas de base.
 */
export async function suggestTopics(): Promise<{ suggestions?: Suggestion[]; error?: string }> {
  const sb = await createClient();
  const [s, r] = await Promise.all([
    sb.from("noema_sessions").select("topic,level,score:assessment->knowledgeScore").order("created_at", { ascending: false }).limit(15),
    sb.from("noema_reviews").select("concept,step,last_status,noema_sessions(topic)").in("last_status", ["incorreto", "ausente", "parcial"]).limit(30),
  ]);
  const hist = (s.data ?? []) as { topic: string; level: string; score: number | null }[];
  const weak = (r.data ?? []).map((x) => `${x.concept} (${((x.noema_sessions as unknown as { topic?: string } | null)?.topic) ?? ""}: ${x.last_status})`);
  // Variedade de verdade: a cada pedido sorteia áreas diferentes do saber, para a IA não ficar presa em um nicho.
  const AREAS_SABER = ["filosofia", "lógica", "matemática", "estatística", "física", "química", "biologia", "neurociência", "medicina e saúde", "nutrição", "psicologia", "história", "geografia", "sociologia", "economia", "finanças pessoais", "direito", "política e cidadania", "língua portuguesa (gramática)", "redação e escrita", "literatura", "inglês", "artes visuais", "música", "arquitetura", "computação", "inteligência artificial", "engenharia", "astronomia", "ecologia e clima", "administração e gestão", "oratória e comunicação", "ciência da aprendizagem"];
  const picks = [...AREAS_SABER].sort(() => Math.random() - 0.5).slice(0, 3);
  const out = await aiJSON<{ suggestions: Suggestion[] }>(null,
    `Você é o curador do NOEMA, uma plataforma de aprendizagem ativa em português do Brasil.
Proponha exatamente 3 temas de estudo para a próxima sessão de 15–30 minutos, cada um de um tipo diferente:
- "reforco": revisita um ponto fraco (conceito frágil) por outro ângulo;
- "aprofundar" ou "conectar": avança a partir do que a pessoa já estudou, ou liga dois temas dela;
- "novo": um tema fora do histórico que amplia o repertório e tem boa literatura científica.
VARIEDADE OBRIGATÓRIA: as 3 sugestões são de áreas do saber DIFERENTES entre si. Para "aprofundar/conectar" e "novo", use estas áreas sorteadas agora: ${picks.join(", ")} (o "reforco" fica na área do ponto fraco). Vale tudo: filosofia, ciências, matemática, português, história, artes, economia…
Sem histórico: 3 temas "novo", um de cada área sorteada.
Temas específicos e pesquisáveis (2–6 palavras, como um verbete de enciclopédia), nunca vagos. Sem temas religiosos, místicos ou esotéricos.
"why": 1 frase dizendo por que este tema agora, citando o histórico quando houver. "goal": objetivo verificável curto. Nível coerente com as notas anteriores.`,
    `Histórico (mais recente primeiro):\n${hist.map((h) => `- ${h.topic} (${h.level}${h.score != null ? `, nota ${h.score}` : ""})`).join("\n") || "(nenhum)"}\n\nConceitos frágeis:\n${weak.join("\n") || "(nenhum)"}`,
    { type: "object", required: ["suggestions"], properties: { suggestions: { type: "array", items: { type: "object", required: ["topic", "why", "level", "goal", "kind"], properties: {
      topic: { type: "string" }, why: { type: "string" }, goal: { type: "string" }, level: { type: "string", enum: ["iniciante", "intermediario", "avancado"] }, kind: { type: "string", enum: ["reforco", "aprofundar", "conectar", "novo"] } } } } } });
  if ("error" in (out as object)) return { error: (out as { error: string }).error };
  const list = ((out as { suggestions: Suggestion[] }).suggestions ?? []).filter((x) => x?.topic?.trim().length >= 2).slice(0, 3)
    .map((x) => ({ topic: x.topic.trim().slice(0, 160), why: String(x.why ?? "").slice(0, 300), goal: String(x.goal ?? "").slice(0, 300), level: (["iniciante", "intermediario", "avancado"].includes(x.level) ? x.level : "intermediario") as Suggestion["level"], kind: x.kind }));
  return list.length ? { suggestions: list } : { error: "A IA não conseguiu sugerir agora. Tente de novo." };
}
