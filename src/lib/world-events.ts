/** Eventos semanais: aumentam a chance de ovos de mascotes exclusivos e de relíquias que não saem em nenhum outro lugar. */
export type WorldEvent = { key: string; name: string; icon: string; desc: string; egg: number; relic: number; pet: string; relics: string[] };

export const EVENTS: WorldEvent[] = [
  { key: "eclipse", name: "Eclipse dos Ovos", icon: "🥚", desc: "Ovos raros aparecem 5× mais nos chefes vencidos.", egg: 5, relic: 1, pet: "lobo-dourado", relics: ["reliquia-aurora", "reliquia-eclipse"] },
  { key: "reliquias", name: "Festival das Relíquias", icon: "💎", desc: "Relíquias lendárias caem 5× mais.", egg: 1, relic: 5, pet: "pantera-rubi", relics: ["reliquia-pacto", "reliquia-mare"] },
  { key: "cacada", name: "Caçada Dourada", icon: "🏹", desc: "Ovos e relíquias 2,5× mais. Tudo brilha.", egg: 2.5, relic: 2.5, pet: "leao-branco", relics: ["reliquia-coroa", "reliquia-ancora"] },
  { key: "ceu", name: "Noite Celeste", icon: "🌌", desc: "O Dragão Celeste desperta: ovos 4×, relíquias 2×.", egg: 4, relic: 2, pet: "dragao-celeste", relics: ["reliquia-aurora", "reliquia-mare"] },
];

/** Semana ISO simples (segunda a domingo) a partir de uma data YYYY-MM-DD. */
export function weekIndex(iso: string) { const t = Date.parse(iso + "T12:00:00Z"); return Math.floor((t / 864e5 + 3) / 7); }
export function currentEvent(iso: string) {
  const w = weekIndex(iso), ev = EVENTS[((w % EVENTS.length) + EVENTS.length) % EVENTS.length];
  const day = (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7;
  return { ...ev, daysLeft: 7 - day };
}

/** Chances base por vitória (em %). Heroico e Abismo fundo dobram. */
export const BASE_EGG = 1.5, BASE_RELIC = 2;
export function rareChances(iso: string, hard: boolean) {
  const ev = currentEvent(iso), m = hard ? 2 : 1;
  return { egg: Math.min(40, BASE_EGG * ev.egg * m), relic: Math.min(50, BASE_RELIC * ev.relic * m), ev };
}
