// Itens do mascote: ganhos por conquistas, saque das feras abatidas ou comprados com Ouro de caça (nunca com dinheiro real).
import type { Attr, XpEvent } from "./game.ts";
import { ANGELS, beastOfWeek, type BeastId } from "./bestiary.ts";

export type Tier = "comum" | "raro" | "epico" | "lendario";
/** source: "conquista" (from = id da conquista) ou "saque" (cai das feras e pode ser comprado na loja). */
export type Gear = { id: string; name: string; slot: Attr; tier: Tier; pct: number; from: string; how: string; lore: string; source: "conquista" | "saque" | "evento" };
export const TIER: Record<Tier, { label: string; color: string; pct: number }> = {
  comum: { label: "Comum", color: "#9ea3aa", pct: 4 }, raro: { label: "Raro", color: "#f5f5f7", pct: 6 },
  epico: { label: "Épico", color: "#ff9f0a", pct: 8 }, lendario: { label: "Lendário", color: "#ffb21e", pct: 10 },
};
export const SLOTS: { slot: Attr; label: string }[] = [
  { slot: "forca", label: "Garras" }, { slot: "vigor", label: "Coração" }, { slot: "sabedoria", label: "Olhar" },
  { slot: "servico", label: "Patas" }, { slot: "disciplina", label: "Coleira" }, { slot: "ordem", label: "Marca" },
];
const g = (id: string, name: string, slot: Attr, tier: Tier, from: string, how: string, lore: string): Gear => ({ id, name, slot, tier, pct: TIER[tier].pct, from, how, lore, source: "conquista" });
const d = (id: string, name: string, slot: Attr, tier: Tier, lore: string): Gear => ({ id, name, slot, tier, pct: TIER[tier].pct, from: "", how: "Cai das feras ou na loja", lore, source: "saque" });
/** Equipamentos: cada um destravado por uma conquista (id de achievements). */
export const GEAR: Gear[] = [
  g("braceletes", "Braceletes do Covil", "forca", "comum", "treino50", "Registre 50 treinos", "Forjados no ferro de cinquenta sessões."),
  g("manopla", "Manopla de Ferro", "forca", "raro", "total400", "Some 400 kg no agachamento, supino e terra", "Quem a veste já levantou o que muitos só imaginam."),
  g("cinturao", "Cinturão do Titã", "forca", "lendario", "total600", "Some 600 kg nos três levantamentos", "Reservado ao Clube dos 600."),
  g("cantil", "Cantil da Fonte", "vigor", "comum", "agua30", "Bata a meta de água em 30 dias", "Nunca seca para quem é constante."),
  g("manto", "Manto do Sono", "vigor", "raro", "sono30", "30 noites com 7h ou mais", "Descanso é parte do treino."),
  g("coracao", "Coração de Leão", "vigor", "raro", "proteina30", "Bata a proteína em 30 dias", "Construído refeição por refeição."),
  g("lamparina", "Lamparina da Formiga", "sabedoria", "raro", "formiga", "Leia a Bíblia 30 dias seguidos", "Provérbios 6:6: aprenda com a constância da formiga."),
  g("tomo", "Tomo Vivo", "sabedoria", "epico", "livro12", "Termine 12 livros", "Cada página virou parte de quem você é."),
  g("pergaminho", "Pergaminho Completo", "sabedoria", "lendario", "biblia", "Leia os 1.189 capítulos", "A Palavra inteira, do começo ao fim."),
  g("sandalias", "Sandálias do Caminho", "servico", "raro", "campo50", "50 horas de serviço num mês", "Gastas pelas ruas do território."),
  g("bolsa", "Bolsa do Semeador", "servico", "epico", "campo600", "600 horas de serviço no total", "Semeou com generosidade, colhe com alegria."),
  g("pedra", "Pedra dos Sete", "disciplina", "comum", "limpo7", "7 dias limpos seguidos", "Pequena, mas não se quebra."),
  g("colar", "Colar da Semana Firme", "disciplina", "raro", "seq7", "7 dias seguidos 100%", "Sete elos, nenhum solto."),
  g("elmo", "Elmo Inabalável", "disciplina", "epico", "seq30", "30 dias seguidos 100%", "Protege a mente nos dias sem vontade."),
  g("balanca", "Balança Fiel", "ordem", "comum", "sobra3", "3 meses com 10%+ de sobra", "Mordomo fiel no pouco."),
  g("ouro", "Ouro da Babilônia", "ordem", "epico", "babilonia", "6 meses guardando 10% ou mais", "Ouro que trabalha para quem o guarda."),
  // Conquistas extras (16)
  g("anel-ferro", "Anel do Ferro Diário", "forca", "epico", "treino200", "Registre 200 treinos", "Duzentas vezes você voltou ao ferro."),
  g("pote", "Pote de Biscoitos", "forca", "raro", "biscoitos", "Acumule 10 recordes", "Cada recorde guardado para os dias duros."),
  g("faixa500", "Faixa dos 500", "forca", "epico", "total500", "Some 500 kg nos três levantamentos", "Meia tonelada em três movimentos."),
  g("fonte", "Fonte Constante", "vigor", "epico", "agua100", "Meta de água em 100 dias", "Cem dias sem deixar a fonte secar."),
  g("pena-leve", "Pena Leve", "vigor", "raro", "peso5", "Perca 5 kg desde o maior registro", "Mais leve para ir mais longe."),
  g("marca-alvo", "Marca do Alvo", "vigor", "epico", "pesometa", "Chegue ao seu peso-alvo", "Mirou, perseverou, chegou."),
  g("marcador", "Marcador de Cem", "sabedoria", "comum", "biblia100", "Leia 100 capítulos da Bíblia", "Cem paradas no caminho da Palavra."),
  g("vela", "Vela do Foco", "sabedoria", "epico", "deep", "10 estudos de 90 minutos ou mais", "Queima devagar, ilumina fundo."),
  g("diario", "Diário de Couro", "sabedoria", "raro", "diario", "Escreva 30 entradas no diário", "Pensar no papel é pensar duas vezes."),
  g("estante", "Estante Viva", "sabedoria", "lendario", "livro50", "Termine 50 livros", "Cinquenta vozes que agora moram em você."),
  g("mapa", "Mapa do Território", "servico", "epico", "campo20d", "Saia ao campo em 20 dias de um mês", "Cada rua conhecida pelo nome."),
  g("lanterna", "Lanterna do Ano", "servico", "lendario", "campo12", "12 meses com 50 horas ou mais", "Um ano inteiro levando luz."),
  g("ampulheta", "Ampulheta da Aurora", "disciplina", "epico", "manha", "Missão principal antes das 7h em 30 dias", "Venceu o dia antes de o sol nascer."),
  g("corrente66", "Elo dos 66", "disciplina", "raro", "66dias", "Missões em 66 dias diferentes", "O tempo de um hábito criar raiz."),
  g("brasa-viva", "Brasa da Volta", "disciplina", "epico", "assuma", "30 dias limpos depois de um recomeço", "Caiu, assumiu, voltou mais forte."),
  g("coroa", "Coroa do Ano Livre", "disciplina", "lendario", "limpo365", "365 dias limpos seguidos", "Um ano inteiro de domínio próprio."),
  g("chave", "Chave do Celeiro", "ordem", "lendario", "babilonia12", "12 meses guardando 10% ou mais", "Abre o que foi guardado com paciência."),
  // Saque das feras (16): caem nas caçadas ou se compram com Ouro.
  d("presa-lobo", "Presa do Lobo", "forca", "comum", "Arrancada na primeira caçada em matilha."),
  d("chifre-javali", "Chifre do Javali", "forca", "raro", "Investida bruta, agora a seu favor."),
  d("punho-golem", "Punho de Pedra", "forca", "epico", "Pesado como o Golem que o carregava."),
  d("escama-croc", "Escama do Crocodilo", "forca", "lendario", "Couraça da fera do rio, quase impenetrável."),
  d("sangue-frio", "Sangue Frio", "vigor", "comum", "Calma no meio da série mais difícil."),
  d("pulmao-grifo", "Fôlego do Grifo", "vigor", "raro", "Ar das alturas em cada respiração."),
  d("coracao-tita", "Coração do Titã", "vigor", "epico", "Bate firme quando o corpo quer parar."),
  d("olho-serpe", "Olho da Serpe", "sabedoria", "comum", "Vê o detalhe que os outros deixam passar."),
  d("pena-grifo", "Pena do Grifo", "sabedoria", "raro", "Escreve com clareza o que aprendeu."),
  d("cristal-sentinela", "Cristal da Sentinela", "sabedoria", "epico", "Guarda a atenção sem cansar."),
  d("botas-trilha", "Botas da Trilha", "servico", "comum", "Feitas para longas manhãs de serviço."),
  d("estandarte", "Estandarte do Guardião", "servico", "raro", "Leva a mensagem adiante, porta a porta."),
  d("corrente-jugg", "Corrente do Juggernaut", "disciplina", "raro", "Sobreviveu à Hell Week, prende o impulso."),
  d("selo-guardiao", "Selo do Guardião", "disciplina", "lendario", "Marca de quem venceu o chefe da campanha."),
  d("moeda-antiga", "Moeda Antiga", "ordem", "comum", "Pequena, mas lembra que o pouco bem guardado cresce."),
  d("cofre-tita", "Cofre do Titã", "ordem", "raro", "Guarda com força o que foi conquistado com suor."),
  // Saque extra (8)
  d("garra-grifo", "Garra do Grifo", "forca", "raro", "Agarra a barra e não solta."),
  d("musgo-golem", "Musgo do Golem", "vigor", "comum", "Cresce devagar, mas nunca para."),
  d("lente-serpe", "Lente da Serpe", "sabedoria", "epico", "Mostra o que está escondido entre as linhas."),
  d("alforje", "Alforje do Viajante", "servico", "comum", "Leva o necessário para o dia inteiro."),
  d("sino-sentinela", "Sino da Sentinela", "servico", "epico", "Desperta quem precisa ouvir."),
  d("ferradura", "Ferradura do Javali", "disciplina", "comum", "Pisa firme no mesmo caminho todo dia."),
  d("balanca-croc", "Balança do Crocodilo", "ordem", "epico", "Paciente: espera o momento certo de agir."),
  d("tesouro-jugg", "Tesouro do Juggernaut", "ordem", "lendario", "Só cai de quem sobrevive à Hell Week."),
  // ── Saque das masmorras (30): 5 por categoria, do comum ao lendário ──
  // Garras (Força)
  d("lasca-brita", "Lasca de Brita", "forca", "comum", "Pedra da Toca do Golem, afiada no atrito."),
  d("presa-alfa", "Presa do Alfa", "forca", "raro", "Arrancada do líder da matilha no Bosque dos Lobos."),
  d("dente-obsidiana", "Dente de Obsidiana", "forca", "epico", "Vidro vulcânico da Fenda da Serpe. Corta antes de tocar."),
  d("martelo-forja", "Martelo da Forja", "forca", "epico", "Ainda quente da Forja do Titã."),
  d("lamina-guardiao", "Lâmina do Último Guardião", "forca", "lendario", "Só quem cruza o Portão do Guardião a empunha."),
  // Coração (Vigor)
  d("raiz-toca", "Raiz da Toca", "vigor", "comum", "Cresce no escuro e não pede luz para viver."),
  d("pele-lobo", "Pele de Lobo", "vigor", "raro", "Aquece nas noites longas do bosque."),
  d("lodo-javali", "Lodo Curativo", "vigor", "raro", "Do Lamaçal do Javali: fecha feridas pequenas."),
  d("escama-rei", "Escama do Rei do Rio", "vigor", "epico", "A couraça de quem domina a correnteza."),
  d("brasa-tita", "Brasa do Titã", "vigor", "lendario", "Um coração de forja que nunca esfria."),
  // Olhar (Sabedoria)
  d("vela-toca", "Vela da Toca", "sabedoria", "comum", "Pouca luz basta para quem sabe onde olhar."),
  d("olho-alfa", "Olhar do Alfa", "sabedoria", "raro", "Lê a matilha inteira num só relance."),
  d("pena-anciao", "Pena do Ancião", "sabedoria", "epico", "Do Grifo Ancião: viu mais estações que todos."),
  d("runa-sentinela", "Runa da Sentinela", "sabedoria", "epico", "Escrita que muda quando você aprende."),
  d("coroa-guardiao", "Coroa do Guardião", "sabedoria", "lendario", "Pesa como a responsabilidade de quem a usa."),
  // Patas (Serviço)
  d("sandalia-brita", "Sandália de Brita", "servico", "comum", "Gasta, mas firme em qualquer chão."),
  d("rastro-lobo", "Rastro de Lobo", "servico", "raro", "Encontra o caminho até quem precisa."),
  d("asa-grifo", "Asa do Grifo", "servico", "epico", "Leva longe e rápido o que precisa ser entregue."),
  d("passo-rio", "Passo do Rio", "servico", "raro", "Atravessa a correnteza sem perder o rumo."),
  d("trilha-guardiao", "Trilha do Guardião", "servico", "lendario", "Cada passo abre caminho para outros."),
  // Coleira (Disciplina)
  d("elo-golem", "Elo do Golem", "disciplina", "comum", "Simples, pesado, constante."),
  d("cinto-javali", "Cinto do Javali", "disciplina", "raro", "Segura firme quando a vontade escorrega."),
  d("grilhao-serpe", "Grilhão da Serpe", "disciplina", "epico", "Prende o impulso antes do bote."),
  d("jugo-tita", "Jugo do Titã", "disciplina", "epico", "O peso que forma ombros fortes."),
  d("juramento", "Juramento do Portão", "disciplina", "lendario", "Palavra dada no Portão do Guardião não volta atrás."),
  // Marca (Ordem)
  d("moeda-toca", "Moeda da Toca", "ordem", "comum", "Achada no fundo do primeiro andar."),
  d("bolsa-lobo", "Bolsa de Couro", "ordem", "raro", "Guarda o pouco com cuidado de muito."),
  d("ambar-grifo", "Âmbar do Grifo", "ordem", "raro", "Preserva o que tem valor por gerações."),
  d("cofre-rio", "Cofre do Rei do Rio", "ordem", "epico", "Tudo o que a correnteza não levou."),
  d("chave-portao", "Chave do Portão", "ordem", "lendario", "Abre o tesouro de quem chegou até o fim."),
  // Andares 9 a 12
  d("garra-gelo", "Garra de Gelo Eterno", "forca", "epico", "Não derrete nem no calor da luta."),
  d("pele-urso", "Pele do Urso Glacial", "vigor", "epico", "Quem a veste esquece o que é frio."),
  d("cristal-nevasca", "Cristal da Nevasca", "sabedoria", "lendario", "Mostra o caminho no meio da tempestade."),
  d("lingua-sapo", "Língua do Sapo-Rei", "servico", "epico", "Alcança longe e volta rápido."),
  d("lodo-brumas", "Amuleto das Brumas", "disciplina", "epico", "Acalma o coração quando tudo some na névoa."),
  d("coroa-pantano", "Coroa de Juncos", "ordem", "lendario", "O rei do pântano sabia guardar."),
  d("ferrao-ambar", "Ferrão de Âmbar", "forca", "lendario", "Um golpe só, no tempo certo."),
  d("carapaca-ambar", "Carapaça de Âmbar", "vigor", "lendario", "Dura como a paciência no deserto."),
  d("bussola-dunas", "Bússola das Dunas", "servico", "lendario", "Aponta sempre para casa."),
  d("escama-draco", "Escama do Draco", "disciplina", "lendario", "Forjada no coração do vulcão."),
  d("olho-magma", "Olho de Magma", "sabedoria", "lendario", "Vê o que o calor esconde."),
  d("brasa-coracao", "Brasa do Coração", "ordem", "lendario", "Aquece quem chega e afasta quem ameaça."),
  // Relíquias de evento: só caem durante eventos semanais. Não saem na loja nem no saque comum.
  ...([
    ["reliquia-aurora", "Relíquia da Aurora", "disciplina", "Quem acorda cedo encontra o que os outros perderam."],
    ["reliquia-eclipse", "Relíquia do Eclipse", "forca", "Brilha justamente quando tudo escurece."],
    ["reliquia-pacto", "Relíquia do Pacto", "ordem", "Palavra dada, palavra cumprida."],
    ["reliquia-mare", "Relíquia da Maré", "sabedoria", "Sabe a hora de avançar e a de esperar."],
    ["reliquia-coroa", "Coroa do Caçador", "servico", "Honra de quem provê para os seus."],
    ["reliquia-ancora", "Âncora Imóvel", "vigor", "Nenhuma tempestade arranca."],
  ] as const).map(([id, name, slot, lore]): Gear => ({ id, name, slot, tier: "lendario", pct: TIER.lendario.pct, from: "", how: "Só em eventos", lore, source: "evento" })),
];

/** Itens que cada andar pode largar no fim (chefe vencido), do mais comum ao mais raro. */
export const DUNGEON_LOOT: Record<number, string[]> = {
  1: ["lasca-brita", "raiz-toca", "vela-toca", "sandalia-brita", "elo-golem", "moeda-toca"],
  2: ["presa-alfa", "pele-lobo", "olho-alfa", "rastro-lobo", "bolsa-lobo"],
  3: ["lodo-javali", "cinto-javali", "presa-alfa", "pele-lobo"],
  4: ["dente-obsidiana", "grilhao-serpe", "passo-rio"],
  5: ["escama-rei", "cofre-rio", "passo-rio", "dente-obsidiana"],
  6: ["pena-anciao", "asa-grifo", "ambar-grifo"],
  7: ["martelo-forja", "jugo-tita", "brasa-tita", "runa-sentinela"],
  8: ["lamina-guardiao", "coroa-guardiao", "trilha-guardiao", "juramento", "chave-portao"],
  9: ["garra-gelo", "pele-urso", "cristal-nevasca"],
  10: ["lingua-sapo", "lodo-brumas", "coroa-pantano"],
  11: ["ferrao-ambar", "carapaca-ambar", "bussola-dunas"],
  12: ["escama-draco", "olho-magma", "brasa-coracao"],
};
/** Sorteio do saque do chefe (determinístico pela semente): 45% de chance, preferindo o que você ainda não tem. */
export function dungeonDrop(floor: number, seed: number, owned: Set<string>, guaranteed = false): string | null {
  const pool = DUNGEON_LOOT[floor] ?? []; if (!pool.length) return null;
  const r1 = roll(`drop:${seed}`), r2 = roll(`pick:${seed}`);
  if (!guaranteed && r1 > 0.45) return null;
  const fresh = pool.filter((id) => !owned.has(id)), list = fresh.length ? fresh : pool;
  return list[Math.floor(r2 * list.length)];
}
export const gearById = (id: string) => GEAR.find((x) => x.id === id);

// ── Evolução e loja ──
export const MAX_LEVEL = 5;
/** Cada nível acima do 1 soma +1 ponto percentual ao bônus do item. */
export const gearPct = (it: Gear, level = 1) => it.pct + Math.max(0, Math.min(MAX_LEVEL, level) - 1);
export const PRICE: Record<Tier, number> = { comum: 60, raro: 150, epico: 350, lendario: 800 };
/** Custo para subir do nível `level` para o seguinte. */
export const upgradeCost = (it: Gear, level: number) => Math.round(PRICE[it.tier] * 0.5 * level);
/** Só itens de saque vão para a loja; os de conquista têm que ser ganhos. */
export const buyable = (it: Gear) => it.source === "saque";

// ── Caçadas: cada treino da semana derrota a fera; anjos (exemplos) dão Ouro, nunca saque ──
type Prog = Parameters<typeof beastOfWeek>[0];
export type Kill = { key: string; date: string; beast: BeastId; threat: number; boss: boolean; angel: boolean };
export function kills(programs: Prog[], sessions: { program_id: string | null; week_no: number | null; date: string }[]): Kill[] {
  const by = new Map(programs.map((p) => [p.id, p])), seen = new Set<string>(), out: Kill[] = [];
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    const p = s.program_id ? by.get(s.program_id) : undefined;
    if (!p || s.week_no == null || seen.has(`${p.id}:${s.week_no}:${s.date}`)) continue;
    seen.add(`${p.id}:${s.week_no}:${s.date}`);
    const b = beastOfWeek(p, s.week_no); if (!b) continue;
    const total = p.phases.reduce((a, f) => a + Math.max(0, f.weeks), 0), lastLen = Math.max(0, p.phases.at(-1)?.weeks ?? 0);
    out.push({ key: `${p.id}:${s.week_no}:${s.date}`, date: s.date, beast: b.id, threat: b.threat, boss: b.threat >= 5 || s.week_no > total - lastLen, angel: ANGELS.includes(b.id) });
  }
  return out;
}
/** Hash estável (FNV-1a) → [0,1): o mesmo abate sempre dá o mesmo resultado, sem precisar guardar nada. */
export const roll = (key: string) => { let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
/** Chance de saque: baixa nas feras fracas, sobe com a ameaça; chefes têm bônus. 1→6%, 3→14%, 5→22%, chefe +15%. */
export const dropChance = (threat: number, boss: boolean) => Math.max(1, Math.min(5, threat)) * 0.04 + 0.02 + (boss ? 0.15 : 0);
const TIER_BY_THREAT = (t: number, boss: boolean, r: number): Tier => {
  const p = boss ? [0.25, 0.4, 0.25, 0.1] : t >= 4 ? [0.45, 0.35, 0.17, 0.03] : t >= 3 ? [0.6, 0.3, 0.1, 0] : [0.8, 0.2, 0, 0];
  const tiers: Tier[] = ["comum", "raro", "epico", "lendario"]; let acc = 0;
  for (let i = 0; i < 4; i++) { acc += p[i]; if (r < acc) return tiers[i]; } return "comum";
};
export const killGold = (k: Kill) => (k.angel ? 25 : 10 + k.threat * 10 + (k.boss ? 50 : 0));
/** Saque de um abate (ou null). */
export function dropOf(k: Kill): Gear | null {
  if (k.angel || roll(k.key + ":drop") >= dropChance(k.threat, k.boss)) return null;
  const tier = TIER_BY_THREAT(k.threat, k.boss, roll(k.key + ":tier"));
  const pool = GEAR.filter((x) => x.source === "saque" && x.tier === tier);
  return pool.length ? pool[Math.floor(roll(k.key + ":item") * pool.length)] : null;
}

export type Wallet = { bought: string[]; levels: Record<string, number>; spent: number };
/** Economia completa: o que você tem, de onde veio, e o Ouro disponível. Repetidos viram Ouro (1/3 do preço). */
export function economy(ks: Kill[], achievementsDone: Iterable<string>, w: Wallet) {
  const owned = new Map<string, "conquista" | "saque" | "loja">();
  for (const it of unlockedGear(achievementsDone)) owned.set(it.id, "conquista");
  let earned = 0; const drops: { date: string; beast: BeastId; item: string; dup: boolean }[] = [];
  for (const k of ks) {
    earned += killGold(k);
    const it = dropOf(k); if (!it) continue;
    const dup = owned.has(it.id); drops.push({ date: k.date, beast: k.beast, item: it.id, dup });
    if (dup) earned += Math.round(PRICE[it.tier] / 3); else owned.set(it.id, "saque");
  }
  for (const id of w.bought ?? []) { const it = gearById(id); if (it && (buyable(it) || it.source === "evento") && !owned.has(id)) owned.set(id, "loja"); }
  const levels: Record<string, number> = {};
  for (const [id, lv] of Object.entries(w.levels ?? {})) if (owned.has(id)) levels[id] = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(lv) || 1)));
  return { owned, levels, earned, gold: Math.max(0, earned - Math.max(0, Number(w.spent) || 0)), drops: drops.reverse() };
}

/** Teto global: os itens nunca somam mais que 15% do XP base. */
export const ITEM_CAP = 0.15;
export type Equipped = Partial<Record<Attr, { id: string; at: string }>>;

/** Equipamentos destravados a partir das conquistas concluídas. */
export const unlockedGear = (doneAchievements: Iterable<string>) => { const d = new Set(doneAchievements); return GEAR.filter((x) => x.source === "conquista" && d.has(x.from)); };

/** Limpa o que veio do banco: só itens existentes, no slot certo e já destravados. */
export function validEquipped(raw: unknown, unlocked: Gear[] | Iterable<string>): Equipped {
  const ok = new Set([...unlocked].map((x) => (typeof x === "string" ? x : x.id))), out: Equipped = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [slot, v] of Object.entries(raw as Record<string, { id?: string; at?: string }>)) {
    const it = v?.id ? gearById(v.id) : undefined;
    if (it && it.slot === slot && ok.has(it.id) && typeof v.at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.at)) out[it.slot] = { id: it.id, at: v.at };
  }
  return out;
}

/** Bônus de XP dos itens: só sobre eventos do atributo do item, a partir do dia em que foi equipado (sem retroativo). */
export type BonusSource = { attr: Attr; pct: number; at: string; name: string };
/** Fontes de bônus equipadas: um item por atributo. */
export const gearSources = (eq: Equipped, levels: Record<string, number> = {}): BonusSource[] =>
  Object.values(eq).flatMap((s) => { const it = s && gearById(s.id); return it && s ? [{ attr: it.slot, pct: gearPct(it, levels[it.id]), at: s.at, name: it.name }] : []; });

/** Bônus de XP (itens + fera domada ativa): só no atributo da fonte, a partir do dia em que foi ativada. Teto global de 15%. */
export function itemBonus(events: XpEvent[], eq: Equipped, levels: Record<string, number> = {}, extra: BonusSource[] = []): XpEvent[] {
  const sources = [...gearSources(eq, levels), ...extra];
  const base = events.reduce((a, e) => a + e.xp, 0), byDay = new Map<string, number>();
  for (const e of events) {
    if (e.label.startsWith("Bônus")) continue;
    for (const src of sources) {
      if (src.attr !== e.attr || e.date < src.at) continue;
      const k = `${e.date}|${e.attr}|${src.name}`;
      byDay.set(k, (byDay.get(k) ?? 0) + e.xp * src.pct / 100);
    }
  }
  let out = [...byDay].map(([k, v]) => { const [date, attr, name] = k.split("|"); return { date, attr: attr as Attr, xp: Math.round(v), label: `Bônus · ${name}` }; }).filter((e) => e.xp > 0);
  const sum = out.reduce((a, e) => a + e.xp, 0), cap = Math.floor(base * ITEM_CAP);
  if (sum > cap) { const f = cap / sum; out = out.map((e) => ({ ...e, xp: Math.floor(e.xp * f) })).filter((e) => e.xp > 0); }
  return out;
}

// ── Domar feras (estilo "levante-se"): a fera derrotada pode virar sua aliada ──
/** Atributo que cada fera domada fortalece quando está ativa. */
export const BEAST_ATTR: Partial<Record<BeastId, Attr>> = {
  golem: "forca", javali: "forca", lobo: "disciplina", juggernaut: "disciplina", serpe: "sabedoria", grifo: "sabedoria",
  titan: "vigor", crocodilo: "vigor", sentinela: "ordem", guardiao: "servico",
};
/** Chance de a fera derrotada abrir uma OPORTUNIDADE de domar (raríssima): 1→1%, 3→2%, 5→3%, chefe 6%. */
export const tameChance = (threat: number, boss: boolean) => 0.005 + Math.max(1, Math.min(5, threat)) * 0.005 + (boss ? 0.03 : 0);
export const MAX_STARS = 5;
export type Tamed = { id: BeastId; since: string; stars: number; attempts: number };
/** Resultado do minigame por abate: "ok" domou, "falha" a fera fugiu (uma tentativa só). */
export type TameTries = Record<string, "ok" | "falha">;
/** Oportunidades abertas (ainda não tentadas). */
export const tameOpportunities = (ks: Kill[], tries: TameTries = {}) =>
  ks.filter((k) => !k.angel && BEAST_ATTR[k.beast] && roll(k.key + ":tame") < tameChance(k.threat, k.boss) && !tries[k.key]);
/** Domados: só quem venceu o minigame. O 1º sucesso doma; os seguintes dão estrelas (até 5). */
export function tamed(ks: Kill[], tries: TameTries = {}): Tamed[] {
  const m = new Map<BeastId, Tamed>();
  for (const k of ks) {
    if (k.angel || !BEAST_ATTR[k.beast] || !tries[k.key]) continue;
    const cur = m.get(k.beast) ?? { id: k.beast, since: "", stars: 0, attempts: 0 };
    cur.attempts++;
    if (tries[k.key] === "ok") { if (!cur.since) cur.since = k.date; cur.stars = Math.min(MAX_STARS, cur.stars + 1); }
    m.set(k.beast, cur);
  }
  return [...m.values()].filter((t) => t.since);
}
/** Dificuldade do minigame do selo: zona menor e agulha mais rápida nas feras fortes e chefes. */
export function sealDifficulty(threat: number, boss: boolean) {
  const t = Math.max(1, Math.min(5, threat)) + (boss ? 1 : 0);
  return { rounds: 3 + (boss ? 1 : 0), zoneDeg: Math.max(14, 46 - t * 6), speed: 160 + t * 45, speedUp: 1.18 };
}
/** Nível da fera domada: cresce com o XP que você ganha depois de domá-la. */
export const tamedLevel = (xpSince: number) => Math.min(99, 1 + Math.floor(Math.sqrt(Math.max(0, xpSince) / 150)));
/** Bônus da fera ativa: 2% + 1% por estrela (máx. 7%), no atributo dela. */
export const tamedPct = (stars: number) => 2 + Math.max(1, Math.min(MAX_STARS, stars));

/** Troféus: um por fera abatida (sem bônus, pura honra). */
export const trophyName = (beast: string) => `Troféu: ${beast}`;

// ── Atributos de combate dos itens (orçamento de atributos, estilo "stat budget") ──
// Cada item tem um orçamento pela raridade, que cresce com o nível. O espaço define o atributo principal (60%) e o secundário (40%).
export type Combat = { hp: number; atk: number; def: number; spd: number; crit: number; gold: number; vamp: number; thorns: number; dodge: number; regen: number };
export const COMBAT_LABEL: Record<keyof Combat, { short: string; long: string; unit: string }> = {
  hp: { short: "VIDA", long: "Vida", unit: "" }, atk: { short: "ATQ", long: "Ataque", unit: "" }, def: { short: "DEF", long: "Defesa", unit: "" },
  spd: { short: "VEL", long: "Velocidade", unit: "" }, crit: { short: "CRÍT", long: "Crítico", unit: "%" }, gold: { short: "OURO", long: "Ouro nas masmorras", unit: "%" },
  vamp: { short: "ROUBO", long: "Roubo de vida", unit: "%" }, thorns: { short: "ESPINHOS", long: "Espinhos (devolve dano)", unit: "%" },
  dodge: { short: "ESQUIVA", long: "Esquiva", unit: "%" }, regen: { short: "REGEN", long: "Vida por turno", unit: "" },
};
const BUDGET: Record<Tier, number> = { comum: 10, raro: 16, epico: 24, lendario: 34 };
/** Quanto 1 ponto do orçamento vale em cada atributo. */
const WEIGHT: Record<keyof Combat, number> = { hp: 5, atk: 1, def: 0.8, spd: 0.6, crit: 0.5, gold: 1.2, vamp: 0.45, thorns: 0.9, dodge: 0.4, regen: 0.5 };
const SLOT_STATS: Record<Attr, [keyof Combat, keyof Combat]> = {
  forca: ["atk", "crit"], vigor: ["hp", "def"], sabedoria: ["crit", "atk"], servico: ["spd", "hp"], disciplina: ["def", "hp"], ordem: ["gold", "spd"],
};
export const ZERO: Combat = { hp: 0, atk: 0, def: 0, spd: 0, crit: 0, gold: 0, vamp: 0, thorns: 0, dodge: 0, regen: 0 };
const KEYS = Object.keys(ZERO) as (keyof Combat)[];
/** Nome do traço que cada atributo secundário dá ao item. */
const TRAIT: Record<keyof Combat, string> = { hp: "Robusto", atk: "Feroz", def: "Blindado", spd: "Veloz", crit: "Afiado", gold: "Próspero", vamp: "Vampírico", thorns: "Espinhoso", dodge: "Esquivo", regen: "Vital" };
/**
 * Perfil de cada item: atributo principal do espaço + secundários diferentes para cada item do mesmo espaço.
 * Primeiro um secundário só (60/40), depois pares (50/25/25). Assim dois itens do mesmo espaço nunca têm a mesma combinação.
 */
const PROFILES = (() => {
  const out = new Map<string, { secs: (keyof Combat)[] }>();
  for (const sl of Object.keys(SLOT_STATS) as Attr[]) {
    const p = SLOT_STATS[sl][0], rest = KEYS.filter((k) => k !== p);
    // Ordem: o secundário natural do espaço primeiro, depois os novos atributos, depois o resto.
    const pref = [SLOT_STATS[sl][1], "vamp", "dodge", "thorns", "regen", ...rest].filter((k, i, a) => a.indexOf(k) === i && k !== p) as (keyof Combat)[];
    const combos: (keyof Combat)[][] = pref.map((k) => [k]);
    for (let a = 0; a < pref.length; a++) for (let b = a + 1; b < pref.length; b++) combos.push([pref[a], pref[b]]);
    // Itens do espaço em ordem de raridade: os mais raros ganham as combinações duplas.
    const items = GEAR.filter((g) => g.slot === sl);
    items.forEach((g, i) => out.set(g.id, { secs: combos[i % combos.length] }));
  }
  return out;
})();
export function gearVariant(it: Gear) {
  const secs = PROFILES.get(it.id)?.secs ?? [SLOT_STATS[it.slot][1]];
  return { name: secs.map((k) => TRAIT[k]).join(" · "), secs };
}
export function gearCombat(it: Gear, level = 1): Combat {
  const b = BUDGET[it.tier] * (1 + 0.12 * (Math.max(1, Math.min(MAX_LEVEL, level)) - 1));
  const p = SLOT_STATS[it.slot][0], { secs } = gearVariant(it), out = { ...ZERO };
  const share = secs.length === 1 ? [0.6, 0.4] : [0.5, 0.25, 0.25];
  out[p] += Math.max(1, Math.round(b * share[0] * WEIGHT[p]));
  secs.forEach((k, i) => { out[k] += Math.max(1, Math.round(b * share[i + 1] * WEIGHT[k])); });
  if (it.tier === "lendario") KEYS.forEach((k) => { if (out[k]) out[k] = Math.round(out[k] * 1.1); });
  return out;
}
export const addCombat = (a: Combat, b: Combat): Combat => Object.fromEntries(KEYS.map((k) => [k, a[k] + b[k]])) as Combat;
export const diffCombat = (a: Combat, b: Combat): Combat => Object.fromEntries(KEYS.map((k) => [k, a[k] - b[k]])) as Combat;
/** Soma dos itens equipados (cada espaço conta uma vez). */
export function equippedCombat(eq: Equipped, levels: Record<string, number> = {}): Combat {
  const base = Object.values(eq).reduce((acc, s) => { const it = s && gearById(s.id); return it ? addCombat(acc, gearCombat(it, levels[it.id])) : acc; }, { ...ZERO });
  return activeSets(eq).reduce((acc, st) => addCombat(acc, st.bonus), base);
}
/** Conjuntos: peças do saque do mesmo andar. 2 peças equipadas = bônus; 3 = bônus maior. */
export const SETS: Record<number, { name: string; two: Partial<Combat>; three: Partial<Combat> }> = {
  1: { name: "Conjunto da Toca", two: { def: 4, hp: 20 }, three: { thorns: 10 } },
  2: { name: "Conjunto da Matilha", two: { spd: 4, crit: 3 }, three: { dodge: 6 } },
  3: { name: "Conjunto do Lamaçal", two: { hp: 30 }, three: { regen: 4 } },
  4: { name: "Conjunto da Serpe", two: { crit: 4 }, three: { vamp: 5 } },
  5: { name: "Conjunto do Rio", two: { def: 6 }, three: { gold: 15, regen: 3 } },
  6: { name: "Conjunto do Grifo", two: { spd: 6, dodge: 4 }, three: { crit: 6 } },
  7: { name: "Conjunto do Titã", two: { atk: 8 }, three: { thorns: 20 } },
  8: { name: "Conjunto do Guardião", two: { atk: 10, def: 6 }, three: { vamp: 8, hp: 60 } },
  9: { name: "Conjunto da Geleira", two: { def: 10, hp: 40 }, three: { thorns: 25 } },
  10: { name: "Conjunto das Brumas", two: { dodge: 8 }, three: { regen: 8, vamp: 4 } },
  11: { name: "Conjunto de Âmbar", two: { crit: 6, atk: 8 }, three: { gold: 25 } },
  12: { name: "Conjunto do Vulcão", two: { atk: 14 }, three: { thorns: 20, vamp: 8 } },
};
export function activeSets(eq: Equipped): { floor: number; name: string; pieces: number; bonus: Combat }[] {
  const ids = Object.values(eq).filter(Boolean).map((s) => s!.id), out: { floor: number; name: string; pieces: number; bonus: Combat }[] = [];
  for (const [f, pool] of Object.entries(DUNGEON_LOOT)) {
    const n = pool.filter((id) => ids.includes(id)).length, set = SETS[Number(f)]; if (!set || n < 2) continue;
    const bonus = { ...ZERO, ...set.two } as Combat; if (n >= 3) for (const [k, v] of Object.entries(set.three)) bonus[k as keyof Combat] += v as number;
    out.push({ floor: Number(f), name: set.name, pieces: n, bonus });
  }
  return out;
}
/** Descrição legível do efeito do item. */
export function gearEffect(it: Gear, level = 1) {
  const c = gearCombat(it, level), parts = (Object.keys(c) as (keyof Combat)[]).filter((k) => c[k]).map((k) => `+${c[k]}${COMBAT_LABEL[k].unit} de ${COMBAT_LABEL[k].long.toLowerCase()}`);
  return `${parts.join(" e ")} nas masmorras; +${gearPct(it, level)}% de XP em ${({ forca: "Força", vigor: "Vigor", sabedoria: "Sabedoria", servico: "Serviço", disciplina: "Disciplina", ordem: "Ordem" } as Record<Attr, string>)[it.slot]} na vida real.`;
}
