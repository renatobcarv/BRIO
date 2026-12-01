"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { TIER, type Tier } from "@/lib/items";

export type WornGear = { id: string; slot: string; tier: Tier; name: string };
// Onde cada categoria aparece em volta do mascote (em % do retrato).
const ANCHOR: Record<string, [number, number]> = {
  disciplina: [16, 20], sabedoria: [84, 16], vigor: [8, 50], ordem: [92, 50], forca: [18, 82], servico: [82, 84],
};
const RANK: Record<Tier, number> = { comum: 0, raro: 1, epico: 2, lendario: 3 };

function Badge({ g, size, i }: { g: WornGear; size: number; i: number }) {
  const [broken, setBroken] = useState(false);
  const reduce = useReducedMotion();
  const [x, y] = ANCHOR[g.slot] ?? [50, 50], c = TIER[g.tier].color;
  return (
    <motion.span title={g.name} aria-label={g.name} className="absolute grid place-items-center overflow-hidden rounded-full border-2 bg-[#0b0b0d]"
      style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderColor: c, boxShadow: `0 0 ${g.tier === "lendario" ? 18 : 10}px ${c}99` }}
      initial={{ scale: 0, opacity: 0 }} animate={reduce ? { scale: 1, opacity: 1 } : { scale: 1, opacity: 1, y: [0, -4, 0] }}
      transition={{ scale: { delay: 0.1 + i * 0.07, type: "spring", stiffness: 300 }, y: { repeat: Infinity, duration: 2.6 + i * 0.3, ease: "easeInOut" } }}>
      {broken ? <span className="text-[10px] font-bold" style={{ color: c }}>{g.name.slice(0, 1)}</span>
        : <img src={`/cards/itens/${g.id}.webp`} alt="" className="h-full w-full object-cover mix-blend-screen" onError={() => setBroken(true)} />}
    </motion.span>
  );
}

/** O mascote com o que ele está usando: itens presos em volta e aura na cor do melhor item. */
export function PetWithGear({ gear, size, children }: { gear: WornGear[]; size: number; children: React.ReactNode }) {
  const best = gear.reduce<Tier | null>((b, g) => (!b || RANK[g.tier] > RANK[b] ? g.tier : b), null);
  const badge = Math.max(22, Math.round(size * 0.17));
  return (
    <span className="relative block">
      {best && RANK[best] >= 1 && <span aria-hidden className="pet-aura pointer-events-none absolute inset-[8%] -z-0 rounded-full" style={{ background: `radial-gradient(circle, ${TIER[best].color}40, transparent 65%)` }} />}
      <span className="relative block">{children}</span>
      {gear.length > 0 && <span className="pointer-events-none absolute inset-0" aria-label={`Equipado: ${gear.map((g) => g.name).join(", ")}`}>
        {gear.map((g, i) => <Badge key={g.slot} g={g} size={badge} i={i} />)}
      </span>}
    </span>
  );
}
