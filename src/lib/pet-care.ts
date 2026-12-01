// Cuidado do mascote: comida (comprada com Ouro) e humor (fome + a sua constância nos últimos dias). Puro e testável.

export type FoodKey = "petisco" | "banquete" | "racao";
export const FOODS: { key: FoodKey; name: string; icon: string; price: number; heal: number; desc: string; buff?: { atk?: number; gold?: number } }[] = [
  { key: "petisco", name: "Petisco", icon: "🍖", price: 40, heal: 0.3, desc: "Recupera 30% da vida." },
  { key: "banquete", name: "Banquete", icon: "🍗", price: 140, heal: 1, desc: "Vida cheia e +10% de ataque na próxima masmorra.", buff: { atk: 0.1 } },
  { key: "racao", name: "Ração de caçador", icon: "🥩", price: 90, heal: 0.15, desc: "Recupera 15% e +20% de Ouro na próxima masmorra.", buff: { gold: 0.2 } },
];
export type Care = { fedAt?: string | null; buff?: { atk?: number; gold?: number } | null; meals?: number };

/** Fome pelas horas desde a última refeição. */
export function hunger(fedAt: string | null | undefined, now = Date.now()) {
  const h = fedAt ? (now - Date.parse(fedAt)) / 36e5 : 999;
  return h < 12 ? { key: "saciado", label: "Saciado", pct: 1 } : h < 36 ? { key: "normal", label: "Com fome", pct: 0.55 } : { key: "faminto", label: "Faminto", pct: 0.15 };
}

export type Mood = { key: "radiante" | "feliz" | "normal" | "cansado" | "triste"; label: string; emoji: string; atk: number; line: string; color: string };
const MOODS: Record<Mood["key"], Omit<Mood, "key">> = {
  radiante: { label: "Radiante", emoji: "🤩", atk: 0.08, line: "Você está firme e ele sente. Pronto para caçar.", color: "#ffd60a" },
  feliz: { label: "Feliz", emoji: "😊", atk: 0.04, line: "Bem alimentado e orgulhoso de você.", color: "#30d158" },
  normal: { label: "Tranquilo", emoji: "🙂", atk: 0, line: "Esperando a próxima missão.", color: "#f5f5f7" },
  cansado: { label: "Cansado", emoji: "😩", atk: -0.04, line: "Precisa de comida e de ver você cumprindo o dia.", color: "#ff9f0a" },
  triste: { label: "Triste", emoji: "😢", atk: -0.08, line: "Faz dias que vocês não caçam juntos. Volte ao ritmo.", color: "#ff453a" },
};

/** Humor = fome + constância: dias com XP nos últimos 3 dias (o que você fez de verdade na vida). */
export function mood(care: Care, weekXp: { date: string; xp: number }[], now = Date.now()): Mood {
  const h = hunger(care.fedAt, now).key;
  const last3 = weekXp.slice(-3), active = last3.filter((d) => d.xp > 0).length, today = (weekXp.at(-1)?.xp ?? 0) > 0;
  let score = (h === "saciado" ? 2 : h === "normal" ? 1 : -1) + active + (today ? 1 : 0);
  if (active === 0) score -= 2;
  const key: Mood["key"] = score >= 6 ? "radiante" : score >= 4 ? "feliz" : score >= 2 ? "normal" : score >= 0 ? "cansado" : "triste";
  return { key, ...MOODS[key] };
}
