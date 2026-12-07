"use client";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { motion } from "motion/react";
import { setEventDone } from "@/app/(app)/agenda/actions";
import { toggleCheck } from "@/app/(app)/home-actions";
import { ATTRS, type Attr } from "@/lib/game";
import type { CalEvent, GEv } from "./agenda";

type Habit = { key: string; label: string; primary?: boolean };
type Xp = { date: string; attr: Attr; xp: number; label: string };
const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const add = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const hm = (t: string | null) => (t ? t.slice(0, 5) : "");
const A = "#ffb21e", G = "#30d158";

/**
 * Planejador da semana (time blocking + revisão semanal): cada dia é um bloco com o que estava planejado e o que foi feito;
 * embaixo, a grade de hábitos da semana (marcar/desmarcar ali) e a revisão com números da semana.
 */
export function WeekPlanner({ start, today, events, gEvents, cat, habits, checks, xp, onEvent, onAdd, board }: {
  start: string; today: string; events: CalEvent[]; gEvents: GEv[]; cat: Record<string, { label: string; color: string; e: string }>;
  habits: Habit[]; checks: string[]; xp: Xp[]; onEvent: (e: CalEvent) => void; onAdd: (d: string) => void; board?: React.ReactNode;
}) {
  const days = Array.from({ length: 7 }, (_, i) => add(start, i));
  const [, start2] = useTransition();
  const [done, toggleDone] = useOptimistic(new Set(checks), (s: Set<string>, k: string) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const [evDone, setEvDoneOpt] = useOptimistic(new Map(events.map((e) => [e.id, !!e.done])), (m: Map<string, boolean>, x: { id: string; v: boolean }) => new Map(m).set(x.id, x.v));
  const [openDay, setOpenDay] = useState<string | null>(null);
  const evBy = useMemo(() => { const m = new Map<string, CalEvent[]>(); for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]); return m; }, [events]);
  const gBy = useMemo(() => { const m = new Map<string, GEv[]>(); for (const e of gEvents) m.set(e.date, [...(m.get(e.date) ?? []), e]); return m; }, [gEvents]);
  const xpBy = useMemo(() => { const m = new Map<string, Xp[]>(); for (const e of xp) if (e.date >= start && e.date <= days[6]) m.set(e.date, [...(m.get(e.date) ?? []), e]); return m; }, [xp, start, days]);
  const dayXp = (d: string) => (xpBy.get(d) ?? []).reduce((a, e) => a + e.xp, 0);
  const habDone = (d: string) => habits.filter((h) => done.has(`${d}|${h.key}`)).length;
  const pastOrToday = days.filter((d) => d <= today);
  // Números da semana
  const weekXp = days.reduce((a, d) => a + dayXp(d), 0), maxXp = Math.max(1, ...days.map(dayXp));
  const habPossible = habits.length * pastOrToday.length, habHit = pastOrToday.reduce((a, d) => a + habDone(d), 0);
  const weekEvents = days.flatMap((d) => evBy.get(d) ?? []), evHit = weekEvents.filter((e) => evDone.get(e.id)).length;
  const best = days.reduce((b, d) => (dayXp(d) > dayXp(b) ? d : b), days[0]);
  const perfect = pastOrToday.filter((d) => habits.length && habDone(d) === habits.length).length;
  const byAttr = (Object.keys(ATTRS) as Attr[]).map((k) => ({ k, v: days.flatMap((d) => xpBy.get(d) ?? []).filter((e) => e.attr === k).reduce((a, e) => a + e.xp, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const topActs = (() => { const m = new Map<string, number>(); for (const d of days) for (const e of xpBy.get(d) ?? []) { const k = e.label.replace(/\s*[·(].*$/, "").trim(); m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8); })();

  const flip = (d: string, h: string) => start2(async () => { const k = `${d}|${h}`; toggleDone(k); await toggleCheck(d, h, !done.has(k)); });
  const flipEv = (e: CalEvent) => start2(async () => { const v = !evDone.get(e.id); setEvDoneOpt({ id: e.id, v }); await setEventDone(e.id, v); });

  return (
    <div className="grid gap-4">
      {/* Placar da semana */}
      <section className="glass rise grid grid-cols-2 gap-2 p-4 sm:grid-cols-5">
        {([["XP da semana", weekXp.toLocaleString("pt-BR"), A], ["Hábitos", habPossible ? `${Math.round((habHit / habPossible) * 100)}%` : "—", G], ["Compromissos feitos", `${evHit}/${weekEvents.length}`, "#64d2ff"], ["Dias perfeitos", `${perfect}`, "#bf5af2"], ["Dia mais forte", dayXp(best) ? `${WD[days.indexOf(best)]} · ${dayXp(best)} XP` : "—", "#ff9f0a"]] as const).map(([l, v, c]) => (
          <div key={l} className="rounded-xl bg-white/[.04] p-2.5"><p className="text-[10px] font-bold uppercase tracking-wider text-muted">{l}</p><p className="font-display text-xl" style={{ color: c }}>{v}</p></div>))}
      </section>

      {board}
      {/* Blocos dia a dia */}
      {!board && <section className="-mx-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:px-0">
        <div className="grid min-w-[1120px] grid-cols-7 gap-2 lg:min-w-0">
          {days.map((d, i) => {
            const isToday = d === today, past = d < today, evs = [...(evBy.get(d) ?? [])].sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? "")), gs = gBy.get(d) ?? [];
            const feitos = xpBy.get(d) ?? [], hd = habDone(d), hx = dayXp(d), open = openDay === d;
            return (
              <div key={d} className="flex min-h-[360px] flex-col rounded-2xl border p-2.5" style={{ borderColor: isToday ? "#f5f5f7aa" : "rgba(255,255,255,.08)", background: isToday ? "rgba(245,245,247,.06)" : past ? "rgba(255,255,255,.015)" : "rgba(255,255,255,.03)" }}>
                <div className="flex items-baseline justify-between">
                  <p className={`text-[12px] font-bold uppercase tracking-wider ${isToday ? "text-ink" : "text-muted"}`}>{WD[i]}</p>
                  <p className={`num text-lg ${isToday ? "font-bold" : "text-muted"}`}>{+d.slice(8)}</p>
                </div>
                {/* XP e hábitos do dia */}
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${(hx / maxXp) * 100}%` }} style={{ background: A }} /></div>
                <p className="mt-1 flex justify-between text-[10.5px] text-muted"><span>{hx ? `${hx} XP` : "—"}</span>{habits.length > 0 && <span style={{ color: hd === habits.length ? G : undefined }}>✓ {hd}/{habits.length}</span>}</p>

                <p className="mt-2 text-[9.5px] font-bold uppercase tracking-[.2em] text-faint">Planejado</p>
                <div className="mt-1 space-y-1">
                  {evs.map((e) => { const c = cat[e.category]?.color ?? "#9a978f", ok = evDone.get(e.id); return (
                    <div key={e.id} className="group flex items-start gap-1.5 rounded-lg border-l-2 bg-white/[.04] px-1.5 py-1" style={{ borderColor: c }}>
                      <button aria-label={ok ? "Desmarcar" : "Marcar como feito"} onClick={() => flipEv(e)} className="mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded border text-[9px]" style={{ borderColor: c, background: ok ? c : "transparent", color: "#000" }}>{ok ? "✓" : ""}</button>
                      <button onClick={() => onEvent(e)} className="min-w-0 flex-1 text-left">
                        <span className={`block truncate text-[11.5px] ${ok ? "text-muted line-through" : ""}`}>{e.title}</span>
                        <span className="block text-[10px] text-muted">{e.start_time ? `${hm(e.start_time)}${e.end_time ? `–${hm(e.end_time)}` : ""}` : "dia todo"}</span>
                      </button>
                    </div>); })}
                  {gs.map((e) => <div key={e.id} className="rounded-lg border-l-2 border-white/60 bg-white/[.03] px-1.5 py-1"><span className="block truncate text-[11.5px]">{e.title}</span><span className="text-[10px] text-muted">{e.start_time ? hm(e.start_time) : "dia todo"} · Google</span></div>)}
                  {!evs.length && !gs.length && <p className="text-[10.5px] text-faint">Livre</p>}
                  <button onClick={() => onAdd(d)} className="w-full rounded-lg border border-dashed border-white/15 py-1 text-[11px] text-muted hover:bg-white/5">+ bloco</button>
                </div>

                <p className="mt-3 text-[9.5px] font-bold uppercase tracking-[.2em] text-faint">Feito</p>
                <div className="mt-1 flex-1 space-y-0.5">
                  {(open ? feitos : feitos.slice(0, 5)).map((e, k) => <p key={k} className="flex items-center gap-1 text-[10.5px]"><i className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ATTRS[e.attr]?.color ?? A }} /><span className="min-w-0 flex-1 truncate text-white/75">{e.label}</span><span className="text-muted">+{e.xp}</span></p>)}
                  {feitos.length > 5 && <button onClick={() => setOpenDay(open ? null : d)} className="text-[10.5px] text-muted underline">{open ? "menos" : `+${feitos.length - 5}`}</button>}
                  {!feitos.length && <p className="text-[10.5px] text-faint">{d > today ? "—" : "Nada registrado"}</p>}
                </div>
              </div>);
          })}
        </div>
      </section>}

      {/* Hábitos da semana */}
      {habits.length > 0 && (
        <section className="glass rise overflow-x-auto p-4">
          <div className="mb-3 flex items-baseline justify-between"><p className="label">Hábitos da semana</p><p className="text-xs text-muted">{habHit}/{habPossible} feitos até hoje</p></div>
          <table className="w-full min-w-[520px] border-separate border-spacing-1 text-sm">
            <thead><tr><th className="text-left text-[11px] font-normal text-muted">Hábito</th>{days.map((d, i) => <th key={d} className={`text-[11px] font-semibold ${d === today ? "text-ink" : "text-muted"}`}>{WD[i]}<span className="block num text-[10px] font-normal">{+d.slice(8)}</span></th>)}<th className="text-[11px] font-normal text-muted">Semana</th></tr></thead>
            <tbody>
              {habits.map((h) => { const n = days.filter((d) => done.has(`${d}|${h.key}`)).length; return (
                <tr key={h.key}>
                  <td className="max-w-[180px] truncate pr-2 text-[13px]">{h.primary ? "⭐ " : ""}{h.label}</td>
                  {days.map((d) => { const on = done.has(`${d}|${h.key}`), future = d > today; return (
                    <td key={d} className="text-center">
                      <button disabled={future} onClick={() => flip(d, h.key)} aria-label={`${h.label} em ${d}: ${on ? "feito" : "não feito"}`}
                        className="h-8 w-full min-w-8 rounded-lg border transition disabled:opacity-30" style={{ borderColor: on ? G : "rgba(255,255,255,.1)", background: on ? G : d === today ? "rgba(255,255,255,.06)" : "transparent", color: "#000" }}>{on ? "✓" : ""}</button>
                    </td>); })}
                  <td className="text-center num text-[12px]" style={{ color: n >= pastOrToday.length && n > 0 ? G : undefined }}>{n}/7</td>
                </tr>); })}
              <tr><td className="text-[11px] text-muted">Do dia</td>{days.map((d) => { const p = habits.length ? habDone(d) / habits.length : 0; return <td key={d} className="text-center text-[11px] num" style={{ color: p === 1 ? G : p >= 0.5 ? A : "rgba(255,255,255,.4)" }}>{d > today ? "" : `${Math.round(p * 100)}%`}</td>; })}<td /></tr>
            </tbody>
          </table>
        </section>)}

      {/* Revisão da semana */}
      <section className="glass rise grid gap-4 p-4 md:grid-cols-2">
        <div>
          <p className="label mb-2">Onde foi a sua energia</p>
          {byAttr.length === 0 ? <p className="text-sm text-muted">Nada registrado nesta semana ainda.</p> : byAttr.map((x) => (
            <div key={x.k} className="mb-1.5"><div className="flex justify-between text-[12px]"><span>{ATTRS[x.k].label}</span><span className="num text-muted">{x.v} XP</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10"><i className="block h-full rounded-full" style={{ width: `${(x.v / byAttr[0].v) * 100}%`, background: ATTRS[x.k].color }} /></div></div>))}
        </div>
        <div>
          <p className="label mb-2">O que você mais fez</p>
          {topActs.length === 0 ? <p className="text-sm text-muted">—</p> : <div className="flex flex-wrap gap-1.5">{topActs.map(([l, n]) => <span key={l} className="rounded-full bg-white/[.06] px-2.5 py-1 text-[12px]">{l} <b className="text-muted">×{n}</b></span>)}</div>}
          <p className="mt-4 text-[12px] text-muted">Revisão: o que funcionou nesta semana? O que você muda na próxima? Planeje os blocos dos próximos dias ainda hoje.</p>
        </div>
      </section>
    </div>);
}
