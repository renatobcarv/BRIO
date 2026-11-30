// Desafio de dias limpos: meta com prazo, compromisso diário, botão de emergência e diagnóstico das recaídas.
// Tudo fica em settings.prefs.clean (sem tabela nova). Lógica pura, testável.

export const GOALS = [7, 30, 90, 365] as const;
export type Goal = (typeof GOALS)[number];
export const TRIGGERS = ["Tédio", "Solidão", "Estresse", "Cansaço", "Celular na cama", "Redes sociais", "Ansiedade", "Outro"] as const;
export const PLACES = ["Quarto", "Banheiro", "Sala", "Fora de casa"] as const;

export type Diagnosis = { date: string; hour: number; trigger: string; place: string };
export type CleanPrefs = {
  goal?: Goal; why?: string; plan?: string;
  pledges?: string[];                 // dias em que fez o compromisso da manhã
  urges?: { date: string; won: boolean }[]; // usos do botão de emergência
  log?: Diagnosis[];                  // diagnóstico das recaídas
};

/** Quanto tempo dura uma onda de vontade no botão de emergência (segundos). */
export const URGE_SECONDS = 600;
export const PLEDGE_XP = 10, URGE_XP = 25;

/** Progresso rumo à meta (0–1) e quanto falta. Sem meta, usa o próximo degrau. */
export function goalProgress(count: number, goal?: Goal) {
  const g = goal ?? GOALS.find((x) => x > count) ?? 365;
  const pct = Math.max(0, Math.min(1, count / g));
  return { goal: g, pct, left: Math.max(0, g - count), done: count >= g, next: GOALS.find((x) => x > g) ?? null };
}

/** Guarda listas curtas: só o recente interessa e prefs não pode crescer sem fim. */
export const keep = <T,>(xs: T[], n = 120) => xs.slice(-n);

/** Padrão das recaídas: gatilho, lugar e faixa horária mais frequentes. */
export function pattern(log: Diagnosis[]) {
  if (log.length === 0) return null;
  const top = (xs: string[]) => { const m = new Map<string, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0] as [string, number]; };
  const band = (h: number) => (h < 6 ? "madrugada" : h < 12 ? "manhã" : h < 18 ? "tarde" : "noite");
  const t = top(log.map((l) => l.trigger)), p = top(log.map((l) => l.place)), b = top(log.map((l) => band(l.hour)));
  return { trigger: t[0], place: p[0], band: b[0], total: log.length };
}

/** XP extra do desafio por dia (compromisso + ondas vencidas), para o motor de jogo. */
export function challengeXp(c: CleanPrefs) {
  const by = new Map<string, number>();
  for (const d of c.pledges ?? []) by.set(d, (by.get(d) ?? 0) + PLEDGE_XP);
  for (const u of c.urges ?? []) if (u.won) by.set(u.date, (by.get(u.date) ?? 0) + URGE_XP);
  return [...by].map(([date, xp]) => ({ date, xp: Math.min(xp, PLEDGE_XP + URGE_XP * 3) }));
}
