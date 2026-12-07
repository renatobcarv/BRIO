// Atlas de Mapas (estilo Path of Exile): mapas são itens com tier e modificadores. Você roda, o chefe derruba mais mapas e orbes,
// e os orbes mexem nos modificadores (mais perigo = mais saque). Puro e determinístico pela semente.
import type { Mods } from "./modes.ts";

export type Rarity = "normal" | "magico" | "raro";
export type MapItem = { id: string; tier: number; rarity: Rarity; mods: string[] };
export type OrbKey = "transmutacao" | "alquimia" | "caos" | "horda";
export type Atlas = { maps: MapItem[]; orbs: Record<OrbKey, number>; best: number; done: number };
export const MAX_TIER = 16, STASH = 40;
export const EMPTY_ATLAS: Atlas = { maps: [], orbs: { transmutacao: 0, alquimia: 0, caos: 0, horda: 0 }, best: 0, done: 0 };

/** Modificadores de mapa: cada um deixa o mapa mais perigoso e aumenta a quantidade de saque. */
export const MAP_MODS: { key: string; text: string; q: number; apply: (m: Mods) => Mods }[] = [
  { key: "vida", text: "Inimigos com +40% de vida", q: 12, apply: (m) => ({ ...m, foe: m.foe * 1.4 }) },
  { key: "furia", text: "Inimigos com +25% de ataque", q: 14, apply: (m) => ({ ...m, foeAtk: m.foeAtk * 1.25 }) },
  { key: "bruto", text: "Inimigos com +20% de vida e ataque", q: 18, apply: (m) => ({ ...m, foe: m.foe * 1.2, foeAtk: m.foeAtk * 1.2 }) },
  { key: "secura", text: "Curas valem 40% menos", q: 15, apply: (m) => ({ ...m, heal: m.heal * 0.6 }) },
  { key: "cego", text: "Sem esquiva neste mapa", q: 8, apply: (m) => ({ ...m, dodge: -100 }) },
  { key: "riqueza", text: "+60% de ouro (inimigos +15% de vida)", q: 10, apply: (m) => ({ ...m, gold: m.gold * 1.6, foe: m.foe * 1.15 }) },
  { key: "essencia", text: "+50% de essência (inimigos +15% de ataque)", q: 10, apply: (m) => ({ ...m, essence: m.essence * 1.5, foeAtk: m.foeAtk * 1.15 }) },
  { key: "elite", text: "Inimigos de elite: +60% de vida", q: 22, apply: (m) => ({ ...m, foe: m.foe * 1.6 }) },
  { key: "horda", text: "HORDA: o dobro de criaturas no mapa", q: 35, apply: (m) => ({ ...m, horde: (m.horde ?? 1) * 2 }) },
];
export const ORBS: Record<OrbKey, { icon: string; name: string; desc: string }> = {
  transmutacao: { icon: "🔵", name: "Orbe da Transmutação", desc: "Mapa normal vira mágico (1–2 modificadores)." },
  alquimia: { icon: "🟡", name: "Orbe da Alquimia", desc: "Mapa normal vira raro (3–4 modificadores)." },
  caos: { icon: "🟣", name: "Orbe do Caos", desc: "Sorteia de novo os modificadores de um mapa raro." },
  horda: { icon: "🔴", name: "Orbe da Horda", desc: "Adiciona HORDA a qualquer mapa: o dobro de criaturas e +35% de saque." },
};

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rollMods(r: () => number, n: number): string[] {
  const pool = MAP_MODS.map((m) => m.key).filter((k) => k !== "horda"), out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
export const mapQuantity = (m: MapItem) => m.mods.reduce((a, k) => a + (MAP_MODS.find((x) => x.key === k)?.q ?? 0), 0) + (m.rarity === "raro" ? 10 : 0);
/** Aplica os modificadores do mapa aos modificadores da run. */
export const applyMapMods = (base: Mods, m: MapItem): Mods => m.mods.reduce((acc, k) => MAP_MODS.find((x) => x.key === k)?.apply(acc) ?? acc, base);

/** Usa um orbe num mapa (o sorteio usa a semente dada). */
export function craft(m: MapItem, orb: OrbKey, seed: number): MapItem | string {
  const r = rng(seed ^ hash(m.id));
  if (orb === "transmutacao") { if (m.rarity !== "normal") return "A Transmutação só funciona em mapas normais."; return { ...m, rarity: "magico", mods: rollMods(r, 1 + Math.floor(r() * 2)) }; }
  if (orb === "alquimia") { if (m.rarity !== "normal") return "A Alquimia só funciona em mapas normais."; return { ...m, rarity: "raro", mods: rollMods(r, 3 + Math.floor(r() * 2)) }; }
  if (orb === "horda") { if (m.mods.includes("horda")) return "Este mapa já tem HORDA."; return { ...m, rarity: m.rarity === "normal" ? "magico" : m.rarity, mods: [...m.mods, "horda"] }; }
  if (m.rarity !== "raro") return "O Caos só funciona em mapas raros."; return { ...m, mods: [...rollMods(r, 3 + Math.floor(r() * 2)), ...(m.mods.includes("horda") ? ["horda"] : [])] };
}

/** Saque do chefe do mapa: mais mapas (às vezes de tier acima), orbes. A quantidade do mapa aumenta tudo. */
export function mapLoot(m: MapItem, seed: number): { maps: MapItem[]; orbs: Partial<Record<OrbKey, number>> } {
  const r = rng(seed ^ hash(m.id) ^ 0xa11a5), q = 1 + mapQuantity(m) / 100;
  const nMaps = Math.min(4, Math.floor((0.9 + r() * 0.9) * q)), maps: MapItem[] = [];
  for (let i = 0; i < nMaps; i++) {
    const up = r() < 0.35 * q ? 1 : 0, tier = Math.min(MAX_TIER, m.tier + up), rar: Rarity = r() < 0.15 ? "raro" : r() < 0.4 ? "magico" : "normal";
    const id = `m${(seed >>> 0).toString(36)}${i}`, base: MapItem = { id, tier, rarity: "normal", mods: [] };
    maps.push(rar === "normal" ? base : (craft(base, rar === "raro" ? "alquimia" : "transmutacao", seed + i) as MapItem));
  }
  const orbs: Partial<Record<OrbKey, number>> = {};
  const add = (k: OrbKey, n: number) => { if (n > 0) orbs[k] = (orbs[k] ?? 0) + n; };
  add("transmutacao", Math.floor(r() * 2 * q + 0.5)); add("alquimia", r() < 0.35 * q ? 1 : 0); add("caos", r() < 0.15 * q ? 1 : 0); add("horda", r() < 0.2 * q ? 1 : 0);
  return { maps, orbs };
}
/** Os 3 primeiros mapas, de presente, para começar o Atlas. */
export const starterMaps = (): MapItem[] => [1, 2, 3].map((i) => ({ id: `inicio${i}`, tier: 1, rarity: "normal", mods: [] }));
