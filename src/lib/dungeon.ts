// Masmorras: o mascote luta com as habilidades da fase de evolução. Combate em turnos, determinístico pela semente. Puro e testável.
import type { BeastId } from "./bestiary.ts";

export type Stats = { maxHp: number; atk: number; def: number; spd: number; crit: number; vamp?: number; thorns?: number; dodge?: number; regen?: number };
export const STAGE_KEYS = ["filhote", "jovem", "cacador", "alfa", "sombra", "lenda"] as const;
/** Atributos pela fase (índice 0–5) + essência acumulada + nível das feras domadas/itens (bônus em %). */
/** Atributos base pela fase e essência; `gear` soma os atributos dos itens equipados. */
export function petStats(stage: number, essence: number, bonusPct = 0, gear?: { hp: number; atk: number; def: number; spd: number; crit: number; vamp?: number; thorns?: number; dodge?: number; regen?: number }): Stats {
  const s = Math.max(0, Math.min(5, stage)), e = Math.max(0, essence), b = 1 + Math.max(0, Math.min(0.5, bonusPct / 100));
  const g = gear ?? { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 };
  return { maxHp: Math.round((85 + s * 45 + Math.min(300, e / 60)) * b) + g.hp, atk: Math.round((12 + s * 7 + Math.min(40, e / 400)) * b) + g.atk, def: Math.round(3 + s * 3) + g.def, spd: 10 + s * 2 + g.spd, crit: Math.min(0.6, 0.05 + s * 0.02 + g.crit / 100), vamp: Math.min(25, g.vamp ?? 0), thorns: Math.min(60, g.thorns ?? 0), dodge: Math.min(30, g.dodge ?? 0), regen: g.regen ?? 0 };
}

export type Skill = { key: string; name: string; stage: number; desc: string };
/** Cada fase libera uma habilidade (não perde as anteriores). */
export const SKILLS: Skill[] = [
  { key: "mordida", name: "Mordida", stage: 0, desc: "Ataque básico." },
  { key: "investida", name: "Investida", stage: 1, desc: "160% de dano. Recarga de 3 turnos." },
  { key: "rugido", name: "Rugido", stage: 2, desc: "O inimigo causa 30% menos dano por 2 turnos. Recarga de 4." },
  { key: "furia", name: "Fúria", stage: 3, desc: "Com menos de 40% de vida, o dano sobe 50%." },
  { key: "sombra", name: "Passo das Sombras", stage: 4, desc: "Esquiva o próximo golpe. Recarga de 4." },
  { key: "lendario", name: "Golpe Lendário", stage: 5, desc: "300% de dano, uma vez por luta." },
];
export const skillsOf = (stage: number) => SKILLS.filter((k) => k.stage <= stage);

export type Foe = { beast: BeastId; name: string; hp: number; atk: number; def: number; spd: number; boss?: boolean };
export type Dungeon = { id: number; name: string; level: number; rooms: Foe[]; gold: number; essence: number };
const F = (beast: BeastId, name: string, lv: number, boss = false): Foe => ({ beast, name, boss, hp: Math.round((15 + lv * 32) * (boss ? 1.6 : 1) * (lv >= 7 ? 1.5 : lv >= 5 ? 1.1 : 1)), atk: Math.round((2 + lv * 5.5) * (boss ? 1.15 : 1) * (lv >= 7 ? 1.3 : 1)), def: Math.round(lv * 2.2), spd: 8 + lv * 2 });
/** 8 andares: a dificuldade sobe com o nível; o último de cada um é chefe. */
export const DUNGEONS: Dungeon[] = [
  { id: 1, name: "Toca do Golem", level: 1, rooms: [F("golem", "Golem de Brita", 1), F("golem", "Golem", 1, true)], gold: 48, essence: 20 },
  { id: 2, name: "Bosque dos Lobos", level: 2, rooms: [F("lobo", "Lobo Batedor", 2), F("lobo", "Lobo", 2), F("lobo", "Alfa da Matilha", 2, true)], gold: 80, essence: 35 },
  { id: 3, name: "Lamaçal do Javali", level: 3, rooms: [F("javali", "Javali Jovem", 3), F("javali", "Javali de Presas", 3, true)], gold: 112, essence: 50 },
  { id: 4, name: "Fenda da Serpe", level: 4, rooms: [F("serpe", "Serpe Menor", 4), F("serpe", "Serpe", 4), F("serpe", "Serpe de Obsidiana", 4, true)], gold: 160, essence: 70 },
  { id: 5, name: "Rio do Crocodilo", level: 5, rooms: [F("crocodilo", "Crocodilo", 5), F("crocodilo", "Rei do Rio", 5, true)], gold: 224, essence: 95 },
  { id: 6, name: "Ninho do Grifo", level: 6, rooms: [F("grifo", "Grifo Jovem", 6), F("grifo", "Grifo", 6), F("grifo", "Grifo Ancião", 6, true)], gold: 304, essence: 130 },
  { id: 7, name: "Forja do Titã", level: 7, rooms: [F("titan", "Titã de Ferro", 7), F("juggernaut", "Juggernaut", 7, true)], gold: 400, essence: 170 },
  { id: 8, name: "Portão do Guardião", level: 8, rooms: [F("sentinela", "Sentinela", 8), F("titan", "Titã", 8), F("guardiao", "O Último Guardião", 8, true)], gold: 560, essence: 240 },
  { id: 9, name: "Geleira Uivante", level: 9, rooms: [F("lobo", "Lobo do Gelo", 9), F("urso", "Urso das Nevascas", 9), F("urso", "Urso Glacial", 9, true)], gold: 680, essence: 290 },
  { id: 10, name: "Pântano das Brumas", level: 10, rooms: [F("crocodilo", "Croco da Névoa", 10), F("sapo", "Sapo Venenoso", 10), F("sapo", "Sapo-Rei das Brumas", 10, true)], gold: 800, essence: 340 },
  { id: 11, name: "Deserto de Âmbar", level: 11, rooms: [F("serpe", "Serpe das Dunas", 11), F("escorpiao", "Escorpião Jovem", 11), F("escorpiao", "Escorpião de Âmbar", 11, true)], gold: 940, essence: 400 },
  { id: 12, name: "Coração do Vulcão", level: 12, rooms: [F("titan", "Titã de Lava", 12), F("draco", "Draco Jovem", 12), F("draco", "Draco do Vulcão", 12, true)], gold: 1100, essence: 470 },
];
/** Abismo infinito: profundidade n (id 100+n), cada vez mais fundo e mais forte. */
const ABYSS_BEASTS: BeastId[] = ["golem", "lobo", "javali", "serpe", "crocodilo", "grifo", "titan", "juggernaut", "sentinela", "guardiao", "urso", "sapo", "escorpiao", "draco"];
export const ABYSS_BASE = 100;
const NICK: Record<string, string> = { golem: "Golem", lobo: "Lobo", javali: "Javali", serpe: "Serpe", crocodilo: "Crocodilo", grifo: "Grifo", titan: "Titã", juggernaut: "Juggernaut", sentinela: "Sentinela", guardiao: "Guardião", urso: "Urso", sapo: "Sapo", escorpiao: "Escorpião", draco: "Draco" };
/** Quantas profundidades cabem numa descida (na prática, a descida acaba quando o mascote cai). */
export const ABYSS_RUN = 25;
const HEAT = ["Sombra", "Brasa", "Chama", "Fornalha", "Inferno"];
/** Título do fogo conforme a profundidade: o Abismo vai pegando fogo. */
export const heatName = (depth: number) => HEAT[Math.min(HEAT.length - 1, Math.floor((depth - 1) / 3))];
/** Uma descida no Abismo: começa na profundidade n e segue sem parar (3 salas por profundidade, a última é chefe). */
export function abyss(n: number): Dungeon {
  const start = Math.max(1, Math.floor(n)), rooms: Foe[] = [];
  for (let k = 0; k < ABYSS_RUN; k++) {
    const depth = start + k, lv = 2.5 + depth * 0.35, pick = (j: number) => ABYSS_BEASTS[(depth * 7 + j * 3) % ABYSS_BEASTS.length], h = heatName(depth);
    // Cada profundidade endurece de verdade: +9% de vida e +7% de ataque por nível, além do nível.
    // Escala exponencial (feita para runs com dano e vida exagerados): ~120 mil de vida no chefe da profundidade 20.
    const hard = (f: Foe): Foe => ({ ...f, hp: Math.round(f.hp * Math.pow(1.34, depth - 1)), atk: Math.round(f.atk * Math.pow(1.2, depth - 1)), def: Math.round(f.def * Math.pow(1.06, depth - 1)) });
    rooms.push(hard(F(pick(0), `${h} do ${NICK[pick(0)]}`, lv)), hard(F(pick(1), `${h} do ${NICK[pick(1)]}`, lv)), hard(F(pick(2), `Senhor ${h === "Inferno" ? "do" : "da"} ${h} · ${depth}`, lv + 0.5, true)));
  }
  return { id: ABYSS_BASE + start, name: `Abismo · desde a profundidade ${start}`, level: Math.round(2.5 + start * 0.55), gold: Math.round(60 + start * 28), essence: Math.round(30 + start * 14), rooms };
}
/** Profundidade atual numa descida que começou em `start`. */
export const abyssDepth = (start: number, room: number) => start + Math.floor(room / 3);
/** Mapa do Atlas (id 200 + tier): 4 salas, a última é o chefe; cada tier é bem mais forte. */
export const MAP_BASE = 200;
/** Id do mapa: 200 + tema×20 + tier (tema 0 = mapa do Atlas). */
export const mapId = (tier: number, theme = 0) => MAP_BASE + theme * 20 + tier;
export const mapTier = (id: number) => (id - MAP_BASE) % 20;
export const mapTheme = (id: number) => Math.floor((id - MAP_BASE) / 20);
export function mapDungeon(tier: number, theme = 0): Dungeon {
  const t = Math.max(1, Math.min(16, Math.floor(tier))), lv = 2 + t * 0.8, rooms: Foe[] = [];
  const pick = (j: number) => ABYSS_BEASTS[(t * 5 + j * 4 + theme * 7) % ABYSS_BEASTS.length];
  const place = theme > 0 ? DUNGEONS[(theme - 1) % DUNGEONS.length].name : "Mapa";
  const hard = (f: Foe): Foe => ({ ...f, hp: Math.round(f.hp * Math.pow(1.22, t - 1)), atk: Math.round(f.atk * Math.pow(1.13, t - 1)) });
  for (let j = 0; j < 3; j++) rooms.push(hard(F(pick(j), `${NICK[pick(j)]} · ${place}`, lv)));
  rooms.push(hard(F(pick(3), `Guardião · ${place}`, lv + 0.6, true)));
  return { id: mapId(t, theme), name: `${place} · Tier ${t}`, level: Math.round(lv), rooms, gold: Math.round(80 + t * 45), essence: Math.round(40 + t * 20) };
}
export const getDungeon = (id: number) => (id > MAP_BASE ? mapDungeon(mapTier(id), mapTheme(id)) : id > ABYSS_BASE ? abyss(id - ABYSS_BASE) : DUNGEONS.find((x) => x.id === id));

/** Poder do mascote e poder recomendado do andar (para avisar antes de entrar). */
export const power = (s: Stats) => Math.round(s.maxHp * 0.25 + s.atk * 3 + s.def * 2 + s.spd);
export const recommended = (d: Dungeon) => Math.round(d.rooms.reduce((a, f) => a + f.hp * 0.25 + f.atk * 3 + f.def * 2 + f.spd, 0) / d.rooms.length * 1.15);


/** Vida regenera 25% da máxima por hora; nas lutas, não passa da máxima. */
export const regen = (hp: number | null, at: string | null, maxHp: number, now = Date.now()) =>
  hp == null || !at ? maxHp : Math.min(maxHp, Math.round(hp + ((now - Date.parse(at)) / 36e5) * maxHp * 0.25));
export const RUNS_PER_DAY = 6;
