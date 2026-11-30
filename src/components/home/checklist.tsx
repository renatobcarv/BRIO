"use client";
import Link from "next/link";
import { addTask, setEventDone, setGoogleDone } from "@/app/(app)/agenda/actions";
import { setMealDone } from "@/app/(app)/corpo/actions";
import type { Mission } from "./missions";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { toggleCheck } from "@/app/(app)/home-actions";
import { updateSettings } from "@/app/settings-actions";
import { Sheet } from "@/components/kit";
import type { ChecklistItem } from "@/lib/settings";
import { useXp } from "@/components/game/xp";
import { QuestSection, RED } from "./quest";
import { TrainingToday } from "./training-today";
import type { Workout } from "@/components/body/training-core";
import type { Program } from "@/lib/training";
import type { WorkoutPlan } from "@/lib/settings";
import { ChallengeToday } from "@/components/challenges/parts";
import type { Active, ChallengeDef } from "@/lib/challenges";
import { questToday, type QuestPrefs } from "@/lib/quest";
import { status } from "@/lib/challenges";
import { AnimatePresence, motion } from "motion/react";

const GOLD = "#ffb21e";

/** Ícone e cor de cada missão pelo texto (funciona com missões personalizadas). */
const MISSIONS: [RegExp, string, string][] = [
  [/ora[cç][aã]o|estudo pessoal|devocional/i, "#ffb21e", "M3 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0zM21 6c-3-1.5-6-1.5-9 0v13c3-1.5 6-1.5 9 0z"],
  [/b[ií]blia|leitura|livro/i, "#ffcc66", "M4 5a2 2 0 0 1 2-2h6v17H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-6v17h6a2 2 0 0 1 2 2z"],
  [/faculdade|aula|curso|estud/i, "#ff9f0a", "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"],
  [/treino|cardio|academia|corrida/i, "#30d158", "M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8"],
  [/[aá]gua|hidrat/i, "#f5f5f7", "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"],
  [/refei|prote[ií]na|dieta|comer/i, "#ffcc66", "M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"],
  [/dorm|sono/i, "#ff9f0a", "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"],
  [/campo|prega|pioneir|servi[cç]o/i, "#f5f5f7", "M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5z"],
  [/finan|gasto|lan[cç]a/i, "#f5f5f7", "M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
];
function missionStyle(label: string) {
  const m = MISSIONS.find(([re]) => re.test(label));
  return m ? { color: m[1], icon: m[2] } : { color: "#8e8e93", icon: "M5 12l5 5L20 7" };
}
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").slice(0, 40) || "item";

function Editor({ items, onClose }: { items: ChecklistItem[]; onClose: () => void }) {
  const [list, setList] = useState(items);
  const [label, setLabel] = useState("");
  const [pending, start] = useTransition();
  const move = (i: number, d: number) => { const n = [...list]; [n[i], n[i + d]] = [n[i + d], n[i]]; setList(n); };
  const add = () => {
    if (!label.trim()) return;
    let key = slug(label); while (list.some((x) => x.key === key)) key += "_";
    setList([...list, { key, label: label.trim() }]); setLabel("");
  };
  return (
    <div className="grid gap-3">
      <ul className="grid gap-1.5">
        {list.map((it, i) => (
          <li key={it.key} className="flex items-center gap-1">
            <input className="field flex-1 !min-h-11" value={it.label} aria-label="Item" onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <button className="btn !px-3" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button className="btn !px-3" aria-label="Descer" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button className="btn !px-3" aria-label="Marcar como prioridade" aria-pressed={!!it.primary} title="Prioridade do dia"
              style={it.primary ? { color: GOLD, borderColor: GOLD } : undefined} onClick={() => setList(list.map((x, j) => ({ ...x, primary: j === i })))}>★</button>
            <button className="btn !px-3 text-muted" aria-label="Remover" disabled={list.length === 1} onClick={() => setList(list.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input className="field flex-1" placeholder="Novo hábito (ex.: Ler 10 páginas)" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button className="btn" onClick={add}>Adicionar</button>
      </div>
      <p className="text-xs text-faint">★ define a prioridade do dia, que aparece em destaque no topo.</p>
      <button className="btn btn-accent" disabled={pending} onClick={() => start(async () => { await updateSettings({ checklist: list }); onClose(); })}>
        {pending ? "Salvando…" : "Salvar hábitos"}</button>
    </div>
  );
}

export function Checklist({ date, items, done, streak = 0, best = 0, agenda = [], google = false, quest, challenges = [], custom = [], training }: { date: string; items: ChecklistItem[]; done: string[]; streak?: number; best?: number; agenda?: Mission[]; google?: boolean; quest?: QuestPrefs; challenges?: Active[]; custom?: ChallengeDef[]; training?: { plan: WorkoutPlan; program: Program | null; workouts: Workout[] } }) {
  // Agenda do dia na mesma lista (to-do): marcar aqui marca na agenda; adicionar cria na agenda (e no Google, se conectado).
  const [ag, toggleAg] = useOptimistic(agenda, (l: Mission[], x: { id: string; done: boolean }) => l.map((m) => (m.id === x.id ? { ...m, done: x.done } : m)));
  const [nh, setNh] = useState("");
  const [nt, setNt] = useState(""), [tm, setTm] = useState(""), [agErr, setAgErr] = useState(""), [agBusy, startAg] = useTransition();
  const nowHm = new Date(Date.now() - 3 * 36e5).toISOString().slice(11, 16);
  const agSorted = [...ag].sort((a, b) => Number(a.done) - Number(b.done) || (a.start_time ?? "99").localeCompare(b.start_time ?? "99"));
  const [, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [opt, setOpt] = useOptimistic(new Set(done), (s: Set<string>, a: { key: string; on: boolean }) => {
    const n = new Set(s); if (a.on) n.add(a.key); else n.delete(a.key); return n;
  });
  const { gain, celebrate } = useXp();
  const [popped, setPopped] = useState<string | null>(null);
  const toggle = (key: string) => {
    const on = !opt.has(key);
    const after = items.filter((i) => (i.key === key ? on : opt.has(i.key))).length;
    const wasFull = items.every((i) => opt.has(i.key));
    if (on) { setPopped(key); setTimeout(() => setPopped(null), 400); gain(10, items.find((i) => i.key === key)?.label.split(/[+(/]/)[0].trim()); }
    else gain(wasFull ? -60 : -10);
    if (on && after === items.length) setTimeout(() => { gain(50, "Dia completo", "#30d158"); celebrate("MISSÃO DIÁRIA CONCLUÍDA", "Todos os objetivos cumpridos · +50 XP de bônus"); }, 500);
    start(async () => { setOpt({ key, on }); await toggleCheck(date, key, on); });
  };
  const primary = items.find((i) => i.primary) ?? items[0];
  const ordered = primary ? [primary, ...items.filter((i) => i !== primary)] : items;
  const doneCount = items.filter((i) => opt.has(i.key)).length;
  const pct = items.length ? doneCount / items.length : 0, full = pct === 1;
  const left = useCountdown();
  // Paleta pela sequência de dias 100%: luz → aurora → chama → fogueira → inferno → fogo de guerra → chama violeta.
  const run = streak;
  const T = run >= 60 ? { n: "RUBI", a: "#ffd60a", heat: 5 }
    : run >= 30 ? { n: "FOGO DE GUERRA", a: "#ffd60a", heat: 5 }
    : run >= 14 ? { n: "INFERNO", a: "#ff9f0a", heat: 4 }
    : run >= 7 ? { n: "FOGUEIRA", a: "#ffb21e", heat: 3 }
    : run >= 3 ? { n: "CHAMA", a: "#ffcc66", heat: 2 }
    : run >= 1 ? { n: "AURORA", a: "#ffd28a", heat: 1 }
    : { n: "LUZ", a: "#f5f5f7", heat: 0 };
  // Com treino do plano, a missão de calistenia sai de cena (e a penalidade dela também).
  const useQuest = !training && !!quest;
  const penalty = useQuest ? questToday(quest!, date).penalty : false;
  const SYS = penalty ? RED : T.a;

  // Progresso das duas frentes: treino/desafios (anel externo) e hábitos/rotina (anel interno).
  const qt = useQuest ? questToday(quest!, date) : null;
  const trainedToday = !!training?.workouts.some((w) => w.date === date);
  const chDone = challenges.filter((a) => status(a, date, custom).todayDone).length;
  const trainParts = (qt || training ? 1 : 0) + challenges.length;
  const trainPct = trainParts ? ((qt ? qt.pct : training ? (trainedToday ? 1 : 0) : 0) + chDone) / trainParts : 0;
  const agN = ag.length, agDone = ag.filter((m) => m.done).length;
  const habitPct = (items.length + agN) ? (doneCount + agDone) / (items.length + agN) : 0;
  const [tab, setTab] = useState<"treino" | "rotina">("treino");
  useEffect(() => { try { const t = localStorage.getItem("missao-tab"); if (t === "rotina" || t === "treino") setTab(t); } catch { /* sem storage */ } }, []);
  const pick = (t: "treino" | "rotina") => { setTab(t); try { localStorage.setItem("missao-tab", t); } catch { /* sem storage */ } };
  const total = Math.round(((trainParts ? trainPct : 0) + habitPct) / (trainParts ? 2 : 1) * 100);
  // Posição do "agora" na linha do tempo
  const timed = agSorted.filter((m) => m.start_time).sort((a, b) => a.start_time!.localeCompare(b.start_time!)), untimed = agSorted.filter((m) => !m.start_time);
  const nowIdx = timed.findIndex((m) => m.start_time!.slice(0, 5) > nowHm);

  // Mostrador como JSX (não componente aninhado), para não reiniciar a animação a cada segundo do relógio.
  const R1 = 44, R2 = 33, C1 = 2 * Math.PI * R1, C2 = 2 * Math.PI * R2;
  const dial = (
      <div className="relative h-[104px] w-[104px] shrink-0">
        <svg viewBox="0 0 104 104" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="52" cy="52" r={R1} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="7" />
          <motion.circle cx="52" cy="52" r={R1} fill="none" stroke={SYS} strokeWidth="7" strokeLinecap="round" strokeDasharray={C1} initial={{ strokeDashoffset: C1 }} animate={{ strokeDashoffset: C1 * (1 - trainPct) }} transition={{ type: "spring", stiffness: 60, damping: 18 }} style={{ filter: `drop-shadow(0 0 6px ${SYS}99)` }} />
          <circle cx="52" cy="52" r={R2} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="7" />
          <motion.circle cx="52" cy="52" r={R2} fill="none" stroke="#9cc2ff" strokeWidth="7" strokeLinecap="round" strokeDasharray={C2} initial={{ strokeDashoffset: C2 }} animate={{ strokeDashoffset: C2 * (1 - habitPct) }} transition={{ type: "spring", stiffness: 60, damping: 18, delay: 0.1 }} style={{ filter: "drop-shadow(0 0 6px #9cc2ff88)" }} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center"><p className="num text-[22px] leading-none">{total}<span className="text-[11px] text-white/45">%</span></p></div>
      </div>);

  return (
    <section className="rise relative min-w-0 w-full overflow-hidden rounded-[14px] border" style={{ ["--sys" as string]: SYS, borderColor: `${SYS}40`, background: `radial-gradient(120% 70% at 100% 0%, ${SYS}22, transparent 55%), linear-gradient(180deg, #0e0e10, #070708)`, boxShadow: full ? `0 0 50px -20px ${SYS}` : undefined }}>
      <span aria-hidden className="pointer-events-none absolute inset-0 film-grain" style={{ opacity: 0.08 }} />
      <div className="relative p-4 pl-5">
        {/* Cabeçalho: título + mostrador duplo */}
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold tracking-[.35em] truncate" style={{ color: SYS }}>{penalty ? "PENALIDADE ATIVA" : full ? "MISSÃO CONCLUÍDA" : "MISSÃO DIÁRIA"}</p>
              <button onClick={() => setEditing(true)} className="label !text-[10px] underline underline-offset-4 shrink-0 min-h-9">editar</button>
            </div>
            <p className="poster-title text-[34px] mt-1">{full ? "Alvo abatido." : penalty ? "Recupere o ritmo." : "Olho no alvo."}</p>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-white/55">
              <span><b className="num text-[13px]" style={{ color: SYS }}>{streak}</b> {streak === 1 ? "dia" : "dias"} 100% · {T.n.toLowerCase()}</span>
              <span>recorde <b className="num text-white/80">{best}</b></span>
            </div>
            <p className="num text-[20px] mt-1 tabular-nums">{full ? "CUMPRIDA" : left}<span className="ml-1.5 text-[10px] tracking-[.2em] text-white/40">{full ? "" : "ATÉ MEIA-NOITE"}</span></p>
          </div>
          {dial}
        </div>

        {/* Abas: treino/desafios × hábitos/rotina */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-[12px] bg-white/[.05] p-1" role="tablist">
          {([["treino", "Treino & Desafios", trainParts ? `${Math.round(trainPct * 100)}%` : "—", SYS], ["rotina", "Hábitos & Rotina", `${doneCount + agDone}/${items.length + agN}`, "#9cc2ff"]] as const).map(([k, l, v, col]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => pick(k)} className="relative min-h-12 rounded-[9px] px-2 text-left">
              {tab === k && <motion.span layoutId="missao-tab" className="absolute inset-0 rounded-[9px] bg-white/[.1] border border-white/10" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className="relative block">
                <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: col, boxShadow: `0 0 8px ${col}` }} />{l}</span>
                <span className="num mt-0.5 block pl-3.5 text-[11px]" style={{ color: tab === k ? col : "rgba(255,255,255,.45)" }}>{v}</span>
              </span>
            </button>))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, x: tab === "treino" ? -14 : 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: tab === "treino" ? 14 : -14 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
            {tab === "treino" ? (
              <div>
                {training ? <TrainingToday today={date} plan={training.plan} program={training.program} workouts={training.workouts} color={SYS} /> : quest && <QuestSection today={date} data={quest} color={SYS} />}
                {challenges.length > 0 ? <>
                  <div className="flex items-baseline justify-between mt-5 mb-2"><p className="label !text-[9px]">Desafios de hoje · {chDone}/{challenges.length}</p><Link href="/desafios" className="label !text-[9px] underline underline-offset-4">desafios</Link></div>
                  <div className="grid gap-2">{challenges.map((a) => <ChallengeToday key={a.id} a={a} today={date} compact custom={custom} />)}</div>
                </> : (
                  <Link href="/desafios" className="mt-4 flex items-center justify-between rounded-[10px] border border-dashed border-white/15 px-4 py-3 text-[13px] text-white/65">Nenhum desafio ativo. Escolha um de 7 a 90 dias <span className="text-white/40">›</span></Link>
                )}
              </div>
            ) : (
              <div className="mt-4">
        <div className="flex items-baseline justify-between mb-2"><p className="label !text-[9px]">Hábitos do dia · {doneCount}/{items.length}</p><button onClick={() => setEditing(true)} className="label !text-[9px] underline underline-offset-4 min-h-8">editar hábitos</button></div>
        <ul className="grid gap-px bg-white/[.06] border border-white/[.06]">
          {ordered.map((it) => {
            const on = opt.has(it.key), m = missionStyle(it.label), main = it === primary;
            return (
              <li key={it.key} className="bg-[#080808]">
                <button onClick={() => toggle(it.key)} aria-pressed={on}
                  className={`press w-full flex items-center gap-3 text-left px-3 min-h-[54px] py-2 transition-colors ${popped === it.key ? "sys-hit" : ""}`}
                  style={{ background: on ? `linear-gradient(90deg, ${SYS}1f, transparent 70%)` : undefined }}>
                  <span className="grid place-items-center h-6 w-6 shrink-0 border" style={{ borderColor: on ? SYS : "rgba(255,255,255,.25)", background: on ? SYS : "transparent" }}>
                    {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={on ? "#6b6b70" : "#a1a1a6"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d={m.icon} /></svg>
                  <span className="flex-1 min-w-0">
                    {main && <span className="label !text-[9px] block" style={{ color: on ? undefined : SYS }}>Principal</span>}
                    <span className={`block text-[14px] leading-snug ${on ? "text-[#6b6b70] line-through decoration-1" : "text-[#f5f5f7]"}`}>{it.label}</span>
                  </span>
                  <span className="font-mono text-[11px] shrink-0 tabular-nums" style={{ color: on ? "#ffb21e" : "#6b6b70" }}>{on ? "+10" : "10"} XP</span>
                </button>
              </li>
            );
          })}
        </ul>
        <form className="mt-1.5 flex items-center gap-2 rounded-[10px] border border-dashed border-white/[.12] px-3 min-h-[48px]" onSubmit={(e) => { e.preventDefault(); const t = nh.trim(); if (!t) return; let key = slug(t); while (items.some((x) => x.key === key)) key += "_"; setNh(""); startAg(async () => { await updateSettings({ checklist: [...items, { key, label: t }] }); }); }}>
          <span aria-hidden className="grid place-items-center h-6 w-6 shrink-0 border border-dashed border-white/25 text-white/40">+</span>
          <input size={1} className="flex-1 min-w-0 bg-transparent text-[14px] outline-none placeholder:text-white/35" placeholder="Novo hábito (ex.: Ler 10 páginas)" value={nh} onChange={(e) => setNh(e.target.value)} maxLength={60} aria-label="Novo hábito" />
          <button className="label !text-[10px] shrink-0 disabled:opacity-30" disabled={agBusy || !nh.trim()} style={{ color: SYS }}>ADICIONAR</button>
        </form>

                {/* Rotina: linha do tempo do dia com o marcador de agora */}
                <div className="flex items-baseline justify-between mt-5 mb-2"><p className="label !text-[9px] min-w-0">Rotina de hoje{google ? " · Google Agenda" : ""}</p><Link href="/agenda" className="label !text-[9px] underline underline-offset-4">agenda</Link></div>
                <ol className="relative ml-[56px] border-l border-white/[.08]">
                  {timed.map((m, i) => { const late = !m.done && m.start_time!.slice(0, 5) < nowHm; return (
                    <li key={m.id} className="relative">
                      {i === nowIdx && <div aria-label={`Agora, ${nowHm}`} className="relative -ml-px flex items-center gap-2 py-1.5"><span className="absolute -left-[56px] w-[44px] text-right num text-[10px] font-bold text-[#ff453a]">{nowHm}</span><i className="h-2.5 w-2.5 -translate-x-[5px] rounded-full bg-[#ff453a] shadow-[0_0_10px_#ff453a]" /><i className="h-px flex-1 bg-[#ff453a]/60" /></div>}
                      <span className="absolute -left-[56px] top-3.5 w-[44px] text-right font-mono text-[11px] tabular-nums" style={{ color: late ? "#ff8a80" : m.done ? "#6b6b70" : "#a1a1a6" }}>{m.start_time!.slice(0, 5)}</span>
                      <button onClick={() => startAg(async () => { toggleAg({ id: m.id, done: !m.done }); if (m.source !== "refeicao") { const n = agenda.filter((x) => x.source !== "refeicao" && x.done).length; if (!m.done && n < 8) gain(10, m.title.slice(0, 40)); else if (m.done && n <= 8) gain(-10); } const e = m.source === "google" ? await setGoogleDone(m.id.slice(2), date, !m.done) : m.source === "refeicao" ? (await setMealDone(date, m.slot!, !m.done), null) : await setEventDone(m.id, !m.done); if (e) setAgErr(e); })} aria-pressed={m.done} className="press flex w-full items-center gap-3 py-2.5 pl-4 pr-1 text-left">
                        <i className="absolute -left-[5px] top-4 h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: m.done ? "#9cc2ff" : late ? "#ff8a80" : "rgba(255,255,255,.35)", background: m.done ? "#9cc2ff" : "#070708" }} />
                        <span className={`min-w-0 flex-1 text-[14px] leading-snug ${m.done ? "text-[#6b6b70] line-through decoration-1" : "text-[#f5f5f7]"}`}>{m.source === "google" && <b className="mr-1 text-[10px] font-bold text-[#8ab4f8]">G</b>}{m.source === "refeicao" && <span className="mr-1">🍽</span>}{m.title}</span>
                        <span className="grid h-6 w-6 shrink-0 place-items-center border" style={{ borderColor: m.done ? "#9cc2ff" : "rgba(255,255,255,.2)", background: m.done ? "#9cc2ff" : "transparent" }}>{m.done && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>
                      </button>
                    </li>); })}
                  {nowIdx === -1 && timed.length > 0 && <li className="relative -ml-px flex items-center gap-2 py-1.5" aria-label={`Agora, ${nowHm}`}><span className="absolute -left-[56px] w-[44px] text-right num text-[10px] font-bold text-[#ff453a]">{nowHm}</span><i className="h-2.5 w-2.5 -translate-x-[5px] rounded-full bg-[#ff453a] shadow-[0_0_10px_#ff453a]" /><i className="h-px flex-1 bg-[#ff453a]/60" /></li>}
                  {untimed.map((m) => (
                    <li key={m.id} className="relative">
                      <span className="absolute -left-[56px] top-3.5 w-[44px] text-right font-mono text-[10px] text-white/30">dia</span>
                      <button onClick={() => startAg(async () => { toggleAg({ id: m.id, done: !m.done }); if (m.source !== "refeicao") { const n = agenda.filter((x) => x.source !== "refeicao" && x.done).length; if (!m.done && n < 8) gain(10, m.title.slice(0, 40)); else if (m.done && n <= 8) gain(-10); } const e = m.source === "google" ? await setGoogleDone(m.id.slice(2), date, !m.done) : m.source === "refeicao" ? (await setMealDone(date, m.slot!, !m.done), null) : await setEventDone(m.id, !m.done); if (e) setAgErr(e); })} aria-pressed={m.done} className="press flex w-full items-center gap-3 py-2.5 pl-4 pr-1 text-left">
                        <i className="absolute -left-[5px] top-4 h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: m.done ? "#9cc2ff" : "rgba(255,255,255,.35)", background: m.done ? "#9cc2ff" : "#070708" }} />
                        <span className={`min-w-0 flex-1 text-[14px] leading-snug ${m.done ? "text-[#6b6b70] line-through decoration-1" : "text-[#f5f5f7]"}`}>{m.source === "google" && <b className="mr-1 text-[10px] font-bold text-[#8ab4f8]">G</b>}{m.title}</span>
                        <span className="grid h-6 w-6 shrink-0 place-items-center border" style={{ borderColor: m.done ? "#9cc2ff" : "rgba(255,255,255,.2)", background: m.done ? "#9cc2ff" : "transparent" }}>{m.done && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>
                      </button>
                    </li>))}
                </ol>
                <ul className="mt-2 grid grid-cols-1 min-w-0 border border-dashed border-white/[.12] rounded-[10px] overflow-hidden">
          <li>
            <form className="flex min-w-0 items-center gap-2 px-3 min-h-[54px]" onSubmit={(e) => { e.preventDefault(); const t = nt.trim(); if (!t) return; startAg(async () => { const x = await addTask(t, date, tm || null); if (x) setAgErr(x); else { setNt(""); setTm(""); setAgErr(""); } }); }}>
              <span aria-hidden className="grid place-items-center h-6 w-6 shrink-0 border border-dashed border-white/25 text-white/40">+</span>
              <input size={1} className="flex-1 min-w-0 bg-transparent text-[14px] outline-none placeholder:text-white/35" placeholder="Nova missão…" value={nt} onChange={(e) => setNt(e.target.value)} maxLength={120} aria-label="Nova missão" />
              <input type="time" className="w-[64px] min-w-0 shrink-0 bg-transparent text-[12px] text-white/60 outline-none [&::-webkit-calendar-picker-indicator]:hidden" value={tm} onChange={(e) => setTm(e.target.value)} aria-label="Horário (opcional)" />
              <button className="label !text-[10px] shrink-0 disabled:opacity-30" disabled={agBusy || !nt.trim()} style={{ color: SYS }}>OK</button>
            </form>
          </li>
                </ul>
                {agErr && <p className="text-[12px] mt-1.5" style={{ color: "#ffb21e" }}>{agErr}</p>}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-start justify-between gap-3 mt-4 text-[12px]">
          <p className="text-white/60 leading-snug">{full ? `${streak} ${streak === 1 ? "dia" : "dias"} 100% seguidos · recorde ${best}` : `Hábitos incompletos à meia-noite zeram a sequência de ${streak} ${streak === 1 ? "dia" : "dias"}.`}</p>
          {!full && <p className="font-mono shrink-0" style={{ color: "#ffb21e" }}>+{(items.length - doneCount) * 10 + 50} XP</p>}
        </div>
      </div>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Editar hábitos do dia"><Editor items={items} onClose={() => setEditing(false)} /></Sheet>
    </section>
  );
}

/** Tempo até a meia-noite de São Paulo. */
function useCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  if (now == null) return "--:--:--";
  const sp = new Date(now - 3 * 36e5), end = Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth(), sp.getUTCDate() + 1) + 3 * 36e5;
  const ms = Math.max(0, end - now), h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
