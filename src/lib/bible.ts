export const BOOKS: [string, number][] = [
  ["Gênesis", 50], ["Êxodo", 40], ["Levítico", 27], ["Números", 36], ["Deuteronômio", 34], ["Josué", 24], ["Juízes", 21], ["Rute", 4],
  ["1 Samuel", 31], ["2 Samuel", 24], ["1 Reis", 22], ["2 Reis", 25], ["1 Crônicas", 29], ["2 Crônicas", 36], ["Esdras", 10], ["Neemias", 13],
  ["Ester", 10], ["Jó", 42], ["Salmos", 150], ["Provérbios", 31], ["Eclesiastes", 12], ["Cântico de Salomão", 8], ["Isaías", 66], ["Jeremias", 52],
  ["Lamentações", 5], ["Ezequiel", 48], ["Daniel", 12], ["Oseias", 14], ["Joel", 3], ["Amós", 9], ["Obadias", 1], ["Jonas", 4],
  ["Miqueias", 7], ["Naum", 3], ["Habacuque", 3], ["Sofonias", 3], ["Ageu", 2], ["Zacarias", 14], ["Malaquias", 4],
  ["Mateus", 28], ["Marcos", 16], ["Lucas", 24], ["João", 21], ["Atos", 28], ["Romanos", 16], ["1 Coríntios", 16], ["2 Coríntios", 13],
  ["Gálatas", 6], ["Efésios", 6], ["Filipenses", 4], ["Colossenses", 4], ["1 Tessalonicenses", 5], ["2 Tessalonicenses", 3], ["1 Timóteo", 6],
  ["2 Timóteo", 4], ["Tito", 3], ["Filêmon", 1], ["Hebreus", 13], ["Tiago", 5], ["1 Pedro", 5], ["2 Pedro", 3], ["1 João", 5], ["2 João", 1],
  ["3 João", 1], ["Judas", 1], ["Apocalipse", 22],
];
export const TOTAL_CHAPTERS = BOOKS.reduce((a, [, c]) => a + c, 0); // 1189

/** Próximo capítulo a ler: o seguinte ao último lido (por data); sem histórico, Gênesis 1. */
export function nextChapter(read: { book: number; chapter: number; date_read?: string | null }[]): { b: number; c: number } | null {
  const set = new Set(read.map((r) => `${r.book}:${r.chapter}`));
  const last = [...read].sort((a, b) => (b.date_read ?? "").localeCompare(a.date_read ?? "") || b.book - a.book || b.chapter - a.chapter)[0];
  let b = last ? last.book : 1, c = last ? last.chapter + 1 : 1;
  for (let guard = 0; guard < TOTAL_CHAPTERS; guard++) {
    if (c > BOOKS[b - 1][1]) { b = b === 66 ? 1 : b + 1; c = 1; }
    if (!set.has(`${b}:${c}`)) return { b, c };
    c++;
  }
  return null;
}

/** Plano de leitura: quantos capítulos hoje para terminar no prazo, e se está em dia. */
export type BiblePlan = { days: number; start: string; base: number };
export function planStatus(plan: BiblePlan, readTotal: number, today: string) {
  const elapsed = Math.max(0, Math.round((Date.parse(today + "T12:00:00Z") - Date.parse(plan.start + "T12:00:00Z")) / 864e5)) + 1;
  const goal = TOTAL_CHAPTERS - plan.base, perDay = goal / plan.days;
  const expected = Math.min(goal, Math.ceil(perDay * elapsed)), done = Math.max(0, readTotal - plan.base);
  const left = Math.max(1, plan.days - elapsed + 1), remaining = Math.max(0, goal - done);
  return { elapsed, perDay, expected, done, diff: done - expected, todayTarget: Math.max(1, Math.ceil(remaining / left)), daysLeft: plan.days - elapsed, pct: goal ? done / goal : 1 };
}
