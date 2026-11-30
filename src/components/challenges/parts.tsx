"use client";
import { useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { setChallengeCount } from "@/app/(app)/desafios/actions";
import { useXp } from "@/components/game/xp";
import { CATS, DAY_XP, def, scaled, status, surprise, tierOf, type Active, type ChallengeDef } from "@/lib/challenges";

const spring = { type: "spring", stiffness: 300, damping: 28 } as const;
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("pt-BR") : n.toFixed(2).replace(/0+$/, "").replace(".", ","));

/** Medalha do nível: escudo com o número de dias e a cor do metal. */
export function Medal({ days, size = 56, locked = false, glow = true }: { days: number; size?: number; locked?: boolean; glow?: boolean }) {
  const t = tierOf(days), c = locked ? "#3a3a3c" : t.color;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 48 56" aria-label={`Medalha ${t.name}`} style={glow && !locked ? { filter: `drop-shadow(0 0 8px ${c}88)` } : undefined}>
      <defs><linearGradient id={`md${days}${locked ? "l" : ""}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={locked ? 0.05 : 0.7} /><stop offset=".45" stopColor={c} /><stop offset="1" stopColor={c} stopOpacity=".6" /></linearGradient></defs>
      <path d="M14 0h20l-4 14H18z" fill={locked ? "#2c2c2e" : `${c}aa`} />
      <circle cx="24" cy="34" r="20" fill={`url(#md${days}${locked ? "l" : ""})`} stroke={locked ? "#48484a" : "#fff"} strokeOpacity=".5" />
      <circle cx="24" cy="34" r="15" fill="none" stroke="#000" strokeOpacity=".25" strokeDasharray="2 2" />
      <text x="24" y="39" textAnchor="middle" fontSize="14" fontWeight="800" fill={locked ? "#636366" : "#1a0d00"} fontFamily="system-ui">{locked ? "🔒" : days}</text>
    </svg>
  );
}

/** O que falta hoje num desafio ativo, com registro rápido. Usado na aba e na Missão diária. */
export function ChallengeToday({ a: a0, today, compact = false, custom = [] }: { a: Active; today: string; compact?: boolean; custom?: ChallengeDef[] }) {
  const c = def(a0.id, custom)!, color = CATS[c.cat].color;
  const [a, setA] = useState(a0);
  const [, start] = useTransition();
  const { gain } = useXp();
  const [bonus, setBonus] = useState<number | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const st = status(a, today, custom);
  const set = (key: string, v: number) => {
    const before = st.todayDone;
    const next = { ...a, log: { ...a.log, [today]: { ...(a.log[today] ?? {}), [key]: Math.max(0, v) } } };
    setA(next);
    const after = status(next, today, custom).todayDone;
    const s = surprise(a.id, today);
    if (!before && after) { gain(DAY_XP + s, `${c.name}: dia cumprido`, color); setBonus(s); setTimeout(() => setBonus(null), 2600); }
    if (before && !after) gain(-(DAY_XP + s));
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => start(async () => { await setChallengeCount(a.id, key, Math.max(0, v)); }), 450);
  };
  if (st.rest) return (
    <div className="rounded-[8px] border border-white/[.08] bg-white/[.02] px-3 py-3 text-[13.5px]">
      {compact && <b className="mr-1.5 text-[11px]" style={{ color }}>{c.name}</b>}Hoje é <b style={{ color }}>dia de descanso</b>. Recupere: dormir bem, comer e alongar também é treino.
    </div>);
  return (
    <div className="relative">
      {!compact && <p className="label !text-[9px] mb-2" style={{ color }}>Hoje · dia {st.day} de {a.days}</p>}
      <ul className="grid gap-px bg-white/[.06] border border-white/[.06]">
        {c.items.map((raw) => {
          const it = scaled(raw, a.days), v = a.log[today]?.[it.key] ?? 0, done = v >= it.target, pct = Math.min(1, v / it.target);
          return (
            <li key={it.key} className="relative bg-[#080808] px-3 py-2 overflow-hidden">
              <motion.span aria-hidden className="absolute inset-y-0 left-0" style={{ background: `${color}1a` }} initial={false} animate={{ width: `${pct * 100}%` }} transition={spring} />
              <div className="relative flex items-center gap-3 min-h-[38px]">
                {it.check ? (
                  <motion.button whileTap={{ scale: 0.85 }} onClick={() => set(it.key, done ? 0 : 1)} aria-pressed={done} aria-label={it.label} className="grid h-7 w-7 shrink-0 place-items-center border" style={{ borderColor: done ? color : "rgba(255,255,255,.3)", background: done ? color : "transparent" }}>
                    <AnimatePresence>{done && <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></motion.svg>}</AnimatePresence>
                  </motion.button>
                ) : (
                  <span className="grid h-6 w-6 shrink-0 place-items-center border" style={{ borderColor: done ? color : "rgba(255,255,255,.25)", background: done ? color : "transparent" }}>
                    {done && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className={`text-[14px] leading-snug ${done ? "text-[#6b6b70] line-through decoration-1" : "text-[#f5f5f7]"}`}>{compact ? <><span style={{ color }} className="text-[11px] font-semibold mr-1.5">{c.name}</span>{it.label}</> : it.label}</p>
                  {!it.check && <p className="num text-[11px] text-white/50">{fmt(v)} / {fmt(it.target)} {it.unit}</p>}
                </div>
                {!it.check && <>
                  <motion.button whileTap={{ scale: 0.9 }} aria-label={`Menos ${it.label}`} className="h-10 w-10 border border-white/12 text-lg" onClick={() => set(it.key, +(v - it.step).toFixed(2))}>−</motion.button>
                  <motion.button whileTap={{ scale: 0.9 }} aria-label={`Mais ${fmt(it.step)} ${it.unit} de ${it.label}`} className="h-10 min-w-14 px-2 border text-[13px] font-semibold" style={{ borderColor: `${color}88`, color }} onClick={() => set(it.key, +(v + it.step).toFixed(2))}>+{fmt(it.step)}</motion.button>
                </>}
              </div>
            </li>
          );
        })}
      </ul>
      <AnimatePresence>
        {bonus != null && (
          <motion.div className="absolute -top-3 right-2 rounded-full px-3 py-1 text-[12px] font-bold text-[#1a0d00]" style={{ background: `linear-gradient(135deg,#ffd28a,${color})`, boxShadow: `0 6px 20px -6px ${color}` }}
            initial={{ y: 10, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -10, opacity: 0 }} transition={spring}>
            🎁 Bônus surpresa +{bonus} XP
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
