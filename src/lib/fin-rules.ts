// Regras de categorização: "se a descrição contém X, a categoria é Y". Valem para extrato, Open Finance e lançamentos antigos.
export type FinRule = { match: string; category: string; kind?: "receita" | "fixo" | "variavel" };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/** Primeira regra que casa (a mais específica vence: regras mais longas primeiro). */
export function applyRules(name: string, rules: FinRule[] = []): FinRule | null {
  const n = norm(name);
  return [...rules].filter((r) => r.match.trim().length >= 2).sort((a, b) => b.match.length - a.match.length).find((r) => n.includes(norm(r.match))) ?? null;
}

/** Sugere o trecho da descrição para virar regra: tira números, datas e códigos ("UBER *TRIP 1234" → "uber"). */
export function ruleKey(name: string) {
  const words = norm(name).replace(/[*#/\\.\-_:]+/g, " ").split(" ").filter((w) => w.length > 1 && !/\d/.test(w) && !["pix", "enviado", "recebido", "transferencia", "compra", "pag", "pagto", "debito", "credito", "transf", "ted", "doc", "de", "da", "do", "em", "no", "na"].includes(w));
  return words.slice(0, 2).join(" ") || norm(name).slice(0, 20);
}

/** Adiciona ou substitui a regra do mesmo trecho. */
export function upsertRule(rules: FinRule[], r: FinRule): FinRule[] {
  const key = norm(r.match);
  return [...rules.filter((x) => norm(x.match) !== key), { ...r, match: r.match.trim() }].slice(-300);
}
