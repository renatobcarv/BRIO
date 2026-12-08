"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { addJournal, toggleChapter } from "@/app/(app)/espiritual/actions";
import { BOOKS } from "@/lib/bible";
import { useXp } from "@/components/game/xp";
import { periodOf, glow } from "./scene";
import { chime } from "./sound";
import { ReflectCard } from "./reflect";

// Perguntas de reflexão (autoria própria, sem citar textos). Uma por dia.
const Q = [
  "Pelo que você é grato a Jeová hoje, de forma bem específica?",
  "Que qualidade de Jeová você percebeu em algo pequeno esta semana?",
  "Que pessoa você pode encorajar hoje, e como?",
  "O que está pesando no seu coração que você ainda não entregou em oração?",
  "Que decisão de hoje mostraria que o Reino vem em primeiro lugar?",
  "Que ponto do seu estudo recente você pode aplicar ainda hoje?",
  "Onde você precisa de mais paciência, e com quem?",
  "Que pensamento você quer vigiar hoje?",
  "Qual promessa de Jeová mais te dá força agora?",
  "O que você aprendeu com uma dificuldade recente?",
  "Como sua família pode sentir o amor de Jeová por meio de você hoje?",
  "Que conversa no ministério você quer preparar melhor?",
  "Que hábito te aproxima de Jeová e merece mais espaço?",
  "Pelo que você quer pedir perdão e o que vai fazer diferente?",
];
const GREET = { amanhecer: "Bom dia", dia: "Bom dia", entardecer: "Boa tarde", noite: "Boa noite" } as const;
const wol = (b: number, c: number) => `https://wol.jw.org/pt/wol/b/r5/lp-t/nwtsty/${b}/${c}`;
const ARCS = [
  { k: "leitura", label: "Leitura", color: "#9fd0f5" },
  { k: "estudo", label: "Estudo", color: "#f2dfae" },
  { k: "oracao", label: "Oração", color: "#c9b8f0" },
  { k: "gratidao", label: "Gratidão", color: "#8fcf8a" },
] as const;
type K = (typeof ARCS)[number]["k"];

export function TodayRoom({ today, done: done0, studyMin, next, week, plan }: {
  today: string; done: Record<K, boolean>; studyMin: number; next: { b: number; c: number } | null;
  week: { date: string; on: boolean }[]; plan: { todayTarget: number; diff: number } | null;
}) {
  const reduce = useReducedMotion(), { gain } = useXp();
  const [done, setDone] = useState(done0), [panel, setPanel] = useState<"oracao" | "gratidao" | null>(null), [reflect, setReflect] = useState<{ b: number; c: number } | null>(null);
  const [period, setPeriod] = useState<keyof typeof GREET>("dia");
  useEffect(() => { const d = new Date(); setPeriod(periodOf(d.getHours() + d.getMinutes() / 60)); }, []);
  const day = Math.floor(Date.parse(today + "T12:00:00Z") / 864e5), q = Q[day % Q.length];
  const n = Object.values(done).filter(Boolean).length, all = n === 4;
  const complete = (k: K, e?: { clientX: number; clientY: number }) => {
    if (done[k]) return; setDone((d) => ({ ...d, [k]: true })); chime(); glow(e?.clientX, e?.clientY);
    if (n + 1 === 4) setTimeout(() => { for (let i = 0; i < 5; i++) setTimeout(() => glow(window.innerWidth * (0.2 + Math.random() * 0.6), window.innerHeight * (0.25 + Math.random() * 0.4)), i * 220); }, 300);
  };
  const [, start] = useTransition();
  const readNext = (e: React.MouseEvent) => { if (!next) return; const at = next; start(async () => { await toggleChapter(at.b, at.c, true); }); complete("leitura", e); setReflect(at); };
  const weekOn = week.filter((w) => w.on).length;
  const dateLabel = new Date(today + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="span-all grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Saudação e pergunta do dia */}
      <section className="pt-2 lg:col-span-2">
        <motion.p initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-[12px] uppercase tracking-[.3em] text-[var(--rc-gold)]/80">{dateLabel}</motion.p>
        <motion.h1 initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="rc-serif mt-1 text-[clamp(2.8rem,7vw,5rem)] font-semibold leading-[.95] text-[var(--rc-ivory)] [text-shadow:0_4px_30px_rgba(0,0,0,.5)]">{GREET[period]}.</motion.h1>
        <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 1.2 }}
          className="rc-serif mt-4 max-w-[34ch] text-[clamp(1.35rem,2.6vw,1.9rem)] italic leading-snug text-white/90 [text-shadow:0_2px_20px_rgba(0,0,0,.6)]">{q}</motion.p>
      </section>

      {/* Anel do dia */}
      <section className="rc-glass relative overflow-hidden p-6">
        <p className="label">Dia com Jeová</p>
        <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row">
          <DayRing done={done} all={all} />
          <ul className="grid w-full gap-2">
            {ARCS.map((a) => {
              const ok = done[a.k], act = a.k === "leitura" ? (next ? readNext : undefined) : a.k === "oracao" || a.k === "gratidao" ? () => setPanel(a.k as "oracao" | "gratidao") : undefined;
              const inner = <><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition" style={{ borderColor: a.color, background: ok ? a.color : "transparent" }}>{ok && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0b130d" strokeWidth="3.5" aria-hidden><path d="M5 12l5 5L20 7" /></svg>}</span>
                <span className={`flex-1 text-[15px] ${ok ? "text-white" : "text-white/75"}`}>{a.label}</span>
                <span className="text-[12px] text-white/45">{ok ? "feito" : a.k === "leitura" && next ? `${BOOKS[next.b - 1][0]} ${next.c}` : a.k === "estudo" ? `${studyMin} min` : "fazer →"}</span></>;
              return <li key={a.k}>{a.k === "estudo" ? <Link href="/espiritual?aba=estudo" className="flex min-h-12 items-center gap-3 rounded-[14px] px-3 hover:bg-white/[.06]">{inner}</Link>
                : <button type="button" disabled={ok || !act} onClick={act} className="flex min-h-12 w-full items-center gap-3 rounded-[14px] px-3 text-left hover:bg-white/[.06] disabled:hover:bg-transparent">{inner}</button>}</li>;
            })}
          </ul>
        </div>
        <AnimatePresence>{all && <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rc-serif mt-4 text-center text-[20px] italic text-[var(--rc-gold)]">Dia completo. Que paz.</motion.p>}</AnimatePresence>
      </section>

      {/* Continuar a leitura */}
      {next && (
        <section className="rc-glass relative overflow-hidden p-6">
          <span aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(159,208,245,.28),transparent_70%)]" />
          <p className="label">Sua leitura de hoje</p>
          <p className="rc-serif mt-1 text-[46px] font-semibold leading-none">{BOOKS[next.b - 1][0]} <span className="text-[var(--rc-sky)]">{next.c}</span></p>
          {plan && <p className="mt-2 text-[13px] text-white/65">Meta do plano: {plan.todayTarget} {plan.todayTarget === 1 ? "capítulo" : "capítulos"} hoje · {plan.diff >= 0 ? <span className="text-[var(--rc-moss)]">em dia{plan.diff > 0 ? ` (+${plan.diff})` : ""}</span> : <span className="text-[var(--rc-gold)]">faltam {-plan.diff} para ficar em dia</span>}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <a className="btn" href={wol(next.b, next.c)} target="_blank" rel="noopener noreferrer">Abrir na Bíblia ↗</a>
            <button className="btn btn-accent" onClick={readNext}>Li este capítulo</button>
            <Link className="btn" href="/espiritual?aba=biblia">Ver a Bíblia</Link>
          </div>
        </section>)}

      {/* Constância da semana (meta de 5 de 7: um dia perdido não apaga nada) */}
      <section className="rc-glass p-6">
        <p className="label">Constância da semana</p>
        <div className="mt-4 flex items-end justify-between gap-2">
          {week.map((w, i) => (
            <div key={w.date} className="flex flex-1 flex-col items-center gap-2">
              <motion.span initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1 + i * 0.06, type: "spring", stiffness: 260, damping: 16 }}
                className={`grid aspect-square w-full max-w-11 place-items-center rounded-full border ${w.on ? "border-transparent bg-[var(--rc-moss)] shadow-[0_0_18px_rgba(143,207,138,.6)]" : "border-white/20 bg-white/[.04]"} ${w.date === today ? "ring-2 ring-white/60 ring-offset-2 ring-offset-transparent" : ""}`}>
                {w.on && <span className="text-[13px] text-[#0b130d]">✓</span>}
              </motion.span>
              <span className="text-[11px] uppercase text-white/50">{new Date(w.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short" }).slice(0, 3)}</span>
            </div>))}
        </div>
        <p className="mt-4 text-[14px] text-white/75">{weekOn >= 5 ? "Semana firme. Constância é o que dá raiz." : `${weekOn} de 5 dias nesta semana. Um passo hoje já conta.`}</p>
      </section>

      {/* Oração e gratidão */}
      <section className="rc-glass p-6">
        <div className="flex gap-1 rounded-full bg-black/25 p-1" role="tablist">
          {(["oracao", "gratidao"] as const).map((k) => <button key={k} role="tab" aria-selected={(panel ?? "oracao") === k} onClick={() => setPanel(k)}
            className={`flex-1 rounded-full py-2 text-[14px] transition ${(panel ?? "oracao") === k ? "bg-white/90 text-black" : "text-white/70"}`}>{k === "oracao" ? "Oração" : "Gratidão"}</button>)}
        </div>
        <Writer key={panel ?? "oracao"} kind={panel ?? "oracao"} done={done[panel ?? "oracao"]} onDone={(e) => { complete(panel ?? "oracao", e); if ((panel ?? "oracao") === "gratidao") gain(10, "Gratidão", "#8fcf8a"); }} />
      </section>

      <ReflectCard at={reflect} onClose={() => setReflect(null)} />
    </div>
  );
}

function DayRing({ done, all }: { done: Record<K, boolean>; all: boolean }) {
  const R = 64, C = 2 * Math.PI * R, seg = C / 4, gap = 10;
  return (
    <div className="relative h-[170px] w-[170px] shrink-0">
      <svg viewBox="0 0 170 170" className="h-full w-full -rotate-90" aria-hidden>
        {ARCS.map((a, i) => <circle key={a.k} cx="85" cy="85" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${seg - gap} ${C}`} strokeDashoffset={-i * seg} />)}
        {ARCS.map((a, i) => <motion.circle key={a.k + "on"} cx="85" cy="85" r={R} fill="none" stroke={a.color} strokeWidth="12" strokeLinecap="round" strokeDashoffset={-i * seg}
          initial={false} animate={{ strokeDasharray: done[a.k] ? `${seg - gap} ${C}` : `0 ${C}` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} style={{ filter: `drop-shadow(0 0 6px ${a.color})` }} />)}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><p className="rc-serif text-[44px] font-semibold leading-none">{Object.values(done).filter(Boolean).length}<span className="text-[22px] text-white/50">/4</span></p>
          <p className="text-[11px] uppercase tracking-[.2em] text-white/55">{all ? "completo" : "hoje"}</p></div>
      </div>
      {all && <motion.span aria-hidden className="absolute inset-0 rounded-full" initial={{ boxShadow: "0 0 0px 0px rgba(242,223,174,0)" }} animate={{ boxShadow: ["0 0 40px 10px rgba(242,223,174,.45)", "0 0 70px 24px rgba(242,223,174,.25)", "0 0 40px 10px rgba(242,223,174,.45)"] }} transition={{ duration: 4, repeat: Infinity }} />}
    </div>
  );
}

function Writer({ kind, done, onDone }: { kind: "oracao" | "gratidao"; done: boolean; onDone: (e?: { clientX: number; clientY: number }) => void }) {
  const [g, setG] = useState(["", "", ""]), [t, setT] = useState(""), [pending, start] = useTransition(), [err, setErr] = useState<string | null>(null), [ok, setOk] = useState(false);
  if (ok || (done && kind === "gratidao")) return <p className="rc-serif mt-6 text-center text-[22px] italic text-[var(--rc-moss)]">{kind === "gratidao" ? "Gratidão guardada hoje." : "Guardado. Ele ouve."}</p>;
  const save = (e: React.MouseEvent) => { const pt = { clientX: e.clientX, clientY: e.clientY }; start(async () => {
    try {
      if (kind === "gratidao") await addJournal("gratidao", `## Gratidão\n${g.filter((x) => x.trim()).map((x) => `- ${x.trim()}`).join("\n")}`);
      else await addJournal("oracao", t.trim());
      setOk(true); onDone(pt);
    } catch { setErr("Não consegui salvar. Tente de novo."); }
  }); };
  return (
    <div className="mt-4">
      {kind === "gratidao"
        ? <div className="grid gap-2">{g.map((v, i) => <input key={i} className="field" placeholder={["Hoje agradeço por…", "Também por…", "E por…"][i]} value={v} onChange={(e) => setG(g.map((x, k) => (k === i ? e.target.value : x)))} />)}</div>
        : <textarea className="field w-full" rows={3} value={t} onChange={(e) => setT(e.target.value)} placeholder={done ? "Mais um motivo de oração…" : "Um motivo de oração para hoje: por quem, pelo quê…"} />}
      {err && <p role="alert" className="mt-2 text-[13px] text-[#ff8a80]">{err}</p>}
      <button className="btn btn-accent mt-3 w-full" disabled={pending || (kind === "gratidao" ? !g.some((x) => x.trim()) : !t.trim())} onClick={save}>{kind === "gratidao" ? "Guardar gratidão" : "Guardar motivo de oração"}</button>
    </div>
  );
}
