"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Art } from "@/components/pet/art";

export type Area = { k: string; icon: string; label: string; sub: string; color: string; desc: string; tags: string[]; stats?: [string, number, number][]; href?: string; count?: number };

/** Menu em órbita: as áreas ficam num anel tracejado em volta do orbe; a escolhida gira para a direita e abre o cartão. */
export function OrbitMenu({ areas, onAction, onClose }: { areas: Area[]; onAction: (k: string) => void; onClose: () => void }) {
  const reduce = useReducedMotion(), [sel, setSel] = useState(0), n = areas.length, R = 230, a = areas[sel];
  const rot = -(sel / n) * 360; // a escolhida para em 0° (direita)
  return (
    <div className="grid w-full items-center gap-6 lg:grid-cols-[minmax(0,620px)_minmax(0,1fr)]">
      <div className="relative mx-auto aspect-square w-full max-w-[620px]" onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowRight") setSel((sel + 1) % n); if (e.key === "ArrowUp" || e.key === "ArrowLeft") setSel((sel - 1 + n) % n); }}>
        {/* anéis */}
        <svg aria-hidden viewBox="0 0 620 620" className="absolute inset-0 h-full w-full">
          <circle cx="310" cy="310" r={R} fill="none" stroke="#B794F6" strokeOpacity=".35" strokeDasharray="2 9" strokeWidth="1.5" />
          <circle cx="310" cy="310" r={R + 46} fill="none" stroke="#8B5CF6" strokeOpacity=".15" />
          <motion.circle cx="310" cy="310" r={R} fill="none" stroke={a.color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(2 * Math.PI * R) / n} ${2 * Math.PI * R}`} style={{ rotate: -((360 / n) / 2), transformOrigin: "310px 310px" }} animate={{ stroke: a.color }} />
        </svg>
        {/* orbe central */}
        <button onClick={onClose} aria-label="Fechar menu" className="absolute left-1/2 top-1/2 grid h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#B794F6,#8B5CF6_45%,#3b2470)] shadow-[0_0_90px_-10px_#8B5CF6,inset_0_0_40px_#ffffff30]">
          <span aria-hidden className="nv-ring absolute -inset-5 rounded-full" />
          <AnimatePresence mode="wait"><motion.span key={a.k} initial={reduce ? false : { scale: 0.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="text-[64px] text-white drop-shadow-[0_0_20px_#fff8]">{a.icon}</motion.span></AnimatePresence>
          <span className="absolute bottom-[18%] font-[family-name:var(--nf-mono)] text-[9px] uppercase tracking-[.3em] text-white/70">NOEMA</span>
        </button>
        {/* nós */}
        <motion.div className="absolute inset-0" animate={{ rotate: rot }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 70, damping: 16 }}>
          {areas.map((x, i) => { const ang = (i / n) * Math.PI * 2, on = i === sel; return (
            <div key={x.k} className="absolute" style={{ left: `${50 + (Math.cos(ang) * R / 620) * 100}%`, top: `${50 + (Math.sin(ang) * R / 620) * 100}%` }}>
              <motion.button onClick={() => setSel(i)} aria-pressed={on} aria-label={x.label}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                animate={{ rotate: -rot }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 70, damping: 16 }}>
                <span className={`nv-glass nv-pill grid place-items-center transition-all duration-300 ${on ? "h-16 w-16 text-2xl" : "h-11 w-11 text-lg opacity-75 hover:opacity-100"}`} style={{ ["--tint" as string]: `${x.color}${on ? "88" : "33"}`, boxShadow: on ? `0 0 30px ${x.color}` : undefined }}>{x.icon}</span>
                <span className={`absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.15em] ${on ? "text-white" : "text-white/45"}`}>{x.label}{x.count ? ` · ${x.count}` : ""}</span>
              </motion.button>
            </div>); })}
        </motion.div>
        <p className="absolute bottom-0 left-1/2 -translate-x-1/2 font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.25em] text-white/35">← → para girar</p>
      </div>

      {/* Cartão da área */}
      <AnimatePresence mode="wait">
        <motion.article key={a.k} initial={reduce ? false : { x: 60, opacity: 0, rotateY: -12 }} animate={{ x: 0, opacity: 1, rotateY: 0 }} exit={reduce ? undefined : { x: -30, opacity: 0 }} transition={{ type: "spring", stiffness: 180, damping: 22 }}
          className="nv-glass relative mx-auto mt-16 w-full max-w-md overflow-visible rounded-[34px] p-6 pt-28 lg:mt-0" style={{ ["--tint" as string]: `linear-gradient(180deg, ${a.color}55, rgba(16,12,24,.6) 55%)`, boxShadow: `0 40px 120px -30px ${a.color}aa` }}>
          <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full blur-3xl" style={{ background: `${a.color}66` }} />
          <div className="absolute -top-20 left-1/2 h-48 w-48 -translate-x-1/2">
            <motion.div animate={reduce ? {} : { y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }} className="h-full w-full">
              <Art src={`/noema/areas/${a.k}.webp`} className="h-full w-full object-contain drop-shadow-[0_20px_30px_#000a]" fallback={<span className="grid h-full w-full place-items-center rounded-full text-[96px]" style={{ textShadow: `0 0 40px ${a.color}` }}>{a.icon}</span>} />
            </motion.div>
          </div>
          <p className="text-center font-[family-name:var(--nf-mono)] text-[11px] tracking-[.3em] text-white/50">#{String(sel + 1).padStart(3, "0")}</p>
          <h2 className="mt-1 text-center font-[family-name:var(--nf-display)] text-[34px] font-bold leading-none">{a.label}</h2>
          <p className="mt-1 text-center text-[13px] text-white/60">{a.sub}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">{a.tags.map((t) => <span key={t} className="rounded-full border px-2.5 py-0.5 text-[11px]" style={{ borderColor: `${a.color}99`, color: a.color }}>{t}</span>)}</div>
          <p className="mt-4 text-[14px] leading-relaxed text-white/75">{a.desc}</p>
          {a.stats && a.stats.length > 0 && <div className="mt-4 space-y-2">{a.stats.map(([l, v, max]) => { const seg = 16, on = Math.round((Math.min(v, max) / max) * seg); return (
            <div key={l} className="grid grid-cols-[96px_44px_1fr] items-center gap-2 text-[12px]"><span className="text-white/60">{l}</span><span className="font-[family-name:var(--nf-mono)]">{v}</span>
              <span className="flex gap-[3px]">{Array.from({ length: seg }, (_, k) => <motion.i key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + k * 0.025 }} className="block h-3 flex-1 rounded-[3px] [transform:skewX(-14deg)]" style={{ background: k < on ? a.color : "#ffffff14", boxShadow: k < on ? `0 0 8px ${a.color}88` : undefined }} />)}</span></div>); })}</div>}
          {a.href ? <Link href={a.href} onClick={() => document.fullscreenElement && document.exitFullscreen()} className="mt-6 grid min-h-12 place-items-center rounded-full font-[family-name:var(--nf-display)] text-[16px] font-bold text-white transition hover:brightness-110" style={{ background: a.color, boxShadow: `0 10px 40px -10px ${a.color}` }}>Entrar →</Link>
            : <button onClick={() => onAction(a.k)} className="mt-6 grid min-h-12 w-full place-items-center rounded-full font-[family-name:var(--nf-display)] text-[16px] font-bold text-white transition hover:brightness-110" style={{ background: a.color, boxShadow: `0 10px 40px -10px ${a.color}` }}>{a.k === "nova" ? "Começar →" : "Abrir →"}</button>}
        </motion.article>
      </AnimatePresence>
    </div>
  );
}
