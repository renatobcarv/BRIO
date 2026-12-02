"use client";
import { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

// Cor do ar em cada andar: poeira, folhas, lama, brasas, água, penas, fagulhas, luz fria.
const AIR: Record<number, string> = { 1: "#c9b8a0", 2: "#7fbf6a", 3: "#a08060", 4: "#b57cff", 5: "#6fc3ff", 6: "#ffe08a", 7: "#ff7a2a", 8: "#cfe0ff", 9: "#e8f8ff", 10: "#9be37a", 11: "#ffd27a", 12: "#ff5a1f" };

/** Partículas que flutuam na arena (o lugar respira). */
export function ArenaAir({ floor, rage }: { floor: number; rage: boolean }) {
  const reduce = useReducedMotion();
  const dots = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 100, d: 6 + (i % 7), s: 2 + (i % 3), delay: (i * 0.37) % 6, drift: ((i % 5) - 2) * 14 })), []);
  if (reduce) return null;
  const c = rage ? "#ff453a" : AIR[floor] ?? "#ffffff";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {dots.map((p, i) => (
        <motion.span key={i} className="absolute rounded-full" style={{ left: `${p.x}%`, bottom: -10, width: p.s, height: p.s, background: c, boxShadow: `0 0 6px ${c}` }}
          animate={{ y: [0, -700], x: [0, p.drift], opacity: [0, 0.8, 0] }} transition={{ duration: rage ? p.d * 0.6 : p.d, delay: p.delay, repeat: Infinity, ease: "linear" }} />))}
    </div>);
}

/** Sombra no chão sob o personagem: ela encolhe quando ele sobe. */
export const Shadow = ({ w = 120, active = false }: { w?: number; active?: boolean }) => (
  <motion.span aria-hidden className="pointer-events-none absolute bottom-[54px] left-1/2 -z-10 -translate-x-1/2 rounded-[50%] bg-black/70 blur-[3px]" style={{ width: w, height: w * 0.18 }}
    animate={active ? { scaleX: [1, 0.8, 1], opacity: [0.7, 0.45, 0.7] } : { scaleX: [1, 0.9, 1] }} transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }} />
);

/** Balão de fala do chefe. */
export function SpeechBubble({ line }: { line: { t: string; id: number } | null }) {
  return (
    <AnimatePresence>
      {line && (
        <motion.div key={line.id} className="absolute -top-16 left-1/2 z-20 w-max max-w-[220px] -translate-x-1/2 rounded-2xl border border-white/20 bg-[#0d0d10f0] px-3 py-2 text-[13px] font-semibold italic leading-snug text-white shadow-xl"
          initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ type: "spring", stiffness: 320, damping: 20 }}>
          “{line.t}”
          <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-white/20 bg-[#0d0d10]" />
        </motion.div>)}
    </AnimatePresence>);
}

/** Aura de fúria do chefe na segunda fase. */
export const RageAura = () => (
  <motion.span aria-hidden className="pointer-events-none absolute inset-[-25%] -z-10 rounded-full" style={{ background: "radial-gradient(circle, #ff453a66, #ff000022 45%, transparent 70%)" }}
    animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 0.9 }} />
);
