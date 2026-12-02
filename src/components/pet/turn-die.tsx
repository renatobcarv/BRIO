"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { dieLabel, dieMult } from "@/lib/combat";
import { SkillArt } from "./skill-art";

/** Dado do turno (d20): rola na tela antes da sua escolha. Toque nele para gastar uma ficha e rolar de novo. */
export function TurnDie({ v, rollId, rerolls, disabled, onReroll }: { v: number; rollId: number; rerolls: number; disabled: boolean; onReroll: () => void }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(v), [spinning, setSpinning] = useState(false);
  useEffect(() => {
    if (reduce) { setShown(v); return; }
    setSpinning(true); let n = 0;
    const t = setInterval(() => { setShown(1 + Math.floor(Math.random() * 20)); if (++n > 9) { clearInterval(t); setShown(v); setSpinning(false); } }, 55);
    return () => clearInterval(t);
  }, [rollId, v, reduce]);
  const m = dieMult(shown), c = spinning ? "#ffffff" : shown >= 20 ? "#ffd60a" : shown >= 15 ? "#30d158" : shown <= 1 ? "#ff453a" : shown <= 7 ? "#ff9f0a" : "#f5f5f7";
  return (
    <div className="mb-2 flex items-center justify-center gap-3">
      <motion.button type="button" aria-label={`Dado do turno: ${v}. ${rerolls ? "Toque para rolar de novo" : "Sem fichas"}`} disabled={disabled || rerolls <= 0 || spinning} onClick={onReroll}
        key={rollId} initial={reduce ? false : { rotate: -200, scale: 0.4, y: -30 }} animate={{ rotate: 0, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
        whileTap={{ scale: 0.9, rotate: 25 }} className="relative grid h-16 w-16 place-items-center disabled:cursor-default">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full drop-shadow-[0_0_12px_rgba(0,0,0,.8)]" aria-hidden>
          <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#121216" stroke={c} strokeWidth="4" />
          <polygon points="50,22 77,66 23,66" fill="none" stroke={c} strokeOpacity=".35" strokeWidth="2" />
          <path d="M50 3 50 22M93 27 77 66M7 27 23 66M50 97 77 66M50 97 23 66M93 73 77 66M7 73 23 66" stroke={c} strokeOpacity=".25" strokeWidth="2" />
        </svg>
        <SkillArt pixel res={24} skill="dado" icon="🎲" className="absolute inset-2 opacity-80" />
        <span className="relative rounded-md bg-black/75 px-1.5 font-display text-2xl" style={{ color: c, textShadow: shown >= 20 && !spinning ? `0 0 14px ${c}` : undefined }}>{shown}</span>
      </motion.button>
      <div className="text-left">
        <p className="text-[13px] font-bold" style={{ color: c }}>{spinning ? "Rolando…" : dieLabel(shown)}</p>
        <p className="text-[11px] text-white/55">{spinning ? " " : m === 0 ? "Ataques erram neste turno" : `Golpes e defesa ×${m}`}</p>
        <p className="text-[11px] text-white/40">🎲 Rolar de novo: {rerolls} ficha{rerolls === 1 ? "" : "s"} · toque no dado</p>
      </div>
    </div>);
}
