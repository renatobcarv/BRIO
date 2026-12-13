// O Sistema do BRIO: missões diárias geradas a partir do perfil de cada pessoa, conferidas com os registros reais,
// com correção quando falha, ranks conquistados por provas, missões ocultas e recalibração semanal.
// Tudo fica em settings.prefs.sistema. Lógica pura e testável (sem banco, sem IA).

export type Lvl = 1 | 2 | 3 | 4 | 5;
export type Weak = "manha" | "noite" | "fds" | "cansaco" | "celular" | "comeco";
export type Kind = "treino" | "biblia" | "estudo" | "agua" | "sono" | "leitura" | "refeicoes" | "pioneiro" | "financas" | "agenda" | "manual";
export type Attr = "forca" | "vigor" | "sabedoria" | "servico" | "disciplina" | "ordem";

export type Profile = {
  purpose: string; identity: string;
  wake: string; sleep: string; workStart: string | null; workEnd: string | null; free: number;
  levels: { corpo: Lvl; mente: Lvl; espirito: Lvl; financas: Lvl };
  weak: Weak[]; anchors: string[]; custom: string[]; tone: "duro" | "firme";
  createdAt: string;
};
export type Mission = {
  id: string; kind: Kind; title: string; detail: string; target: number; unit: string; attr: Attr; xp: number;
  deadline: string; source: "base" | "correcao" | "oculta" | "prova"; href?: string;
};
export type Note = { area: string; level: "cobranca" | "alerta" | "elogio"; text: string; href: string };
export type Day = { missions: Mission[]; manual: string[]; done: string[]; gen: "ia" | "regras"; briefing: string; vigia?: { at: string; notes: Note[]; gen: "ia" | "regras"; v?: number } };
export type Feedback = "leve" | "justa" | "pesada";
export type SistemaPrefs = { profile?: Profile; days?: Record<string, Day>; difficulty?: number; feedback?: Record<string, Feedback>; recal?: Record<string, number>; push?: boolean };
export type Facts = { treino: number; biblia: number; estudo: number; agua: number; sono: number; leitura: number; refeicoes: number; pioneiro: number; financas: number; agenda: number; agendaTotal: number };
export const NO_FACTS: Facts = { treino: 0, biblia: 0, estudo: 0, agua: 0, sono: 0, leitura: 0, refeicoes: 0, pioneiro: 0, financas: 0, agenda: 0, agendaTotal: 0 };

/** Catálogo de missões com conferência automática pelos registros do BRIO. */
export const CATALOG: Record<Exclude<Kind, "manual">, { label: string; icon: string; unit: string; attr: Attr; href: string; base: (p: Profile) => number; step: number; area: keyof Profile["levels"]; xp: number; title: (n: number) => string }> = {
  treino: { label: "Treinar", icon: "⚔️", unit: "treino", attr: "forca", href: "/treino", base: () => 1, step: 1, area: "corpo", xp: 40, title: () => "Treinar o corpo" },
  biblia: { label: "Ler a Bíblia", icon: "📖", unit: "cap.", attr: "sabedoria", href: "/espiritual?aba=biblia", base: (p) => (p.levels.espirito >= 4 ? 2 : 1), step: 1, area: "espirito", xp: 30, title: (n) => `Ler ${n} capítulo${n > 1 ? "s" : ""} da Bíblia` },
  estudo: { label: "Estudar", icon: "🧠", unit: "min", attr: "sabedoria", href: "/estudos", base: (p) => Math.min(90, Math.max(15, Math.round(p.free * 0.3))), step: 5, area: "mente", xp: 30, title: (n) => `Estudar ${n} minutos` },
  agua: { label: "Beber água", icon: "💧", unit: "ml", attr: "vigor", href: "/dieta", base: () => 2500, step: 250, area: "corpo", xp: 15, title: (n) => `Beber ${(n / 1000).toLocaleString("pt-BR")} L de água` },
  sono: { label: "Dormir bem", icon: "🌙", unit: "h", attr: "vigor", href: "/status?aba=corpo", base: () => 7, step: 0.5, area: "corpo", xp: 15, title: (n) => `Dormir ${n.toLocaleString("pt-BR")} h` },
  leitura: { label: "Ler um livro", icon: "📚", unit: "pág.", attr: "sabedoria", href: "/livros", base: (p) => (p.levels.mente >= 4 ? 25 : 12), step: 2, area: "mente", xp: 25, title: (n) => `Ler ${n} páginas` },
  refeicoes: { label: "Comer no plano", icon: "🍽️", unit: "refeições", attr: "vigor", href: "/dieta", base: () => 3, step: 1, area: "corpo", xp: 20, title: (n) => `${n} refeições no plano` },
  pioneiro: { label: "Ministério", icon: "🗣️", unit: "min", attr: "servico", href: "/pioneiro", base: () => 30, step: 15, area: "espirito", xp: 30, title: (n) => `${n} minutos de ministério` },
  financas: { label: "Ordem nas finanças", icon: "💰", unit: "registro", attr: "ordem", href: "/financas", base: () => 1, step: 1, area: "financas", xp: 20, title: () => "Registrar as finanças do dia" },
  agenda: { label: "Cumprir a agenda", icon: "📅", unit: "compromissos", attr: "disciplina", href: "/agenda", base: () => 1, step: 1, area: "mente", xp: 25, title: (n) => `Cumprir ${n} compromisso${n > 1 ? "s" : ""} da agenda` },
};
export const KINDS = Object.keys(CATALOG) as Exclude<Kind, "manual">[];

/** Ranks do Sistema. Cada promoção exige uma prova: dias completos seguidos e um total acumulado. */
export const S_RANKS = [
  { id: "E", name: "Rank E", color: "#9ea3aa", streak: 0, total: 0, motto: "Todo caminho começa com uma decisão." },
  { id: "D", name: "Rank D", color: "#30d158", streak: 5, total: 7, motto: "Constância vence intensidade." },
  { id: "C", name: "Rank C", color: "#409cff", streak: 10, total: 25, motto: "Agora é hábito, não esforço." },
  { id: "B", name: "Rank B", color: "#bf5af2", streak: 14, total: 50, motto: "Você cumpre mesmo sem vontade." },
  { id: "A", name: "Rank A", color: "#ff9f0a", streak: 21, total: 100, motto: "Fiel no pouco, confiado no muito." },
  { id: "S", name: "Rank S", color: "#ffd60a", streak: 30, total: 180, motto: "Caráter forjado no tempo." },
] as const;

const day = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const roundTo = (x: number, step: number) => Math.max(step, Math.round(x / step) * step);
const hm = (s: string | null | undefined, fb: string) => (s && /^\d{2}:\d{2}$/.test(s) ? s : fb);
const addMin = (t: string, m: number) => { const x = Math.min(23 * 60 + 59, Math.max(0, +t.slice(0, 2) * 60 + +t.slice(3, 5) + m)); return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
export const clampDiff = (x: number) => Math.round(Math.min(1.6, Math.max(0.6, x)) * 100) / 100;

/** Sugestão de missões inegociáveis a partir do ponto de partida: o que está mais fraco, até 4. */
export function suggestAnchors(levels: Profile["levels"], modules: Partial<Record<string, boolean>> = {}): string[] {
  const on = (m: string) => modules[m] ?? true;
  const pool: [string, number][] = [
    ["treino", on("treino") ? levels.corpo : 9], ["biblia", on("espiritual") ? levels.espirito : 9], ["estudo", on("estudos") ? levels.mente : 9],
    ["financas", on("financas") ? levels.financas + 0.5 : 9], ["refeicoes", on("dieta") ? levels.corpo + 1 : 9], ["leitura", on("livros") ? levels.mente + 1 : 9],
  ];
  return pool.filter(([, v]) => v < 9).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([k]) => k);
}

/** Prazo de cada missão: antes do horário em que a pessoa costuma falhar e 1 h antes de dormir. */
export function deadlineOf(kind: Kind, p: Profile, dateIso: string) {
  const sleep = hm(p.sleep, "23:00"), close = addMin(sleep, -60), weekend = [0, 6].includes(dow(dateIso));
  if (kind === "sono") return "23:59";
  if (kind === "treino" && p.weak.includes("noite")) return p.workStart ? addMin(hm(p.workEnd, "18:00"), 120) : "12:00";
  if ((kind === "biblia" || kind === "estudo") && p.weak.includes("noite")) return addMin(hm(p.wake, "06:00"), weekend ? 240 : 120);
  if (kind === "financas") return close;
  return close;
}

/** Meta ajustada pela dificuldade e pelo nível da área; fim de semana alivia se é o ponto fraco da pessoa. */
export function targetOf(kind: Exclude<Kind, "manual">, p: Profile, diff: number, dateIso: string, facts?: Facts) {
  const c = CATALOG[kind];
  if (kind === "agenda") return Math.max(1, facts?.agendaTotal ?? 1);
  if (c.step === 1 && c.base(p) === 1) return 1;
  const lvl = p.levels[c.area], lvlF = 0.8 + (lvl - 1) * 0.1, wk = [0, 6].includes(dow(dateIso)) && p.weak.includes("fds") ? 0.75 : 1;
  return roundTo(c.base(p) * diff * lvlF * wk, c.step);
}

const pick = <T,>(xs: T[], seed: string) => { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return xs[h % xs.length]; };
const WHY: Record<string, string[]> = {
  treino: ["O corpo que você quer é construído hoje, não na segunda-feira.", "Disciplina é fazer mesmo sem vontade."],
  biblia: ["Alimento para o espírito vem antes do pão do dia.", "Poucos minutos, todo dia, mudam o coração."],
  estudo: ["Conhecimento composto rende como juros.", "Quem estuda hoje lidera amanhã."],
  agua: ["Energia começa no básico.", "Corpo hidratado, mente clara."],
  sono: ["Recuperação também é treino.", "Dormir bem é decisão tomada às 22h."],
  leitura: ["Um livro por mês muda uma vida em uma década.", "Ler é conversar com os melhores."],
  refeicoes: ["O plano só funciona se for seguido.", "Comer certo é ordem, não dieta."],
  pioneiro: ["Servir dá sentido ao resto.", "Tempo dado a Jeová nunca é perdido."],
  financas: ["Ordem no pouco prepara para o muito.", "O que não é registrado não é governado."],
  agenda: ["Palavra dada é palavra cumprida.", "Sua agenda é sua promessa a si mesmo."],
  manual: ["Você escolheu isso. Cumpra.", "Compromisso é inegociável."],
};

/** Missões base por regras (usado sempre que a IA não responde). */
export function ruleMissions(p: Profile, diff: number, dateIso: string, facts: Facts = NO_FACTS): Mission[] {
  const out: Mission[] = [];
  for (const k of p.anchors) {
    if (!(k in CATALOG)) continue;
    const kind = k as Exclude<Kind, "manual">, c = CATALOG[kind];
    if (kind === "agenda" && facts.agendaTotal === 0) continue;
    const t = targetOf(kind, p, diff, dateIso, facts);
    out.push({ id: kind, kind, title: c.title(t), detail: pick(WHY[kind], dateIso + kind), target: t, unit: c.unit, attr: c.attr, xp: Math.round(c.xp * diff), deadline: deadlineOf(kind, p, dateIso), source: "base", href: c.href });
  }
  p.custom.slice(0, 3).forEach((txt, i) => out.push({ id: `m${i}`, kind: "manual", title: txt.slice(0, 80), detail: pick(WHY.manual, dateIso + i), target: 1, unit: "", attr: "disciplina", xp: Math.round(25 * diff), deadline: addMin(hm(p.sleep, "23:00"), -60), source: "base" }));
  return out.slice(0, 5);
}

/** Valor real da missão a partir dos registros do dia. */
export function valueOf(m: Mission, f: Facts, manual: string[]) {
  if (m.kind === "manual") return manual.includes(m.id) ? 1 : 0;
  return f[m.kind] ?? 0;
}
export const isDone = (m: Mission, f: Facts, manual: string[]) => valueOf(m, f, manual) >= m.target;

/** Dia completo: todas as missões obrigatórias (base, correção, prova) cumpridas. Ocultas são bônus. */
export function fullDay(d: Day | undefined) {
  if (!d || !d.missions.length) return false;
  return d.missions.filter((m) => m.source !== "oculta").every((m) => d.done.includes(m.id));
}

/** Correção: o que ficou para trás ontem volta hoje 50% mais pesado. Sem efeito cascata (só olha 1 dia). */
export function corrections(prev: Day | undefined, p: Profile, diff: number, dateIso: string, _facts?: Facts): Mission[] {
  if (!prev) return [];
  return prev.missions.filter((m) => m.source === "base" && !prev.done.includes(m.id) && m.kind !== "agenda" && m.kind !== "sono").slice(0, 2).map((m) => {
    const t = m.kind === "manual" ? 1 : (() => { const c = CATALOG[m.kind as Exclude<Kind, "manual">]; return c.step === 1 && c.base(p) === 1 ? m.target : roundTo(m.target * 1.5, c.step); })();
    const title = m.kind === "manual" ? `Correção: ${m.title}` : `Correção: ${CATALOG[m.kind as Exclude<Kind, "manual">].title(t)}`;
    return { ...m, id: `c-${m.id}`, title, target: t, detail: "Ontem ficou pendente. Hoje a dívida vem com juros.", xp: Math.round(m.xp * 1.5), deadline: deadlineOf(m.kind, p, dateIso), source: "correcao" as const };
  });
}

/** Missões ocultas: o Sistema percebe padrões nos últimos dias e lança um desafio extra (no máximo 1 por dia). */
export function hiddenMission(hist: { date: string; f: Facts }[], p: Profile, dateIso: string): Mission | null {
  const last = (n: number) => hist.filter((h) => h.date < dateIso && h.date >= day(dateIso, -n));
  const l3 = last(3), l7 = last(7), l2 = last(2);
  const cands: Mission[] = [];
  const mk = (id: string, kind: Kind, title: string, detail: string, target: number, attr: Attr, xp: number): Mission =>
    ({ id: `o-${id}`, kind, title, detail, target, unit: kind === "manual" ? "" : CATALOG[kind as Exclude<Kind, "manual">].unit, attr, xp, deadline: addMin(hm(p.sleep, "23:00"), -60), source: "oculta", href: kind === "manual" ? undefined : CATALOG[kind as Exclude<Kind, "manual">].href });
  if (l3.length >= 3 && l3.every((h) => h.f.treino === 0)) cands.push(mk("retorno", "treino", "Missão de retorno: volte a treinar hoje", "Três dias parado. O corpo esquece rápido; não deixe virar uma semana.", 1, "forca", 60));
  if (l7.length >= 7 && l7.every((h) => h.f.biblia > 0)) cands.push(mk("biblia7", "biblia", "Missão de fidelidade: 3 capítulos hoje", "Sete dias seguidos na Palavra. Vá mais fundo hoje.", 3, "sabedoria", 70));
  if (l2.length >= 2 && l2.every((h) => h.f.sono > 0 && h.f.sono < 6)) cands.push(mk("sono", "sono", "Missão de recuperação: durma 7 h hoje", "Duas noites curtas. Disciplina também é saber descansar.", 7, "vigor", 50));
  if (l7.length >= 5 && l7.every((h) => h.f.financas === 0) && p.levels.financas <= 3) cands.push(mk("ordem", "financas", "Missão de ordem: registre seus gastos", "Uma semana sem olhar o dinheiro. O que não é medido escapa.", 1, "ordem", 50));
  if (l7.length >= 5 && l7.every((h) => h.f.estudo === 0) && p.anchors.includes("estudo") === false) cands.push(mk("mente", "estudo", "Missão oculta: 20 minutos de estudo", "A mente parada enferruja. Vinte minutos bastam para recomeçar.", 20, "sabedoria", 40));
  return cands.length ? pick(cands, dateIso) : null;
}

/** Sequência de dias completos terminando ontem (ou hoje, se hoje já fechou). */
export function streakOf(days: Record<string, Day>, today: string) {
  let n = 0;
  for (let d = fullDay(days[today]) ? today : day(today, -1); fullDay(days[d]); d = day(d, -1)) n++;
  return n;
}
export function bestStreak(days: Record<string, Day>) {
  let best = 0, run = 0, prev = "";
  for (const d of Object.keys(days).sort()) { if (!fullDay(days[d])) { run = 0; prev = d; continue; } run = prev && day(prev, 1) === d && run > 0 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}

/** Rank atual: maior rank cuja prova (melhor sequência e total de dias completos) já foi cumprida. */
export function rankOf(days: Record<string, Day>, today: string) {
  const total = Object.keys(days).filter((d) => fullDay(days[d])).length, best = bestStreak(days), streak = streakOf(days, today);
  let i = 0;
  while (i + 1 < S_RANKS.length && best >= S_RANKS[i + 1].streak && total >= S_RANKS[i + 1].total) i++;
  const next = S_RANKS[i + 1] ?? null;
  return { idx: i, rank: S_RANKS[i], next, total, best, streak,
    trial: next ? { streak: Math.min(streak, next.streak), needStreak: next.streak, total: Math.min(total, next.total), needTotal: next.total, pct: (Math.min(1, streak / next.streak) + Math.min(1, total / next.total)) / 2 } : null };
}

/** Taxa de cumprimento dos últimos n dias com missões (antes de hoje). */
export function completionRate(days: Record<string, Day>, today: string, n = 7) {
  let req = 0, ok = 0;
  for (let i = 1; i <= n; i++) { const d = days[day(today, -i)]; if (!d) continue; const ms = d.missions.filter((m) => m.source !== "oculta"); req += ms.length; ok += ms.filter((m) => d.done.includes(m.id)).length; }
  return req ? ok / req : null;
}

/** Chave da semana (segunda-feira). */
export const weekKey = (d: string) => day(d, -((dow(d) + 6) % 7));

/** Recalibração semanal: cumpriu quase tudo, sobe; menos da metade, desce antes que a pessoa desista. A opinião dela pesa junto. */
export function recalibrate(diff: number, rate: number | null, fb?: Feedback) {
  let d = diff;
  if (rate != null) d += rate >= 0.9 ? 0.1 : rate < 0.5 ? -0.15 : 0;
  if (fb === "leve") d += 0.1; else if (fb === "pesada") d -= 0.15;
  return clampDiff(d);
}

/** Mantém só os últimos 120 dias. */
export function trimDays(days: Record<string, Day>) {
  return Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).slice(-120));
}

/** XP do Sistema: cada missão cumprida dá o XP dela; dia completo dá +30 de Disciplina. */
export function sistemaXp(s: SistemaPrefs) {
  const out: { date: string; attr: Attr; xp: number; label: string }[] = [];
  for (const [date, d] of Object.entries(s.days ?? {})) {
    for (const m of d.missions) if (d.done.includes(m.id)) out.push({ date, attr: m.attr, xp: Math.min(150, Math.max(0, Math.round(m.xp))), label: `Sistema: ${m.title}` });
    if (fullDay(d)) out.push({ date, attr: "disciplina", xp: 30, label: "Sistema: dia completo" });
  }
  return out;
}

/** Atributos iniciais da avaliação (1–5 → 10–50), só para a revelação do Despertar. */
export const awakenStats = (p: Pick<Profile, "levels">) => ({ Corpo: p.levels.corpo * 10, Mente: p.levels.mente * 10, Espírito: p.levels.espirito * 10, Finanças: p.levels.financas * 10 });

/** Áreas que o Sistema vigia sozinho. */
export const WATCH: { key: keyof Facts; area: string; href: string; what: string }[] = [
  { key: "treino", area: "Corpo", href: "/treino", what: "treinar" },
  { key: "estudo", area: "Mente", href: "/estudos", what: "estudar" },
  { key: "leitura", area: "Mente", href: "/livros", what: "ler um livro" },
  { key: "biblia", area: "Espírito", href: "/espiritual?aba=biblia", what: "ler a Bíblia" },
  { key: "sono", area: "Corpo", href: "/status?aba=corpo", what: "registrar o sono" },
  { key: "agua", area: "Corpo", href: "/dieta", what: "beber água" },
  { key: "financas", area: "Finanças", href: "/financas?aba=lancamentos", what: "lançar gastos" },
];

/** Há quantos dias cada área está parada (0 = feito hoje). Olha até 14 dias para trás; null = nada em 14 dias. */
export function gaps(facts: Map<string, Facts>, today: string, watch = WATCH) {
  return watch.map((w) => {
    let n: number | null = null;
    for (let i = 0; i <= 14; i++) { const f = facts.get(day(today, -i)); if (f && f[w.key] > 0) { n = i; break; } }
    return { ...w, idle: n };
  });
}

/** Cobrança por regras (sem IA): o que está parado há 2+ dias, do mais esquecido para o menos. */
export function ruleNotes(g: ReturnType<typeof gaps>, tone: Profile["tone"], doneToday: number, total: number): Note[] {
  const out: Note[] = g.filter((x) => x.idle == null || x.idle >= 2).sort((a, b) => (b.idle ?? 99) - (a.idle ?? 99)).slice(0, 3).map((x) => ({
    area: x.area, level: (x.idle == null || x.idle >= 4) ? "cobranca" : "alerta", href: x.href,
    text: x.idle == null ? `Nada de ${x.what} nas últimas duas semanas. ${tone === "duro" ? "Isso não é falta de tempo, é falta de decisão." : "Comece pequeno hoje."}`
      : `${x.idle} dias sem ${x.what}. ${tone === "duro" ? "Hoje isso acaba." : "Volte hoje, mesmo que pouco."}` }));
  if (total && doneToday === total) out.unshift({ area: "Sistema", level: "elogio", href: "/sistema", text: "Todas as missões de hoje cumpridas. Fiel no pouco." });
  return out;
}
