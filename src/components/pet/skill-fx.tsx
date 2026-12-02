"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ActKey } from "@/lib/combat";

// Animação de cada habilidade na arena. Lado do mascote à esquerda (25%), inimigo à direita (75%).
const PET = "25%", FOE = "75%";
type Spec = { at: string; kind: "slash" | "multi" | "ring" | "shield" | "spark" | "bubbles" | "flash" | "lunge" | "aura" | "shadow"; color: string; label: string };
const FX: Record<ActKey, Spec> = {
  atacar: { at: FOE, kind: "slash", color: "#ffffff", label: "" },
  investida: { at: FOE, kind: "lunge", color: "#ffb21e", label: "INVESTIDA" },
  garras: { at: FOE, kind: "multi", color: "#ff453a", label: "GARRAS" },
  rajada: { at: FOE, kind: "multi", color: "#ffd60a", label: "RAJADA" },
  rugido: { at: FOE, kind: "ring", color: "#ffb21e", label: "RUGIDO" },
  sombra: { at: PET, kind: "shadow", color: "#8e7bff", label: "SOMBRA" },
  lendario: { at: FOE, kind: "flash", color: "#ffe9a8", label: "GOLPE LENDÁRIO" },
  defender: { at: PET, kind: "shield", color: "#78aaff", label: "DEFESA" },
  contra: { at: PET, kind: "shield", color: "#64d2ff", label: "CONTRA-ATAQUE" },
  pocao: { at: PET, kind: "spark", color: "#30d158", label: "POÇÃO" },
  regenerar: { at: PET, kind: "spark", color: "#7ee787", label: "REGENERAR" },
  toxina: { at: FOE, kind: "bubbles", color: "#5fd35f", label: "TOXINA" },
  grito: { at: PET, kind: "aura", color: "#ff6a00", label: "GRITO DE GUERRA" },
  cobrar: { at: FOE, kind: "flash", color: "#ffd60a", label: "APOSTA!" },
};

export function SkillFx({ fx }: { fx: { a: ActKey; id: number } | null }) {
  const reduce = useReducedMotion();
  const sp = fx ? FX[fx.a] : null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <AnimatePresence>
        {fx && sp && (
          <motion.div key={fx.id} className="absolute top-[42%] h-0 w-0" style={{ left: sp.at }} initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
            {!reduce && <Body sp={sp} />}
            {sp.label && <motion.span className="absolute left-1/2 top-[-110px] -translate-x-1/2 whitespace-nowrap font-display text-xl tracking-wider drop-shadow-[0_2px_8px_#000]" style={{ color: sp.color }}
              initial={{ y: 10, opacity: 0, scale: 0.8 }} animate={{ y: [10, 0, -6], opacity: [0, 1, 0], scale: 1 }} transition={{ duration: 0.9 }}>{sp.label}</motion.span>}
          </motion.div>)}
      </AnimatePresence>
      {fx?.a === "lendario" && !reduce && <motion.div key={`f${fx.id}`} className="absolute inset-0 bg-[#fff6d8]" initial={{ opacity: 0.8 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />}
    </div>);
}

function Body({ sp }: { sp: Spec }) {
  const c = sp.color, T = { duration: 0.45, ease: "easeOut" as const };
  const slash = (rot: number, delay = 0, w = 170) => (
    <motion.span className="absolute left-0 top-0 h-[5px] origin-left rounded-full" style={{ width: w, background: `linear-gradient(90deg, transparent, ${c}, transparent)`, boxShadow: `0 0 14px ${c}`, rotate: rot, x: -w / 2, y: -2 }}
      initial={{ scaleX: 0, opacity: 1 }} animate={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }} transition={{ ...T, delay }} />);
  switch (sp.kind) {
    case "slash": return slash(-35);
    case "lunge": return <>{slash(-20, 0, 220)}<motion.span className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${c}aa, transparent 70%)` }} initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 2, opacity: 0 }} transition={T} /></>;
    case "multi": return <>{slash(-40)}{slash(-15, 0.08)}{slash(10, 0.16)}</>;
    case "ring": return <>{[0, 0.12, 0.24].map((d) => <motion.span key={d} className="absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-4" style={{ borderColor: c }} initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ ...T, duration: 0.6, delay: d }} />)}</>;
    case "shield": return <motion.span className="absolute h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2" style={{ borderColor: c, background: `radial-gradient(circle, transparent 55%, ${c}55)`, boxShadow: `0 0 30px ${c}88` }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1.05, 1], opacity: [0, 1, 0] }} transition={{ duration: 0.8 }} />;
    case "spark": return <>{Array.from({ length: 10 }, (_, i) => <motion.span key={i} className="absolute h-2 w-2 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}`, left: (i % 5) * 22 - 44 }} initial={{ y: 40, opacity: 0 }} animate={{ y: -70 - (i % 3) * 20, opacity: [0, 1, 0] }} transition={{ duration: 0.9, delay: i * 0.04 }} />)}</>;
    case "bubbles": return <>{Array.from({ length: 8 }, (_, i) => <motion.span key={i} className="absolute rounded-full border" style={{ width: 10 + (i % 3) * 6, height: 10 + (i % 3) * 6, borderColor: c, background: c + "44", left: (i % 4) * 26 - 40 }} initial={{ y: 30, opacity: 0, scale: 0.5 }} animate={{ y: -60 - (i % 3) * 15, opacity: [0, 1, 0], scale: 1 }} transition={{ duration: 0.9, delay: i * 0.05 }} />)}</>;
    case "flash": return <>{slash(-30, 0, 260)}{slash(30, 0.1, 260)}<motion.span className="absolute h-40 w-40 -translate-x-1/2 -translate-y-1/2 text-center text-7xl leading-[10rem]" initial={{ scale: 0, rotate: -90, opacity: 1 }} animate={{ scale: 1.4, rotate: 0, opacity: [1, 1, 0] }} transition={{ duration: 0.8 }}>⭐</motion.span></>;
    case "aura": return <motion.span className="absolute h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${c}66, transparent 65%)` }} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [0.4, 1.2, 1], opacity: [0, 1, 0] }} transition={{ duration: 0.9 }} />;
    case "shadow": return <motion.span className="absolute h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full blur-md" style={{ background: `radial-gradient(circle, ${c}99, #000 70%)` }} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 0.9, 0], scale: [0.6, 1.1, 1.3] }} transition={{ duration: 0.8 }} />;
  }
}
