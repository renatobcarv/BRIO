"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const ym = (d: string) => d.slice(0, 7);
const shift = (m: string, k: number) => { const [y, mo] = m.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + k, 1)); return t.toISOString().slice(0, 7); };

/** Calendário dos dias limpos: cada mês mostra os dias vencidos, as recaídas e o total. */
export function CleanCalendar({ clean, relapses, today, color }: { clean: string[]; relapses: string[]; today: string; color: string }) {
  const cs = useMemo(() => new Set(clean), [clean]), rs = useMemo(() => new Set(relapses), [relapses]);
  const first = [...clean, ...relapses].sort()[0] ?? today;
  const [month, setMonth] = useState(ym(today));
  const [dir, setDir] = useState(0);
  const go = (k: number) => { setDir(k); setMonth((m) => shift(m, k)); };
  const [y, mo] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7; // segunda primeiro
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const nClean = cells.filter((d) => d && cs.has(d)).length, nRel = cells.filter((d) => d && rs.has(d)).length;
  const canPrev = month > ym(first), canNext = month < ym(today);

  return (
    <div className="mt-1">
      <div className="flex items-center justify-between">
        <button className="h-10 w-10 grid place-items-center text-white/60 disabled:opacity-20" disabled={!canPrev} onClick={() => go(-1)} aria-label="Mês anterior">‹</button>
        <div className="text-center">
          <p className="text-[15px] font-semibold">{MONTHS[mo - 1]} {y}</p>
          <p className="text-[11px] text-white/50"><b style={{ color }}>{nClean}</b> limpos · <b className="text-[#ff453a]">{nRel}</b> {nRel === 1 ? "recaída" : "recaídas"}</p>
        </div>
        <button className="h-10 w-10 grid place-items-center text-white/60 disabled:opacity-20" disabled={!canNext} onClick={() => go(1)} aria-label="Próximo mês">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 mt-2 text-center text-[10px] text-white/35">{["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="relative overflow-hidden mt-1">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={month} className="grid grid-cols-7 gap-1" custom={dir}
            initial={{ x: dir * 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -dir * 40, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const on = cs.has(d), rel = rs.has(d), fut = d > today, isToday = d === today;
              return (
                <motion.span key={d} title={d.split("-").reverse().join("/")}
                  initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: Math.min(i, 35) * 0.012 }}
                  className="aspect-square grid place-items-center rounded-[6px] text-[11px] num"
                  style={{ background: rel ? "rgba(255,69,58,.22)" : on ? `linear-gradient(160deg, ${color}, ${color}aa)` : "rgba(255,255,255,.04)",
                    color: on ? "#1a0d00" : rel ? "#ff8a80" : fut ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.5)", fontWeight: on ? 700 : 400,
                    boxShadow: isToday ? "0 0 0 1.5px rgba(255,255,255,.7)" : on ? `0 0 10px -4px ${color}` : undefined }}>
                  {Number(d.slice(8))}
                </motion.span>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-center gap-4 mt-3 text-[11px] text-white/45">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />limpo</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#ff453a]/40" />recaída</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-white/10" />sem registro</span>
      </div>
    </div>
  );
}
