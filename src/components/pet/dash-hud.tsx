"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DashApi, DashHud } from "@/game/dungeon-dash";

/** Barra de vida grande com "rastro" do dano (estilo jogo de luta). */
export function BigHp({ hp, max, name }: { hp: number; max: number; name: string }) {
  const [ghost, setGhost] = useState(hp), [hit, setHit] = useState(0), prev = useRef(hp);
  useEffect(() => {
    if (hp < prev.current) setHit((n) => n + 1);
    prev.current = hp;
    const t = setTimeout(() => setGhost(hp), 450); return () => clearTimeout(t);
  }, [hp]);
  const pct = Math.max(0, (hp / max) * 100), g = Math.max(pct, (ghost / max) * 100), low = pct < 30;
  return (
    <motion.div key={hit} animate={hit ? { x: [0, -5, 5, -3, 0] } : {}} transition={{ duration: 0.25 }} className="w-full">
      <div className="flex items-end justify-between text-[11px]"><span className="font-bold">❤ {name}</span><span className="font-mono text-[13px] font-bold">{hp.toLocaleString("pt-BR")} <span className="text-white/45">/ {max.toLocaleString("pt-BR")}</span></span></div>
      <div className="relative mt-1 h-3.5 overflow-hidden rounded-[4px] border border-black/60 bg-black/60 shadow-[inset_0_2px_4px_#000]">
        <motion.i className="absolute inset-y-0 left-0 block bg-[#ffd60a]" animate={{ width: `${g}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
        <motion.i className="absolute inset-y-0 left-0 block" animate={{ width: `${pct}%`, backgroundColor: low ? "#ff453a" : "#30d158" }} transition={{ duration: 0.12 }} />
        <i className="absolute inset-x-0 top-0 block h-1/2 bg-white/15" />
        {hit > 0 && <motion.i key={`f${hit}`} className="absolute inset-0 block bg-white" initial={{ opacity: 0.8 }} animate={{ opacity: 0 }} transition={{ duration: 0.2 }} />}
      </div>
    </motion.div>
  );
}

const ICON: Record<string, string> = { investida: "💨", nova: "💥", projeteis: "✦", laminas: "🗡️", raio: "⚡" };

/** Recarga da habilidade do espaço (círculo que enche) e contador de combo. */
export function SkillAndCombo({ dash, onCast }: { dash: React.RefObject<DashApi | null>; onCast: () => void }) {
  const [h, setH] = useState<DashHud>({ cd: 1, combo: 0, kills: 0, best: 0, skill: "investida" });
  useEffect(() => { const id = setInterval(() => { const v = dash.current?.hud(); if (v) setH(v); }, 80); return () => clearInterval(id); }, [dash]);
  const ready = h.cd >= 0.999, C = 2 * Math.PI * 30;
  return (
    <>
      <AnimatePresence>{h.combo >= 3 && (
        <motion.div key="combo" className="pointer-events-none absolute right-4 top-24 z-20 text-right" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0, x: 20 }}>
          <motion.p key={h.combo} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="font-display text-4xl leading-none drop-shadow-[0_0_12px_#ffb21e]" style={{ color: h.combo >= 30 ? "#ff453a" : h.combo >= 15 ? "#ffd60a" : "#fff" }}>{h.combo}</motion.p>
          <p className="text-[10px] font-bold tracking-[.3em] text-[#ffb21e]">COMBO</p>
        </motion.div>)}</AnimatePresence>
      <p className="pointer-events-none absolute right-4 top-16 z-20 font-mono text-[11px] text-white/60">☠ {h.kills}</p>
      <button aria-label="Usar habilidade" onPointerDown={(e) => { e.preventDefault(); onCast(); }}
        className="absolute bottom-6 right-5 z-20 grid h-[76px] w-[76px] place-items-center rounded-full bg-black/60 backdrop-blur active:scale-90">
        <svg viewBox="0 0 68 68" className="absolute inset-0 h-full w-full -rotate-90"><circle cx="34" cy="34" r="30" fill="none" stroke="#ffffff22" strokeWidth="5" />
          <circle cx="34" cy="34" r="30" fill="none" stroke={ready ? "#ffd60a" : "#64d2ff"} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - h.cd)} /></svg>
        <motion.span animate={ready ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={{ repeat: ready ? Infinity : 0, duration: 0.9 }} className={`text-3xl ${ready ? "" : "opacity-40 grayscale"}`}>{ICON[h.skill] ?? "💨"}</motion.span>
      </button>
    </>
  );
}
