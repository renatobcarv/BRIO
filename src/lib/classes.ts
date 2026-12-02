// Classes do mascote: ganhas no sorteio (com bilhetes das missões ou ouro). Cada uma muda o jeito de lutar.
import type { Stats } from "./dungeon.ts";

export type ClassKey = "cacador" | "guardiao" | "berserker" | "alquimista" | "sombra" | "apostador" | "domador";
export const CLASSES: { key: ClassKey; icon: string; name: string; desc: string; rarity: "comum" | "raro" | "epico"; apply: (s: Stats) => Stats }[] = [
  { key: "cacador", icon: "🏹", name: "Caçador", desc: "+10% de ataque e +5% de crítico.", rarity: "comum", apply: (s) => ({ ...s, atk: Math.round(s.atk * 1.1), crit: Math.min(0.6, s.crit + 0.05) }) },
  { key: "guardiao", icon: "🛡️", name: "Guardião", desc: "+25% de defesa e +10% de vida.", rarity: "comum", apply: (s) => ({ ...s, def: Math.round(s.def * 1.25), maxHp: Math.round(s.maxHp * 1.1) }) },
  { key: "alquimista", icon: "⚗️", name: "Alquimista", desc: "Regenera 4 de vida por turno e +5% de roubo de vida.", rarity: "raro", apply: (s) => ({ ...s, regen: (s.regen ?? 0) + 4, vamp: (s.vamp ?? 0) + 5 }) },
  { key: "sombra", icon: "🌑", name: "Sombra", desc: "+12% de esquiva e +4 de velocidade.", rarity: "raro", apply: (s) => ({ ...s, dodge: (s.dodge ?? 0) + 12, spd: s.spd + 4 }) },
  { key: "berserker", icon: "🪓", name: "Berserker", desc: "+25% de ataque, mas −10% de vida.", rarity: "raro", apply: (s) => ({ ...s, atk: Math.round(s.atk * 1.25), maxHp: Math.round(s.maxHp * 0.9) }) },
  { key: "apostador", icon: "🎰", name: "Apostador", desc: "+10% de crítico e +15% de espinhos: a sorte castiga quem te bate.", rarity: "epico", apply: (s) => ({ ...s, crit: Math.min(0.6, s.crit + 0.1), thorns: (s.thorns ?? 0) + 15 }) },
  { key: "domador", icon: "🐺", name: "Domador", desc: "+15% de tudo um pouco: vida, ataque e defesa.", rarity: "epico", apply: (s) => ({ ...s, maxHp: Math.round(s.maxHp * 1.15), atk: Math.round(s.atk * 1.15), def: Math.round(s.def * 1.15) }) },
];
export const CLASS_WEIGHT = { comum: 50, raro: 30, epico: 12 } as const;
export const SPIN_GOLD = 400;
export type ClassState = { owned: ClassKey[]; active: ClassKey | null; tickets: number };
export const applyClass = (s: Stats, c: ClassKey | null | undefined) => (c ? CLASSES.find((x) => x.key === c)?.apply(s) ?? s : s);
/** Sorteio: só classes que você ainda não tem; ponderado pela raridade. */
export function drawClass(owned: ClassKey[], r: number): ClassKey | null {
  const pool = CLASSES.filter((c) => !owned.includes(c.key)); if (!pool.length) return null;
  const total = pool.reduce((a, c) => a + CLASS_WEIGHT[c.rarity], 0); let x = r * total;
  for (const c of pool) { x -= CLASS_WEIGHT[c.rarity]; if (x < 0) return c.key; }
  return pool[pool.length - 1].key;
}
