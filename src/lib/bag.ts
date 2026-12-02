// Mochila: itens de uso comprados com ouro e levados para a masmorra. Usar não gasta o turno.
export type BagKey = "pocao_g" | "bomba" | "elixir" | "ficha" | "antidoto";
export const BAG: { key: BagKey; icon: string; name: string; desc: string; price: number; max: number }[] = [
  { key: "pocao_g", icon: "🧴", name: "Poção Grande", desc: "Cura 50% da vida.", price: 120, max: 3 },
  { key: "bomba", icon: "💣", name: "Bomba de Fogo", desc: "Dano igual a 120% do seu ataque, ignora a defesa.", price: 100, max: 3 },
  { key: "elixir", icon: "🧪", name: "Elixir de Fúria", desc: "+30% de dano por 3 turnos.", price: 140, max: 2 },
  { key: "ficha", icon: "🎲", name: "Ficha da Sorte", desc: "+2 fichas para rolar o dado de novo.", price: 80, max: 3 },
  { key: "antidoto", icon: "🌿", name: "Antídoto", desc: "Tira sangramento e veneno e cura 10%.", price: 60, max: 3 },
];
export type Bag = Partial<Record<BagKey, number>>;
export const bagItem = (k: string) => BAG.find((b) => b.key === k);
/** Quanto de cada item vai para a masmorra (até o máximo por entrada). */
export const packFor = (inv: Bag): Bag => Object.fromEntries(BAG.map((b) => [b.key, Math.min(b.max, inv[b.key] ?? 0)]).filter(([, n]) => (n as number) > 0));
