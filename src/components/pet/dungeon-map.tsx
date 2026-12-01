"use client";
import { motion } from "motion/react";
import { CHOICES, offers, type ChoiceKey } from "@/lib/combat";
import type { Dungeon } from "@/lib/dungeon";

const A = "#ffb21e";
const ICON: Record<ChoiceKey, string> = Object.fromEntries(CHOICES.map((c) => [c.key, c.icon])) as Record<ChoiceKey, string>;

/** Mapa da masmorra: salas de luta ligadas por encruzilhadas (sorteadas a cada entrada). O caminho feito brilha; o futuro fica na névoa. */
export function DungeonMap({ d, seed, room, cleared, path, choosing, onPick, busy }: {
  d: Dungeon; seed: number; room: number; cleared: number; path: ChoiceKey[]; choosing: boolean; onPick?: (k: ChoiceKey) => void; busy?: boolean;
}) {
  const rows: ({ kind: "foe"; i: number } | { kind: "cross"; i: number })[] = [];
  d.rooms.forEach((_, i) => { rows.push({ kind: "foe", i }); if (i < d.rooms.length - 1) rows.push({ kind: "cross", i }); });
  return (
    <div className="relative mx-auto flex w-full max-w-md flex-col-reverse items-center gap-0 py-2" aria-label="Mapa da masmorra">
      {rows.map((r) => {
        if (r.kind === "foe") {
          const f = d.rooms[r.i], done = r.i < cleared, here = r.i === room && !choosing, fog = r.i > room + (choosing ? 1 : 0);
          return (
            <div key={`f${r.i}`} className="relative flex flex-col items-center">
              <motion.span initial={false} animate={here ? { scale: [1, 1.12, 1] } : { scale: 1 }} transition={here ? { repeat: Infinity, duration: 1.6 } : undefined}
                className="grid h-12 w-12 place-items-center rounded-full border-2 text-lg"
                style={{ borderColor: done ? A : here ? "#fff" : "#ffffff33", background: done ? `${A}33` : "#000c", filter: fog ? "blur(1.5px) brightness(.5)" : undefined, boxShadow: here ? "0 0 18px #fff8" : done ? `0 0 14px ${A}66` : undefined }}>
                {f.boss ? "👑" : done ? "✓" : "⚔️"}
              </motion.span>
              <span className="mt-1 text-[10px] text-white/60" style={{ filter: fog ? "blur(2px)" : undefined }}>{fog ? "???" : f.name}</span>
            </div>);
        }
        const opts = offers(seed, r.i), taken = path[r.i], active = choosing && r.i === room, fog = r.i > room;
        return (
          <div key={`c${r.i}`} className="relative my-1 flex items-center justify-center gap-3 py-2">
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2" style={{ background: r.i < cleared ? `${A}88` : "#ffffff22" }} />
            {opts.map((k) => {
              const chosen = taken === k, can = active && !busy;
              return (
                <motion.button key={k} disabled={!can} onClick={() => onPick?.(k)} whileTap={can ? { scale: 0.9 } : undefined}
                  aria-label={CHOICES.find((c) => c.key === k)?.name}
                  className="relative grid h-11 w-11 place-items-center rounded-[10px] border text-lg"
                  animate={active ? { y: [0, -3, 0] } : { y: 0 }} transition={active ? { repeat: Infinity, duration: 1.4, delay: opts.indexOf(k) * 0.15 } : undefined}
                  style={{ borderColor: chosen ? A : active ? "#ffffffaa" : "#ffffff22", background: chosen ? `${A}33` : "#000c", opacity: taken && !chosen ? 0.25 : 1, filter: fog ? "blur(1.5px) brightness(.45)" : undefined }}>
                  {fog ? "?" : ICON[k]}
                </motion.button>);
            })}
          </div>);
      })}
    </div>
  );
}
