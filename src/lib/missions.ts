// Missões diárias de masmorra: 3 por dia (iguais para o dia), conferidas no servidor ao fim de cada entrada.
import type { State } from "./combat.ts";

export type Mission = { key: string; icon: string; text: string; gold: number; check: (s: State, x: { boss: boolean; heroic: boolean; abyss: boolean }) => boolean };
export const MISSIONS: Mission[] = [
  { key: "sem-pocao", icon: "🧪", text: "Vença um chefe sem usar a poção", gold: 120, check: (s, x) => s.win && x.boss && s.tally.potion === 0 },
  { key: "bichos", icon: "🐾", text: "Derrube 8 bichos numa só entrada", gold: 90, check: (s) => s.field.k >= 8 },
  { key: "d20", icon: "🎲", text: "Tire 20 no dado", gold: 80, check: (s) => s.tally.d20 >= 1 },
  { key: "jackpot", icon: "🎰", text: "Faça um vinte-e-um exato", gold: 150, check: (s) => s.tally.jackpot >= 1 },
  { key: "heroico", icon: "💀", text: "Vença um andar no Heroico", gold: 200, check: (s, x) => s.win && x.heroic },
  { key: "abismo", icon: "🕳️", text: "Vença uma profundidade do Abismo", gold: 160, check: (s, x) => x.abyss && s.cleared >= 3 },
  { key: "descobertas", icon: "✦", text: "Resolva 3 descobertas numa entrada", gold: 90, check: (s) => s.found >= 3 },
  { key: "intacto", icon: "❤️", text: "Termine uma masmorra com mais de 70% de vida", gold: 110, check: (s) => s.win && s.pet.hp > s.pet.max * 0.7 },
  { key: "golpes", icon: "⚔️", text: "Acerte 15 golpes numa entrada", gold: 70, check: (s) => s.tally.hits >= 15 },
];
export function missionsOf(date: string): Mission[] {
  let h = 0; for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  const pool = [...MISSIONS], out: Mission[] = [];
  while (out.length < 3) { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
  return out;
}
