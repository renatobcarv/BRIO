"use client";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import { PILLARS, PILLAR_ORDER, type Pillar } from "@/lib/campaign";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Número que conta até o valor (respeita "reduzir movimento"). */
export function CountUp({ to, suffix = "", decimals = 0, duration = 1.4 }: { to: number; suffix?: string; decimals?: number; duration?: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? to : 0);
  const txt = useTransform(mv, (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix);
  const [s, setS] = useState(txt.get());
  useEffect(() => txt.on("change", setS), [txt]);
  useEffect(() => { if (reduce) { mv.set(to); return; } const c = animate(mv, to, { duration, ease: EASE }); return () => c.stop(); }, [to, reduce, mv, duration]);
  return <span className="num">{s}</span>;
}

/** Quatro anéis concêntricos (um por pilar) + placar da semana no centro. */
export function CampaignRings({ pillars, score, size = 260, stroke = 16, label = "da semana", compact = false }: { pillars: Record<Pillar, number | null>; score: number; size?: number; stroke?: number; label?: string; compact?: boolean }) {
  const reduce = useReducedMotion();
  const gap = Math.round(stroke * 0.45), c = size / 2;
  const rings = PILLAR_ORDER.filter((p) => pillars[p] != null);
  return (
    <div className="cp-rings relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <defs>{rings.map((p) => <filter key={p} id={`glow-${p}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>)}</defs>
        {rings.map((p, i) => {
          const r = c - stroke / 2 - i * (stroke + gap), len = 2 * Math.PI * r, v = pillars[p] ?? 0, col = PILLARS[p].color;
          return <g key={p}>
            <circle cx={c} cy={c} r={r} fill="none" stroke={col} strokeOpacity={0.14} strokeWidth={stroke} />
            {v > 0.005 && <><motion.circle cx={c} cy={c} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={len} filter={`url(#glow-${p})`} opacity={0.55}
              initial={{ strokeDashoffset: len }} animate={{ strokeDashoffset: len * (1 - Math.min(1, v)) }} transition={{ duration: reduce ? 0 : 1.6, delay: reduce ? 0 : 0.15 + i * 0.12, ease: EASE }} />
            <motion.circle cx={c} cy={c} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={len}
              initial={{ strokeDashoffset: len }} animate={{ strokeDashoffset: len * (1 - Math.min(1, v)) }} transition={{ duration: reduce ? 0 : 1.6, delay: reduce ? 0 : 0.15 + i * 0.12, ease: EASE }} /></>}
          </g>;
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className={`font-semibold leading-none tracking-[-.04em] ${compact ? "text-[15px]" : "text-[clamp(34px,7vw,54px)]"}`}><CountUp to={Math.round(score * 100)} suffix="%" /></p>
        {!compact && <p className="mt-1 text-[12px] uppercase tracking-[.18em] text-[#a1a1aa]">{label}</p>}
      </div>
    </div>
  );
}

/** Trilha das semanas: uma barra por semana, cheia conforme o placar; a atual pulsa. */
export function WeekTrack({ history, week }: { history: { n: number; score: number | null }[]; week: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-end gap-[5px]" role="img" aria-label={`Semana ${week} de ${history.length}`}>
      {history.map((h, i) => {
        const cur = h.n === week, past = h.n < week, v = h.score ?? 0, hgt = 10 + Math.round((past || cur ? v : 0) * 34);
        const tone = cur ? "#fafafa" : !past ? "#27272a" : v >= 0.85 ? "#fafafa" : v >= 0.6 ? "#a1a1aa" : "#ff453a";
        return <div key={h.n} className="flex flex-1 flex-col items-center gap-1.5" title={h.score == null ? `Semana ${h.n}` : `Semana ${h.n}: ${Math.round(v * 100)}%`}>
          <motion.span className={`block w-full rounded-full ${cur ? "cp-pulse" : ""}`} style={{ background: tone, minWidth: 4 }}
            initial={{ height: 4, opacity: 0 }} animate={{ height: hgt, opacity: 1 }} transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : i * 0.035, ease: EASE }} />
          <span className={`text-[10px] num ${cur ? "font-semibold text-[#fafafa]" : "text-[#52525b]"}`}>{h.n}</span>
        </div>;
      })}
    </div>
  );
}
