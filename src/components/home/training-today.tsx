"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { dayPlan, type Workout } from "@/components/body/training-core";
import type { Program } from "@/lib/training";
import type { WorkoutPlan } from "@/lib/settings";

const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();

/** Treino do dia da Missão diária: a mesma sessão da tela de Treino (campanha + ajustes do Mestre, ou o plano semanal). */
export function TrainingToday({ today, plan, program, workouts, color }: { today: string; plan: WorkoutPlan; program: Program | null; workouts: Workout[]; color: string }) {
  const { list, title, ctx } = dayPlan(dow(today), plan, program, today, workouts);
  const done = workouts.find((w) => w.date === today);
  const doneNames = new Set((done?.sets ?? []).map((s) => s.exercise.toLowerCase()));
  const setsDone = done?.sets.length ?? 0, setsPlanned = list.reduce((a, x) => a + (x.sets || 0), 0);
  const rest = list.length === 0;
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between mb-2">
        <p className="label !text-[9px]">Treino do dia{ctx ? ` · semana ${ctx.weekNo}${ctx.phase ? ` · ${ctx.phase}` : ""}` : ""}</p>
        <Link href="/treino" className="label !text-[9px] underline underline-offset-4">treino</Link>
      </div>
      <Link href="/treino" className="press block overflow-hidden rounded-[10px] border border-white/[.08] bg-[#080808]">
        <div className="flex items-center gap-3 px-3 py-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[8px]" style={{ background: done ? color : `${color}1f`, color: done ? "#000" : color }}>
            {done ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8" /></svg>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-tight">{rest ? "Descanso no seu plano" : title ?? "Treino de hoje"}</span>
            <span className="block text-[12px] text-white/50 mt-0.5">{rest ? "Recuperação também é treino. Caminhe, alongue, durma bem." : done ? `Feito · ${setsDone} ${setsDone === 1 ? "série registrada" : "séries registradas"}` : `${list.length} exercícios · ${setsPlanned} séries`}</span>
          </span>
          {!rest && <span className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold" style={done ? { color, border: `1px solid ${color}66` } : { background: color, color: "#000" }}>{done ? "Ver" : "Começar"}</span>}
        </div>
        {!rest && (
          <ul className="border-t border-white/[.06]">
            {list.slice(0, 6).map((x, i) => { const ok = doneNames.has(x.name.toLowerCase()); return (
              <motion.li key={x.name + i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <i className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ok ? color : "rgba(255,255,255,.25)" }} />
                <span className={`min-w-0 flex-1 truncate ${ok ? "text-white/45 line-through decoration-1" : "text-white/85"}`}>{x.name}</span>
                <span className="num shrink-0 text-[12px] text-white/50">{x.sets}×{x.reps}{x.kg ? ` · ${x.kg} kg` : ""}</span>
              </motion.li>); })}
            {list.length > 6 && <li className="px-3 pb-2 text-[11.5px] text-white/40">+{list.length - 6} exercícios</li>}
          </ul>
        )}
      </Link>
    </div>
  );
}
