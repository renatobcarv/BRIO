// Treino de atributos e loja de habilidades: Ouro vira poder permanente, com custo crescente.
import type { Stats } from "./dungeon";

export type TrainKey = "atk" | "def" | "hp" | "spd" | "crit";
export const TRAIN: { key: TrainKey; name: string; icon: string; per: number; unit: string; base: number; desc: string }[] = [
  { key: "atk", name: "Força", icon: "⚔️", per: 3, unit: "", base: 40, desc: "+3 de ataque por nível" },
  { key: "def", name: "Couraça", icon: "🛡️", per: 2, unit: "", base: 40, desc: "+2 de defesa por nível" },
  { key: "hp", name: "Fôlego", icon: "❤️", per: 15, unit: "", base: 35, desc: "+15 de vida máxima por nível" },
  { key: "spd", name: "Agilidade", icon: "💨", per: 2, unit: "", base: 35, desc: "+2 de velocidade por nível" },
  { key: "crit", name: "Precisão", icon: "🎯", per: 1, unit: "%", base: 60, desc: "+1% de chance de crítico por nível" },
];
export const TRAIN_MAX = 20;
export type Training = Partial<Record<TrainKey, number>>;
/** Custo para ir do nível `lv` ao seguinte. */
export const trainCost = (k: TrainKey, lv: number) => Math.round(TRAIN.find((t) => t.key === k)!.base * Math.pow(lv + 1, 1.5));
export function applyTraining(s: Stats, t: Training | undefined): Stats {
  const n = (k: TrainKey) => Math.max(0, Math.min(TRAIN_MAX, t?.[k] ?? 0));
  return { ...s, maxHp: s.maxHp + n("hp") * 15, atk: s.atk + n("atk") * 3, def: s.def + n("def") * 2, spd: s.spd + n("spd") * 2, crit: Math.min(0.6, s.crit + n("crit") / 100) };
}

/** Habilidades à venda: liberam antes da fase do mascote chegar lá. */
export const SKILL_PRICE: Record<string, number> = { investida: 250, rugido: 500, garras: 1000, sombra: 1800, lendario: 3500, regenerar: 600, toxina: 800, contra: 900, rajada: 1200, grito: 1500 };
