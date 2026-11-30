// Desafios: catálogo de 80 protocolos, níveis de duração que se desbloqueiam e medalhas.
// Estado em settings.prefs.challenges. Lógica pura e testável.

export type CItem = { key: string; label: string; target: number; unit: string; step: number; check?: boolean; fixed?: boolean };
export type Category = "calistenia" | "militar" | "condicionamento" | "forca" | "hibrido" | "estudos" | "alimentacao" | "leitura" | "vida";
export type ChallengeDef = { id: string; n: number; name: string; cat: Category; desc: string; items: CItem[]; intense?: boolean; goal?: string };

export const CATS: Record<Category, { label: string; color: string; group: "Físico" | "Estudos" | "Alimentação" | "Leitura" | "Vida" }> = {
  calistenia: { label: "Calistenia", color: "#ffb21e", group: "Físico" },
  militar: { label: "Preparação militar", color: "#c9a227", group: "Físico" },
  condicionamento: { label: "Condicionamento", color: "#30d158", group: "Físico" },
  forca: { label: "Força e estética", color: "#ff9f0a", group: "Físico" },
  hibrido: { label: "Treino híbrido", color: "#ff6b35", group: "Físico" },
  estudos: { label: "Estudos", color: "#409cff", group: "Estudos" },
  alimentacao: { label: "Alimentação", color: "#34c759", group: "Alimentação" },
  leitura: { label: "Leitura", color: "#ffcc66", group: "Leitura" },
  vida: { label: "Meus desafios", color: "#bf8cff", group: "Vida" },
};

const r = (key: string, label: string, target: number, step = 10): CItem => ({ key, label, target, unit: "reps", step });
const km = (key: string, label: string, target: number): CItem => ({ key, label, target, unit: "km", step: 0.5 });
const min = (key: string, label: string, target: number, step = 5): CItem => ({ key, label, target, unit: "min", step });
const pg = (key: string, label: string, target: number): CItem => ({ key, label, target, unit: "págs", step: 5 });
const ok = (key: string, label: string): CItem => ({ key, label, target: 1, unit: "", step: 1, check: true });
const D = (n: number, name: string, cat: Category, desc: string, items: CItem[], intense = false): ChallengeDef =>
  ({ id: `c${String(n).padStart(2, "0")}`, n, name, cat, desc, items, intense });

export const CATALOG: ChallengeDef[] = [
  D(1, "One Punch Man", "calistenia", "100 flexões, 100 abdominais, 100 agachamentos e 10 km de corrida.", [r("flex", "Flexões", 100), r("abd", "Abdominais", 100), r("agach", "Agachamentos", 100), km("run", "Corrida", 10)], true),
  D(2, "Spartan", "calistenia", "100 flexões, 50 barras, 150 agachamentos e 3 km de corrida.", [r("flex", "Flexões", 100), r("barra", "Barras", 50, 5), r("agach", "Agachamentos", 150), km("run", "Corrida", 3)], true),
  D(3, "Centurion", "calistenia", "100 flexões, 100 barras e 100 agachamentos.", [r("flex", "Flexões", 100), r("barra", "Barras", 100, 5), r("agach", "Agachamentos", 100)], true),
  D(4, "Upper Body", "calistenia", "100 flexões, 50 barras e 50 paralelas.", [r("flex", "Flexões", 100), r("barra", "Barras", 50, 5), r("paral", "Paralelas", 50, 5)]),
  D(5, "Core de Aço", "calistenia", "100 abdominais, 50 elevações de pernas e 5 minutos de prancha.", [r("abd", "Abdominais", 100), r("eleva", "Elevações de pernas", 50), min("prancha", "Prancha", 5, 1)]),
  D(6, "Calistenia 500", "calistenia", "500 repetições distribuídas entre cinco exercícios.", [r("total", "Repetições (5 exercícios)", 500, 25)]),
  D(7, "Murph", "militar", "1,6 km, 100 barras, 200 flexões, 300 agachamentos e mais 1,6 km.", [km("run1", "Corrida inicial", 1.6), r("barra", "Barras", 100, 5), r("flex", "Flexões", 200), r("agach", "Agachamentos", 300), km("run2", "Corrida final", 1.6)], true),
  D(8, "Navy", "militar", "100 flexões, 50 barras, 100 abdominais e 5 km de corrida.", [r("flex", "Flexões", 100), r("barra", "Barras", 50, 5), r("abd", "Abdominais", 100), km("run", "Corrida", 5)], true),
  D(9, "Legionário", "militar", "5 km de caminhada com mochila, 50 flexões e 100 agachamentos.", [km("ruck", "Caminhada com mochila", 5), r("flex", "Flexões", 50), r("agach", "Agachamentos", 100)]),
  D(10, "Operação 300", "militar", "50 barras, 100 flexões, 100 agachamentos e 50 burpees.", [r("barra", "Barras", 50, 5), r("flex", "Flexões", 100), r("agach", "Agachamentos", 100), r("burpee", "Burpees", 50, 5)], true),
  D(11, "Resistência Tática", "militar", "3 km de corrida, 50 burpees e 10 minutos de caminhada com carga.", [km("run", "Corrida", 3), r("burpee", "Burpees", 50, 5), min("carga", "Caminhada com carga", 10)]),
  D(12, "Titã", "militar", "100 agachamentos, 100 flexões, 30 barras e 500 m de caminhada com carga.", [r("agach", "Agachamentos", 100), r("flex", "Flexões", 100), r("barra", "Barras", 30, 5), km("carga", "Caminhada com carga", 0.5)]),
  D(13, "Burpee 100", "condicionamento", "Realizar 100 burpees.", [r("burpee", "Burpees", 100)]),
  D(14, "Projeto 450", "condicionamento", "Acumular 450 km de corrida em 90 dias (5 km por dia).", [km("run", "Corrida", 5)], true),
  D(15, "Motor Infinito", "condicionamento", "30 minutos de bicicleta e 20 minutos de calistenia.", [min("bike", "Bicicleta", 30), min("cali", "Calistenia", 20)]),
  D(16, "Corda 1000", "condicionamento", "Realizar 1.000 saltos de corda.", [r("corda", "Saltos de corda", 1000, 50)]),
  D(17, "Endurance 60", "condicionamento", "60 minutos de atividade cardiovascular.", [min("cardio", "Cardio", 60)]),
  D(18, "Projeto 10K", "condicionamento", "Caminhar 10 mil passos por dia.", [{ key: "passos", label: "Passos", target: 10000, unit: "passos", step: 500 }]),
  D(19, "Powerbuilding", "forca", "Treino de força, hipertrofia e 20 minutos de cardio.", [ok("forca", "Treino de força e hipertrofia"), min("cardio", "Cardio", 20)]),
  D(20, "Costas de Aço", "forca", "30 barras, 50 remadas e 30 face pulls.", [r("barra", "Barras", 30, 5), r("remada", "Remadas", 50), r("face", "Face pulls", 30, 5)]),
  D(21, "Pernas de Titã", "forca", "100 agachamentos, 50 afundos e 100 elevações de panturrilha.", [r("agach", "Agachamentos", 100), r("afundo", "Afundos", 50), r("pant", "Panturrilha", 100)]),
  D(22, "Atlas", "forca", "10 minutos de caminhada com carga e treino de força.", [min("carga", "Caminhada com carga", 10), ok("forca", "Treino de força")]),
  D(23, "Pegada de Ferro", "forca", "5 minutos acumulados pendurado na barra e treino de antebraço.", [min("hang", "Pendurado na barra", 5, 1), ok("ante", "Treino de antebraço")]),
  D(24, "Abdômen Blindado", "forca", "50 elevações de pernas, 50 abdominais e 3 minutos de prancha.", [r("eleva", "Elevações de pernas", 50), r("abd", "Abdominais", 50), min("prancha", "Prancha", 3, 1)]),
  D(25, "Hybrid Athlete", "hibrido", "45 minutos de musculação e 30 minutos de cardio.", [min("musc", "Musculação", 45), min("cardio", "Cardio", 30)]),
  D(26, "Projeto Guerreiro", "hibrido", "100 flexões, 30 barras, 100 agachamentos e 5 km de cardio.", [r("flex", "Flexões", 100), r("barra", "Barras", 30, 5), r("agach", "Agachamentos", 100), km("cardio", "Cardio", 5)], true),
  D(27, "Projeto Hércules", "hibrido", "Três levantamentos compostos, calistenia e caminhada com carga.", [ok("comp", "3 levantamentos compostos"), ok("cali", "Calistenia"), ok("carga", "Caminhada com carga")]),
  D(28, "Projeto Predador", "hibrido", "20 minutos de cardio intervalado e 200 repetições de calistenia.", [min("hiit", "Cardio intervalado", 20), r("cali", "Repetições de calistenia", 200, 20)]),
  D(29, "Projeto 1000", "hibrido", "1.000 repetições de calistenia por semana (cerca de 145 por dia).", [r("cali", "Repetições de calistenia", 145, 15)]),
  D(30, "Projeto Apex", "hibrido", "Powerlifting, calistenia, cardio e mobilidade.", [ok("power", "Powerlifting"), ok("cali", "Calistenia"), ok("cardio", "Cardio"), ok("mob", "Mobilidade")]),
  D(31, "Deep Work", "estudos", "2 horas de estudo sem distrações.", [min("estudo", "Estudo focado", 120, 15)]),
  D(32, "Projeto 900", "estudos", "Ler 10 páginas de um livro por dia.", [pg("pag", "Páginas", 10)]),
  D(33, "Código Diário", "estudos", "Programar durante 1 hora por dia.", [min("code", "Programação", 60, 15)]),
  D(34, "Poliglota", "estudos", "Estudar inglês durante 45 minutos.", [min("ingles", "Inglês", 45, 15)]),
  D(35, "Mente de Aço", "estudos", "Estudar 3 horas sem redes sociais.", [min("estudo", "Estudo sem redes sociais", 180, 15)]),
  D(36, "Matemática Brutal", "estudos", "Resolver 10 problemas matemáticos.", [{ key: "prob", label: "Problemas resolvidos", target: 10, unit: "", step: 1 }]),
  D(37, "Projeto Filósofo", "estudos", "Ler 10 páginas de filosofia e escrever uma reflexão.", [pg("pag", "Páginas de filosofia", 10), ok("refl", "Reflexão escrita")]),
  D(38, "Método Feynman", "estudos", "Aprender e explicar um conceito com suas próprias palavras.", [ok("feyn", "Conceito explicado com minhas palavras")]),
  D(39, "Memória Absoluta", "estudos", "Revisar 30 flashcards.", [{ key: "cards", label: "Flashcards", target: 30, unit: "", step: 5 }]),
  D(40, "Projeto Autor", "estudos", "Escrever 500 palavras sobre um assunto estudado.", [{ key: "pal", label: "Palavras", target: 500, unit: "", step: 50 }]),
  D(41, "Engenheiro Mental", "estudos", "Resolver três problemas de lógica ou programação.", [{ key: "prob", label: "Problemas", target: 3, unit: "", step: 1 }]),
  D(42, "Conhecimento Aplicado", "estudos", "Aprender um conceito e aplicá-lo em um projeto real.", [ok("aplic", "Conceito aplicado num projeto")]),
  D(43, "Projeto Executivo", "estudos", "30 minutos sobre negócios, vendas e finanças.", [min("neg", "Negócios e finanças", 30)]),
  D(44, "Sabedoria Diária", "estudos", "Ler a Bíblia por 20 minutos e meditar por 10 minutos.", [min("biblia", "Leitura da Bíblia", 20), min("medit", "Meditação", 10)]),
  D(45, "Universidade Pessoal", "estudos", "2 h de programação, 30 min de inglês e 30 min de leitura.", [min("code", "Programação", 120, 15), min("ingles", "Inglês", 30), min("leit", "Leitura", 30)], true),
  D(46, "Zero Açúcar Adicionado", "alimentacao", "Evitar doces e alimentos com açúcar adicionado.", [ok("acucar", "Dia sem açúcar adicionado")]),
  D(47, "Comida de Verdade", "alimentacao", "Priorizar alimentos in natura ou minimamente processados.", [ok("real", "Base do dia em comida de verdade")]),
  D(48, "Proteína 180", "alimentacao", "180 g de proteína por dia, conforme suas necessidades.", [{ key: "prot", label: "Proteína", target: 180, unit: "g", step: 10 }]),
  D(49, "Hidratação Total", "alimentacao", "Cerca de 3 litros de água por dia.", [{ key: "agua", label: "Água", target: 3, unit: "L", step: 0.25 }]),
  D(50, "Cutting 90", "alimentacao", "Manter um déficit calórico moderado.", [ok("deficit", "Dentro do déficit")]),
  D(51, "Zero Fast Food", "alimentacao", "Não consumir fast-food.", [ok("ff", "Dia sem fast-food")]),
  D(52, "Zero Refrigerante", "alimentacao", "Não consumir refrigerantes.", [ok("refri", "Dia sem refrigerante")]),
  D(53, "Controle Absoluto", "alimentacao", "Registrar todas as refeições e calorias.", [ok("reg", "Todas as refeições registradas")]),
  D(54, "Cozinha Própria", "alimentacao", "Preparar as próprias refeições.", [ok("cozinha", "Preparei minhas refeições")]),
  D(55, "Projeto Fibra", "alimentacao", "Cerca de 30 g de fibras por dia.", [{ key: "fibra", label: "Fibras", target: 30, unit: "g", step: 5 }]),
  D(56, "Nutrição Inteligente", "alimentacao", "15 minutos de estudo sobre nutrição baseada em evidências.", [min("nutri", "Estudo de nutrição", 15)]),
  D(57, "Prato Limpo", "alimentacao", "Ultraprocessados não são a base da alimentação.", [ok("limpo", "Prato limpo hoje")]),
  D(58, "Micronutrientes", "alimentacao", "Três frutas e duas porções de vegetais.", [{ key: "fruta", label: "Frutas", target: 3, unit: "", step: 1 }, { key: "veg", label: "Vegetais", target: 2, unit: "", step: 1 }]),
  D(59, "Alimentação Consciente", "alimentacao", "Todas as refeições sem celular ou televisão.", [ok("consc", "Refeições sem telas")]),
  D(60, "Nutrição de Atleta", "alimentacao", "Cumprir as metas de calorias, proteínas, carboidratos e gorduras.", [ok("macros", "Macros batidos")]),
  D(61, "Projeto 1800", "leitura", "Ler 20 páginas por dia.", [pg("pag", "Páginas", 20)]),
  D(62, "Biblioteca 90", "leitura", "Terminar um livro a cada 10 dias (cerca de 30 páginas por dia).", [pg("pag", "Páginas", 30)]),
  D(63, "Leitura Profunda", "leitura", "Ler durante 60 minutos sem distrações.", [min("leit", "Leitura focada", 60, 15)]),
  D(64, "Projeto Estoico", "leitura", "Ler sobre estoicismo e refletir sobre uma aplicação prática.", [pg("pag", "Páginas de estoicismo", 10), ok("aplic", "Aplicação prática pensada")]),
  D(65, "Grandes Mentes", "leitura", "Ler três biografias de pessoas historicamente relevantes.", [pg("pag", "Páginas de biografia", 20)]),
  D(66, "Leitura Estratégica", "leitura", "15 páginas sobre estratégia, liderança e decisões.", [pg("pag", "Páginas", 15)]),
  D(67, "Projeto Clássicos", "leitura", "Terminar três grandes clássicos da literatura.", [pg("pag", "Páginas de clássico", 20)]),
  D(68, "Leitor Noturno", "leitura", "Trocar o celular por 30 minutos de leitura antes de dormir.", [min("leit", "Leitura antes de dormir", 30)]),
  D(69, "Leitor Matinal", "leitura", "Ler 20 minutos antes de abrir qualquer rede social.", [min("leit", "Leitura da manhã", 20)]),
  D(70, "Projeto Oratória", "leitura", "Ler em voz alta durante 15 minutos.", [min("voz", "Leitura em voz alta", 15)]),
  D(71, "Vocabulário de Elite", "leitura", "Aprender e usar cinco palavras novas por dia.", [{ key: "pal", label: "Palavras novas", target: 5, unit: "", step: 1 }]),
  D(72, "Leitura Ativa", "leitura", "Registrar cinco ensinamentos de cada capítulo lido.", [{ key: "ens", label: "Ensinamentos registrados", target: 5, unit: "", step: 1 }]),
  D(73, "Projeto Multidisciplinar", "leitura", "Psicologia, filosofia, história, economia, ciência e tecnologia.", [pg("pag", "Páginas", 20)]),
  D(74, "Biblioteca Executiva", "leitura", "Seis livros sobre negócios, liderança, vendas e gestão.", [pg("pag", "Páginas", 20)]),
  D(75, "Leitura Bíblica", "leitura", "Ler três capítulos da Bíblia por dia.", [{ key: "cap", label: "Capítulos", target: 3, unit: "", step: 1 }]),
  D(76, "Projeto Provérbios", "leitura", "Um capítulo de Provérbios por dia, reiniciando após o 31.", [ok("prov", "Capítulo de Provérbios do dia")]),
  D(77, "Leitura em Inglês", "leitura", "Ler cinco páginas de um livro em inglês.", [pg("pag", "Páginas em inglês", 5)]),
  D(78, "Projeto Pensador", "leitura", "Escrever uma reflexão de 200 palavras sobre a leitura do dia.", [{ key: "pal", label: "Palavras", target: 200, unit: "", step: 50 }]),
  D(79, "Ensinamento Vivo", "leitura", "Colocar em prática um ensinamento de cada livro finalizado.", [ok("pratica", "Ensinamento praticado hoje")]),
  D(80, "Projeto Erudito", "leitura", "Ler 50 páginas por dia.", [pg("pag", "Páginas", 50)], true),
];

/** Níveis de duração: começa no de 7 dias; cada conclusão libera o próximo. */
export const TIERS = [
  { days: 7, name: "Bronze", color: "#cd7f32", intensity: 0.3, xp: 150 },
  { days: 14, name: "Prata", color: "#c0c7cf", intensity: 0.5, xp: 350 },
  { days: 30, name: "Ouro", color: "#ffd60a", intensity: 0.7, xp: 800 },
  { days: 60, name: "Platina", color: "#9fe8ff", intensity: 0.85, xp: 1800 },
  { days: 90, name: "Lendário", color: "#ff9f0a", intensity: 1, xp: 3000 },
] as const;
export type TierDays = (typeof TIERS)[number]["days"];
export const tierOf = (days: number) => TIERS.find((t) => t.days === days) ?? TIERS[0];
export const DAY_XP = 15, MAX_ACTIVE = 3;
/** Escudos: dias que podem falhar sem perder o desafio (como o "congelar sequência"). */
export const shieldsFor = (days: number) => (days >= 90 ? 4 : days >= 60 ? 3 : days >= 30 ? 2 : days >= 14 ? 1 : 0);

/** rest: 1 folga a cada N dias (cota); restDays: folgas marcadas por você; restDow: dias fixos da semana (0 = domingo). */
export type Active = { id: string; days: TierDays; start: string; log: Record<string, Record<string, number>>; rest?: number; restDays?: string[]; restDow?: number[] };
export type Finished = Active & { end: string; ok: boolean };
export type ChallengesPrefs = { active?: Active[]; history?: Finished[]; custom?: ChallengeDef[]; remind?: string | null };

const add = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const roundTo = (x: number, step: number) => Math.max(step, Math.round(x / step) * step);
/** Busca no catálogo e nos desafios criados pela pessoa. */
export const def = (id: string, custom: ChallengeDef[] = []) => CATALOG.find((c) => c.id === id) ?? custom.find((c) => c.id === id);

/** Meta do item no nível escolhido: o de 7 dias começa leve e o de 90 é o protocolo completo. */
export function scaled(it: CItem, days: number): CItem {
  if (it.check || it.fixed) return it;
  const t = roundTo(it.target * tierOf(days).intensity, it.step);
  return { ...it, target: +t.toFixed(2) };
}

/** Maior nível liberado: o de 7 dias sempre; cada nível concluído libera o próximo. */
export function unlocked(h: ChallengesPrefs): TierDays {
  const done = new Set((h.history ?? []).filter((x) => x.ok).map((x) => x.days));
  let max: TierDays = 7;
  for (let i = 0; i < TIERS.length - 1; i++) if (done.has(TIERS[i].days)) max = TIERS[i + 1].days; else break;
  return max;
}

const dayDone = (a: Active, date: string, custom: ChallengeDef[] = []) => { if (isRest(a, date)) return true; const c = def(a.id, custom); if (!c) return false; const l = a.log[date] ?? {}; return c.items.every((it) => (l[it.key] ?? 0) >= scaled(it, a.days).target); };

/** Situação de um desafio ativo hoje. */
export function status(a: Active, today: string, custom: ChallengeDef[] = []) {
  const end = add(a.start, a.days - 1), last = today > end ? end : today;
  let done = 0, missed = 0;
  for (let d = a.start; d <= last; d = add(d, 1)) { if (dayDone(a, d, custom)) done++; else if (d < today) missed++; }
  const shields = shieldsFor(a.days), day = Math.min(a.days, Math.round((Date.parse(today) - Date.parse(a.start)) / 864e5) + 1);
  const failed = missed > shields, finished = !failed && done + Math.min(missed, shields) >= a.days;
  return { day, done, missed, shields, shieldsLeft: Math.max(0, shields - missed), failed, finished, todayDone: dayDone(a, today, custom), rest: isRest(a, today), end, pct: done / a.days };
}

/** XP: cada dia cumprido de um desafio + bônus do nível ao concluir. */
export function challengesXp(p: ChallengesPrefs) {
  const out: { date: string; xp: number; label: string }[] = [];
  const all = [...(p.active ?? []).map((a) => ({ ...a })), ...(p.history ?? [])] as (Active | Finished)[];
  for (const a of all) for (const [date] of Object.entries((a as Active).log ?? {})) if (!isRest(a as Active, date) && dayDone(a as Active, date, p.custom)) out.push({ date, xp: DAY_XP + surprise(a.id, date), label: `Desafio ${def(a.id, p.custom)?.name ?? ""}: dia cumprido` });
  for (const h of p.history ?? []) if (h.ok) out.push({ date: h.end, xp: tierOf(h.days).xp, label: `Medalha ${tierOf(h.days).name}: ${def(h.id, p.custom)?.name ?? ""}` });
  return out;
}

/** Recompensa-surpresa do dia (5–30 XP), estável por desafio e data: prazer de descobrir sem virar caça-níquel. */
export function surprise(id: string, date: string) {
  let h = 0; for (const ch of id + date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [5, 5, 10, 10, 10, 15, 20, 30][h % 8];
}

/** Corrige dados antigos ou incompletos: garante log/listas e descarta desafios sem definição (ex.: personalizado apagado). */
export function sanitize(p: ChallengesPrefs): ChallengesPrefs {
  const custom = (p.custom ?? []).filter((c) => c && c.id && Array.isArray(c.items) && c.items.length > 0 && CATS[c.cat]);
  const okDays = (d: unknown) => TIERS.some((t) => t.days === d);
  const fix = <T extends Active>(a: T): T => ({ ...a, log: a.log && typeof a.log === "object" ? a.log : {}, restDays: Array.isArray(a.restDays) ? a.restDays : [], restDow: Array.isArray(a.restDow) ? a.restDow : [] });
  const active = (p.active ?? []).filter((a) => a && def(a.id, custom) && okDays(a.days) && /^\d{4}-\d{2}-\d{2}$/.test(a.start ?? "")).map(fix);
  const history = (p.history ?? []).filter((h) => h && h.id && okDays(h.days)).map(fix);
  return { ...p, custom, active, history };
}

/** Fecha desafios encerrados: concluídos viram medalha; os que estouraram os escudos vão para o histórico como não concluídos. */
export function settle(p0: ChallengesPrefs, today: string): { p: ChallengesPrefs; changed: boolean; earned: Finished[]; failed: string[] } {
  const p = sanitize(p0 ?? {});
  const keep: Active[] = [], hist = [...(p.history ?? [])], earned: Finished[] = [], failed: string[] = [];
  for (const a of p.active ?? []) {
    const s = status(a, today, p.custom);
    if (s.finished || s.failed) { const f = { ...a, end: s.finished ? today : a.start, ok: s.finished }; hist.push(f); if (s.finished) earned.push(f); else failed.push(a.id); }
    else keep.push(a);
  }
  const changed = keep.length !== (p.active ?? []).length;
  return { p: { ...p, active: keep, history: hist.slice(-200) }, changed, earned, failed };
}

/** Medalhas: o melhor nível concluído de cada desafio. */
export function medals(p: ChallengesPrefs) {
  const best = new Map<string, Finished>();
  for (const h of p.history ?? []) if (h.ok && (!best.has(h.id) || best.get(h.id)!.days < h.days)) best.set(h.id, h);
  return [...best.values()];
}

/** Volume acumulado por item de um desafio (todas as tentativas): "você já fez 1.240 flexões". */
export function totals(id: string, p: ChallengesPrefs) {
  const c = def(id, p.custom); if (!c) return [];
  const runs = [...(p.active ?? []), ...(p.history ?? [])].filter((a) => a.id === id);
  return c.items.filter((it) => !it.check).map((it) => ({ ...it, total: runs.reduce((acc, a) => acc + Object.values(a.log ?? {}).reduce((x, day) => x + (day[it.key] ?? 0), 0), 0) }));
}
/** Dias cumpridos somando todas as tentativas de um desafio. */
export const daysDone = (id: string, p: ChallengesPrefs) => [...(p.active ?? []), ...(p.history ?? [])].filter((a) => a.id === id).reduce((n, a) => n + Object.keys(a.log ?? {}).filter((d) => dayDone(a, d, p.custom)).length, 0);

/** Kits prontos: combinações equilibradas para começar sem paralisia de escolha. */
export const KITS: { id: string; name: string; desc: string; ids: string[] }[] = [
  { id: "guerreiro", name: "Kit Guerreiro", desc: "Corpo, mente e prato: um físico, uma leitura, uma alimentação.", ids: ["c26", "c61", "c48"] },
  { id: "monge", name: "Kit Monge", desc: "Silêncio e profundidade: estudo focado, leitura e comida consciente.", ids: ["c31", "c63", "c59"] },
  { id: "atleta", name: "Kit Atleta", desc: "Performance: treino híbrido, proteína e hidratação.", ids: ["c25", "c48", "c49"] },
  { id: "recomeco", name: "Kit Recomeço", desc: "Leve para criar ritmo: 10 mil passos, 10 páginas, zero refrigerante.", ids: ["c18", "c32", "c52"] },
];

/** Próximo desafio natural: mesmo grupo, um passo além do último concluído; senão um de outra área para equilibrar. */
export function recommend(p: ChallengesPrefs): ChallengeDef | null {
  const done = (p.history ?? []).filter((h) => h.ok), activeIds = new Set((p.active ?? []).map((a) => a.id)), doneIds = new Set(done.map((h) => h.id));
  const free = (c: ChallengeDef) => !activeIds.has(c.id) && !doneIds.has(c.id);
  const last = done.at(-1), lastDef = last && def(last.id, p.custom);
  if (lastDef && lastDef.cat !== "vida") { const next = CATALOG.find((c) => c.cat === lastDef.cat && c.n > lastDef.n && free(c)) ?? CATALOG.find((c) => c.cat === lastDef.cat && free(c)); if (next) return next; }
  const groups = new Set([...(p.active ?? []), ...done].map((a) => def(a.id, p.custom)?.cat).filter(Boolean).map((c) => CATS[c as Category].group));
  return CATALOG.find((c) => !groups.has(CATS[c.cat].group) && free(c)) ?? CATALOG.find(free) ?? null;
}

/** Áreas da vida para o "Monte seu desafio" com sugestões de metas. */
export const LIFE_AREAS: { key: string; label: string; ideas: CItem[] }[] = [
  { key: "corpo", label: "Corpo", ideas: [r("flex", "Flexões", 100), r("agach", "Agachamentos", 100), r("abd", "Abdominais", 100), r("barra", "Barras", 30, 5), km("run", "Corrida", 5), min("prancha", "Prancha", 3, 1), min("mob", "Mobilidade", 10)] },
  { key: "mente", label: "Mente", ideas: [pg("pag", "Páginas lidas", 50), min("estudo", "Estudo focado", 60, 15), min("ingles", "Inglês", 30), ok("sem_redes", "Manhã sem redes sociais")] },
  { key: "espiritual", label: "Espiritual", ideas: [{ key: "cap", label: "Capítulos da Bíblia", target: 1, unit: "", step: 1 }, min("oracao", "Oração e meditação", 10), ok("gratidao", "Gratidão escrita")] },
  { key: "financas", label: "Finanças", ideas: [ok("gastos", "Gastos registrados"), ok("sem_compra", "Nenhuma compra por impulso"), { key: "guardar", label: "Guardar", target: 10, unit: "R$", step: 5 }] },
  { key: "relacoes", label: "Relações", ideas: [ok("ligar", "Falar com alguém que amo"), ok("presente", "Jantar sem celular"), ok("elogio", "Um elogio sincero")] },
  { key: "habitos", label: "Hábitos", ideas: [ok("acordar", "Acordar no horário"), { key: "agua", label: "Água", target: 3, unit: "L", step: 0.25 }, ok("dormir", "Dormir antes das 23h")] },
  { key: "trabalho", label: "Trabalho", ideas: [min("deep", "Trabalho profundo", 90, 15), ok("prioridade", "Prioridade nº 1 feita"), ok("inbox", "Caixa de entrada zerada")] },
];

/** Objetivo de cada desafio: o que você ganha ao cumprir. */
export const GOALS: Record<string, string> = {
  c01: "Resistência muscular no corpo todo e base aeróbica forte; disciplina diária de atleta.",
  c02: "Força de puxar e empurrar com pernas e fôlego: corpo funcional de guerreiro.",
  c03: "Volume alto de calistenia para ganhar força relativa e definição.",
  c04: "Peito, costas, ombros e braços mais fortes e largos só com o peso do corpo.",
  c05: "Abdômen forte e estável: postura melhor, lombar protegida e mais força em tudo.",
  c06: "Volume de treino diário para ganhar resistência e consistência com o corpo.",
  c07: "Teste completo de força e resistência no estilo militar; mente que não para.",
  c08: "Preparo físico geral: força, core e corrida no padrão de treino naval.",
  c09: "Resistência com carga: costas, pernas e fôlego para longas distâncias.",
  c10: "Condicionamento intenso: força, potência e fôlego no mesmo treino.",
  c11: "Prontidão física: correr, levantar e carregar sem quebrar.",
  c12: "Força bruta e resistência com carga: corpo capaz e difícil de cansar.",
  c13: "Condicionamento cardiovascular e queima de gordura em poucos minutos.",
  c14: "Base aeróbica de corredor: coração forte e perda de gordura consistente.",
  c15: "Fôlego e força juntos: cardio de baixo impacto mais calistenia.",
  c16: "Coordenação, agilidade, panturrilhas fortes e cardio eficiente.",
  c17: "Saúde do coração e resistência para treinar e viver com mais energia.",
  c18: "Movimento diário que melhora saúde, humor e gasto calórico sem esforço extremo.",
  c19: "Ganhar força e músculo ao mesmo tempo, sem perder o condicionamento.",
  c20: "Costas largas e fortes, postura melhor e ombros saudáveis.",
  c21: "Pernas fortes e estáveis: base de todo atleta e proteção para os joelhos.",
  c22: "Força de carregar e estabilidade do corpo todo, como no mundo real.",
  c23: "Pegada de aço para levantar mais e antebraços fortes.",
  c24: "Core blindado: abdômen visível com dieta e coluna protegida.",
  c25: "Atleta completo: força de musculação e fôlego de cardio.",
  c26: "Corpo de guerreiro: força, resistência e fôlego no mesmo protocolo.",
  c27: "Força total com os grandes levantamentos, calistenia e carga.",
  c28: "Explosão e resistência: cardio intervalado e volume de calistenia.",
  c29: "Constância de volume: mil repetições por semana constroem força real.",
  c30: "Atleta híbrido de elite: força, calistenia, cardio e mobilidade.",
  c31: "Foco profundo: aprender mais em menos tempo e produzir trabalho de qualidade.",
  c32: "Hábito de leitura que vira cerca de 900 páginas em 90 dias.",
  c33: "Evoluir na programação todos os dias até virar segunda natureza.",
  c34: "Fluência em inglês com prática diária consistente.",
  c35: "Atenção blindada: estudar longo sem distração, vantagem rara hoje.",
  c36: "Raciocínio lógico afiado e confiança com números.",
  c37: "Pensar com clareza e profundidade; filosofia aplicada à vida.",
  c38: "Aprender de verdade: se você explica com suas palavras, você entendeu.",
  c39: "Memória de longo prazo com revisão espaçada: não esquecer o que estudou.",
  c40: "Escrita clara e pensamento organizado; transforma estudo em conteúdo.",
  c41: "Resolução de problemas: a habilidade mais valiosa do mercado.",
  c42: "Transformar conhecimento em resultado concreto.",
  c43: "Inteligência financeira e de negócios para crescer na carreira e no patrimônio.",
  c44: "Mente calma e princípios firmes: sabedoria prática todos os dias.",
  c45: "Formação completa: técnica, idioma e leitura em ritmo de universidade.",
  c46: "Menos picos de fome e energia estável; ajuda a perder gordura.",
  c47: "Saúde de base: mais nutrientes, saciedade e menos inflamação.",
  c48: "Ganhar e preservar músculo; mais saciedade no cutting.",
  c49: "Energia, foco e rendimento melhores; menos fome falsa.",
  c50: "Perder gordura de forma sustentável, sem passar fome.",
  c51: "Cortar o maior vilão do excesso calórico e do sódio.",
  c52: "Menos açúcar líquido e calorias vazias; dentes e peso agradecem.",
  c53: "Consciência total do que come: a base de qualquer resultado na dieta.",
  c54: "Controle da comida e do dinheiro; refeições mais limpas.",
  c55: "Intestino saudável, saciedade e controle da glicose.",
  c56: "Parar de cair em mito de dieta e decidir com evidência.",
  c57: "Comer melhor sem radicalismo: a base do prato é comida de verdade.",
  c58: "Vitaminas e minerais em dia; imunidade e recuperação melhores.",
  c59: "Comer com atenção: menos excesso e mais prazer na refeição.",
  c60: "Nutrição de atleta: corpo abastecido para treinar e recuperar.",
  c61: "Ler cerca de 1.800 páginas em 90 dias: uns 6 livros.",
  c62: "Terminar livros de verdade: nove livros em 90 dias.",
  c63: "Leitura profunda sem distração, a que muda como você pensa.",
  c64: "Estoicismo aplicado: controlar o que depende de você e manter a calma.",
  c65: "Aprender com a vida de quem fez história.",
  c66: "Pensar estrategicamente e liderar melhor.",
  c67: "Repertório cultural e linguagem mais rica com os clássicos.",
  c68: "Dormir melhor trocando a tela pela leitura.",
  c69: "Começar o dia no comando, antes do ruído das redes.",
  c70: "Falar melhor em público com dicção e confiança.",
  c71: "Vocabulário amplo para falar e escrever com precisão.",
  c72: "Reter o que lê: cada capítulo vira aprendizado registrado.",
  c73: "Visão ampla do mundo cruzando várias áreas do conhecimento.",
  c74: "Base sólida de negócios, liderança, vendas e gestão.",
  c75: "Ler a Bíblia inteira com constância e conhecimento crescente.",
  c76: "Sabedoria prática diária para decisões, dinheiro e relações.",
  c77: "Inglês de leitura fluente com prática diária.",
  c78: "Refletir e escrever: a leitura vira pensamento próprio.",
  c79: "Transformar leitura em mudança real de comportamento.",
  c80: "Leitura em nível erudito: cerca de 4.500 páginas em 90 dias.",
};
export const goalOf = (c: ChallengeDef) => GOALS[c.id] ?? c.goal ?? c.desc;

/** Descanso: cota de folgas (1 a cada N dias) que você marca nos dias que quiser, ou dias fixos da semana. Folga conta como cumprida. */
export const REST_OPTIONS = [{ v: 0, l: "Sem descanso" }, { v: 3, l: "1 a cada 3" }, { v: 4, l: "1 a cada 4" }, { v: 7, l: "1 por semana" }] as const;
export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
export const isRest = (a: { restDays?: string[]; restDow?: number[] }, date: string) => (a.restDays ?? []).includes(date) || (a.restDow ?? []).includes(dow(date));
/** Quantas folgas marcáveis o desafio tem e quantas já foram usadas. */
export function restBudget(a: { days: number; rest?: number; restDays?: string[] }) {
  const total = a.rest ? Math.floor(a.days / a.rest) : 0, used = (a.restDays ?? []).length;
  return { total, used, left: Math.max(0, total - used) };
}
/** Pode marcar/desmarcar folga neste dia? Só hoje ou adiante (sem folga retroativa), dentro do desafio e da cota. */
export function canToggleRest(a: Active, date: string, today: string) {
  const end = new Date(Date.parse(a.start + "T12:00:00Z") + (a.days - 1) * 864e5).toISOString().slice(0, 10);
  if (date < today || date < a.start || date > end || (a.restDow ?? []).includes(dow(date))) return false;
  return (a.restDays ?? []).includes(date) || restBudget(a).left > 0;
}
