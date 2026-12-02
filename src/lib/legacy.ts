// Legado (metaprogressão entre runs): Prata ganha nas runs, missões que liberam bônus permanentes na loja.
import type { State } from "./combat.ts";

export type LegacyStats = { runs: number; bosses: number; chests: number; greed: number; jackpot: number; maxLv: number; clutch: number; maxDepth: number };
export type Legacy = { silver: number; stats: LegacyStats; owned: string[] };
export const EMPTY_LEGACY: Legacy = { silver: 0, owned: [], stats: { runs: 0, bosses: 0, chests: 0, greed: 0, jackpot: 0, maxLv: 0, clutch: 0, maxDepth: 0 } };

export type Perk = { key: string; icon: string; name: string; desc: string; price: number; quest: string; hidden?: boolean; done: (l: Legacy) => boolean; prog: (l: Legacy) => [number, number] };
export const PERKS: Perk[] = [
  { key: "xp+", icon: "📘", name: "Sabedoria da Trilha", desc: "+25% de XP em todas as runs.", price: 30, quest: "Chegue ao nível 5 numa run", done: (l) => l.stats.maxLv >= 5, prog: (l) => [l.stats.maxLv, 5] },
  { key: "ficha+", icon: "🎲", name: "Dado Viciado", desc: "Começa cada run com +1 ficha de dado.", price: 30, quest: "Faça 3 vinte-e-um exatos", done: (l) => l.stats.jackpot >= 3, prog: (l) => [l.stats.jackpot, 3] },
  { key: "bau-", icon: "🗝️", name: "Chave Mestra", desc: "Baús 15% mais baratos.", price: 40, quest: "Abra 10 baús", done: (l) => l.stats.chests >= 10, prog: (l) => [l.stats.chests, 10] },
  { key: "ganancia+", icon: "💰", name: "Pacto Dourado", desc: "Santuários de ganância dão +50% de ouro.", price: 40, quest: "Use 5 santuários de ganância", done: (l) => l.stats.greed >= 5, prog: (l) => [l.stats.greed, 5] },
  { key: "nivel2", icon: "⚡", name: "Começo Forte", desc: "Começa cada run com uma escolha de bônus.", price: 60, quest: "Vença 10 chefes", done: (l) => l.stats.bosses >= 10, prog: (l) => [l.stats.bosses, 10] },
  { key: "ultimo", icon: "🕯️", name: "Último Suspiro", desc: "Uma vez por run, sobrevive a um golpe fatal com 1 de vida.", price: 80, quest: "Vença um chefe com menos de 10% de vida", hidden: true, done: (l) => l.stats.clutch >= 1, prog: (l) => [l.stats.clutch, 1] },
  { key: "escolha4", icon: "🃏", name: "Slot Extra", desc: "4 opções em cada escolha de bônus (em vez de 3).", price: 100, quest: "Complete 4 missões do Legado", done: (l) => PERKS.filter((p) => p.key !== "escolha4" && p.done(l)).length >= 4, prog: (l) => [PERKS.filter((p) => p.key !== "escolha4" && p.done(l)).length, 4] },
];

/** Prata ganha numa run: salas vencidas, chefes e níveis. */
export const silverOf = (s: State) => s.cleared + s.tally.bosses * 3 + (s.run.lv - 1) * 2;
/** Soma o que a run fez às estatísticas do Legado. */
export function addRun(l: Legacy, s: State, depth: number): Legacy {
  const st = l.stats;
  return { ...l, silver: l.silver + silverOf(s), stats: { runs: st.runs + 1, bosses: st.bosses + s.tally.bosses, chests: st.chests + s.run.chests, greed: st.greed + s.run.greed,
    jackpot: st.jackpot + s.tally.jackpot, maxLv: Math.max(st.maxLv, s.run.lv), clutch: st.clutch + s.tally.clutch, maxDepth: Math.max(st.maxDepth, depth) } };
}
