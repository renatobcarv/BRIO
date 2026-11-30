"use client";
import { useState, useTransition } from "react";
import { startClean } from "@/app/(app)/home-actions";
import { CleanChallenge, RelapseSheet } from "./challenge";
import { CleanCalendar } from "./clean-calendar";
import type { CleanPrefs } from "@/lib/challenge";
import { useXp } from "@/components/game/xp";
import { MILESTONES, cleanXp, fireTier, nextFire } from "@/lib/clean";
import { CountUp } from "@/components/count-up";

export type DayState = { date: string; label: string; state: "done" | "relapse" | "none" | "future"; today: boolean };

/** Fogo que cresce com a sequência: mais chamas, brasas e brilho a cada faixa. */
function Fire({ n }: { n: number }) {
  const t = fireTier(n), lit = n > 0;
  const tongue = (k: number) => { const side = k % 2 ? 1 : -1, off = 10 + Math.floor(k / 2) * 7; return (
    <path key={k} d={`M${32 + side * off} ${30 + k * 3}c2 7 9 11 9 20a9 9 0 0 1-18 0c0-5 3-8 5-10 0 3 2 5 3 5-1-6 0-10 1-15z`} transform={`translate(${-side * 2} 4) scale(.8)`}
      style={{ transformOrigin: `${32 + side * off}px 70px`, animationDelay: `${k * 0.2}s` }} className="flame" fill={`url(#flA${n})`} opacity=".85" />); };
  return (
    <div className="relative shrink-0 grid place-items-center" style={{ width: 76 * t.scale + 10, height: 88 * t.scale + 12 }}>
      {lit && <div className="absolute inset-0 rounded-full fire-aura" style={{ background: `radial-gradient(50% 50% at 50% 65%, ${t.color}${n >= 14 ? "66" : "40"}, transparent 70%)` }} />}
      {Array.from({ length: t.embers }, (_, i) => <span key={i} className="absolute bottom-6 rounded-full fire-ember" style={{ left: `${20 + ((i * 37) % 60)}%`, width: 2 + (i % 2), height: 2 + (i % 2), background: i % 3 ? t.color : t.core, animationDelay: `${(i % 6) * 0.35}s`, animationDuration: `${1.6 + (i % 4) * 0.3}s` }} />)}
      <svg width={72 * t.scale} height={84 * t.scale} viewBox="0 0 64 74" className="relative overflow-visible" aria-hidden style={lit ? { filter: `drop-shadow(0 0 ${6 + t.flames * 5}px ${t.color})` } : undefined}>
        <defs>
          <linearGradient id={`flA${n}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.core} /><stop offset="1" stopColor={t.color} /></linearGradient>
          <linearGradient id={`flB${n}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor={t.core} /></linearGradient>
        </defs>
        {Array.from({ length: t.flames * 2 }, (_, k) => tongue(k))}
        <path d="M32 2c4 12 18 18 18 38a18 18 0 0 1-36 0c0-9 4-14 8-18 1 6 4 9 7 10-3-12 1-22 3-30z" fill={`url(#flA${n})`} className={lit ? "flame" : ""} />
        <path d="M32 34c2 6 9 9 9 18a9 9 0 0 1-18 0c0-5 3-8 5-10 0 3 2 5 3 5-1-5 0-9 1-13z" fill={`url(#flB${n})`} className={lit ? "flame" : ""} style={{ animationDelay: ".3s" }} />
      </svg>
    </div>
  );
}

/** Dias limpos: +1 por dia vencido, recomeço honesto em caso de queda. */
export function Streak({ count: initial, best, todayDone: done0, week: week0, next, ready = true, started = true, nextAt = null, challenge, history }: { nextAt?: number | null; count: number; best: number; todayDone: boolean; week: DayState[]; next: number; ready?: boolean; started?: boolean; challenge?: CleanPrefs; history?: { clean: string[]; relapses: string[] } }) {
  const [cal, setCal] = useState(false);
  const [pending, start] = useTransition();
  const { gain, celebrate } = useXp();
  const [count, setCount] = useState(initial);
  const [done, setDone] = useState(done0);
  const [week, setWeek] = useState(week0);
  const [err, setErr] = useState(ready ? "" : "Falta criar a tabela de dias limpos: rode supabase/migrations/20261113000000_dias_limpos.sql no SQL Editor do Supabase.");
  const lit = count > 0;
  void lit;
  const setToday = (state: DayState["state"]) => setWeek((w) => w.map((d) => (d.today ? { ...d, state } : d)));

  const [since, setSince] = useState("");
  const [editing, setEditing] = useState(!started);
  const todayIso = week.find((d) => d.today)?.date ?? "";
  const begin = (date: string) => {
    const c = Math.max(1, Math.round((Date.parse(todayIso + "T12:00:00Z") - Date.parse(date + "T12:00:00Z")) / 864e5) + 1);
    setCount(c); setDone(true); setEditing(false);
    setWeek((w) => w.map((d) => (d.date >= date && d.date <= todayIso ? { ...d, state: "done" } : d)));
    gain(cleanXp(c), `Dias limpos · ${c}`, fireTier(c).color);
    if (MILESTONES.includes(c) && c > 1) setTimeout(() => celebrate(`${c} dias limpos`, c >= best ? "Novo recorde. Continue firme." : "Firme. Um dia de cada vez."), 400);
    start(async () => { const e = await startClean(date); if (e) setErr(e); });
  };
  const [falling, setFalling] = useState(false);
  const restart = () => setFalling(true);
  const fell = () => { setFalling(false); setCount(0); setDone(false); setToday("relapse"); };

  return (
    <section className="glass rise mt-4 overflow-hidden">
      <div className="p-5 flex items-center gap-4">
        <Fire n={count} />
        <div className="flex-1">
          <p className="label">Dias limpos</p>
          <p className="mt-1"><CountUp value={count} duration={1100} className={`num text-6xl leading-none ${lit ? "text-glow" : ""}`} style={{ color: lit ? fireTier(count).core : undefined, ["--glow" as string]: fireTier(count).color } as React.CSSProperties} /></p>
          <p className="text-xs font-semibold mt-1 tracking-wide whitespace-nowrap" style={{ color: lit ? fireTier(count).color : "#8e8e93" }}>🔥 {fireTier(count).name.toUpperCase()} · +{cleanXp(done ? count : count + 1)} XP</p>
          {nextAt && <p className="text-[11px] mt-0.5" style={{ color: "#ffb21e" }}>Próximo dia conta {new Date(nextAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit" })} (24h completas)</p>}
          <p className="text-[11px] text-muted mt-0.5">{count === 0 ? "O dia 1 conta após 24h limpas." : nextFire(count) ? `${nextFire(count)!.name} em ${nextFire(count)!.from - count} ${nextFire(count)!.from - count === 1 ? "dia" : "dias"} · marco ${next}` : `Próximo marco: ${next} dias`}</p>
        </div>
        <div className="text-right"><p className="label">Recorde</p><p className="num text-2xl mt-1">{Math.max(best, count)}</p></div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 px-5 pb-4">
        {week.map((d) => (
          <div key={d.date} className="flex flex-col items-center gap-1.5">
            <span className={`text-[11px] ${d.today ? "text-ink font-semibold" : "text-faint"}`}>{d.label}</span>
            <span className={`h-9 w-9 rounded-full grid place-items-center border ${d.today ? "ring-2 ring-white/40 ring-offset-2 ring-offset-[#0f0f11]" : ""}`}
              style={{ boxShadow: d.state === "done" ? `0 0 14px -2px ${fireTier(Math.max(1, count)).color}` : undefined, background: d.state === "done" ? `linear-gradient(160deg,${fireTier(Math.max(1, count)).core},${fireTier(Math.max(1, count)).color})` : d.state === "relapse" ? "rgba(255,69,58,.18)" : "transparent",
                borderColor: d.state === "done" ? "transparent" : d.state === "relapse" ? "#ff453a66" : "rgba(255,255,255,.12)" }}>
              {d.state === "done" && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a0d00" strokeWidth="3.2" aria-hidden><path d="M5 12l5 5L20 7" /></svg>}
            </span>
          </div>
        ))}
      </div>

      <div className="px-5 pb-3">
        <button className="w-full min-h-10 rounded-[10px] border border-white/[.08] text-[12.5px] text-white/65 flex items-center justify-center gap-2" onClick={() => setCal((v) => !v)} aria-expanded={cal}>
          {cal ? "Esconder calendário" : "Ver calendário da evolução"} <span aria-hidden className={`transition-transform ${cal ? "rotate-180" : ""}`}>⌄</span>
        </button>
        {cal && history && <div className="mt-3"><CleanCalendar clean={history.clean} relapses={history.relapses} today={todayIso} color={fireTier(Math.max(1, count)).color} /></div>}
      </div>

      {challenge && ready && <div className="border-t border-white/[.06] pt-3"><CleanChallenge embedded count={count} today={todayIso} data={challenge} /></div>}

      {err && <p role="alert" className="mx-5 mb-3 rounded-xl p-3 text-sm text-[#ff453a] bg-[#ff453a]/10 border border-[#ff453a]/30">{err}</p>}
      <div className="px-5 pb-5 grid gap-2">
        {editing ? (
          <div className="grid gap-2">
            <p className="text-[13px] text-white/70">Desde quando você está limpo? A partir daí o BRIO conta sozinho: todo dia sem recaída vale, mesmo sem abrir o app.</p>
            <div className="flex gap-2">
              <input type="date" className="field flex-1" max={todayIso} value={since} onChange={(e) => setSince(e.target.value)} aria-label="Limpo desde" />
              <button className="btn btn-accent" disabled={pending || !since} onClick={() => begin(since)}>Contar</button>
            </div>
            <button className="btn w-full" disabled={pending} onClick={() => begin(todayIso)}>Começar hoje</button>
            {started && <button className="text-[12px] text-white/45 min-h-9" onClick={() => setEditing(false)}>cancelar</button>}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 border border-white/[.06] px-3 py-2.5">
            <p className="text-[12.5px] text-white/65">{done ? "Contando sozinho: cada dia sem recaída já soma." : "Sem recaída marcada, o dia conta."}</p>
            <button className="text-[11px] text-white/45 underline underline-offset-4 shrink-0 min-h-9" onClick={() => setEditing(true)}>ajustar início</button>
          </div>
        )}
        <button className="text-sm text-muted min-h-11" disabled={pending} onClick={restart}>Recomeço honesto</button>
        <RelapseSheet open={falling} onClose={() => setFalling(false)} onDone={fell} />
      </div>
    </section>
  );
}
