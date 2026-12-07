// Modos e clima do dia nas masmorras: mudam a força dos inimigos e as recompensas. Puro (o servidor e a tela usam o mesmo).
export type Mode = "normal" | "heroico";
export type Mods = { foe: number; foeAtk: number; gold: number; essence: number; dodge: number; heal: number; label: string[]; helper?: string; bag?: Record<string, number>; meta?: string[]; horde?: number };
export const MODES: Record<Mode, { name: string; icon: string; desc: string; foe: number; gold: number; essence: number }> = {
  normal: { name: "Normal", icon: "⚔️", desc: "O andar como ele é.", foe: 1, gold: 1, essence: 1 },
  heroico: { name: "Heroico", icon: "💀", desc: "Inimigos +45% de vida e ataque. Ouro ×2, essência ×1,5 e item garantido no chefe.", foe: 1.45, gold: 2, essence: 1.5 },
};

/** Clima do dia: muda à meia-noite e vale para todas as masmorras. */
export const WEATHER = [
  { key: "lua", icon: "🌕", name: "Lua de Sangue", desc: "Inimigos +20% de ataque; ouro +50%.", foeAtk: 1.2, gold: 1.5 },
  { key: "nevoa", icon: "🌫️", name: "Névoa Densa", desc: "Seu mascote some na névoa: +12% de esquiva.", dodge: 12 },
  { key: "fartura", icon: "🍀", name: "Dia de Fartura", desc: "Ouro +30% e essência +30%.", gold: 1.3, essence: 1.3 },
  { key: "fonte", icon: "💧", name: "Águas Vivas", desc: "Toda cura vale 40% a mais.", heal: 1.4 },
  { key: "furia", icon: "🔥", name: "Fúria das Feras", desc: "Inimigos +25% de vida, mas essência ×1,6.", foe: 1.25, essence: 1.6 },
  { key: "calmaria", icon: "🌤️", name: "Calmaria", desc: "Inimigos −10% de vida e ataque. Bom dia para subir de andar.", foe: 0.9, foeAtk: 0.9 },
  { key: "eclipse", icon: "🌑", name: "Eclipse", desc: "Tudo mais perigoso (+15% inimigos) e tudo vale mais (ouro e essência +40%).", foe: 1.15, foeAtk: 1.15, gold: 1.4, essence: 1.4 },
] as const;
export function weatherOf(date: string) {
  let h = 0; for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return WEATHER[h % WEATHER.length];
}
export function modsFor(mode: Mode, date: string): Mods {
  const m = MODES[mode] ?? MODES.normal, w = weatherOf(date) as { foe?: number; foeAtk?: number; gold?: number; essence?: number; dodge?: number; heal?: number; name: string; icon: string };
  return { foe: m.foe * (w.foe ?? 1), foeAtk: m.foe * (w.foe ?? 1) * (w.foeAtk ?? 1), gold: m.gold * (w.gold ?? 1), essence: m.essence * (w.essence ?? 1), dodge: w.dodge ?? 0, heal: w.heal ?? 1,
    label: [...(mode === "heroico" ? [`${m.icon} ${m.name}`] : []), `${w.icon} ${w.name}`] };
}
export const NO_MODS: Mods = { foe: 1, foeAtk: 1, gold: 1, essence: 1, dodge: 0, heal: 1, label: [] };
