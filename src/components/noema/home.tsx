"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createNoema, deleteNoema, reviewConcept } from "@/app/(app)/estudos/noema/actions";
import { grade, INTENSITY, LEVELS, STATUS_LABEL, type Intensity, type Level, type Status } from "@/lib/noema";
import { useSpeech } from "./speech";

export type SessionCard = { id: string; topic: string; level: Level; created_at: string; state: string; score: number | null };
export type Due = { id: string; concept: string; topic: string; due_at: string; step: number };

const PREP = ["Buscando fontes verificáveis…", "Lendo resumos de estudos…", "Extraindo conceitos…", "Compondo a sua revista…"];

export function NoemaHome({ sessions, due, ready }: { sessions: SessionCard[]; due: Due[]; ready: boolean }) {
  const router = useRouter(), reduce = useReducedMotion();
  const [open, setOpen] = useState(false), [topic, setTopic] = useState(""), [goal, setGoal] = useState(""), [level, setLevel] = useState<Level>("intermediario"), [minutes, setMinutes] = useState(20), [intensity, setIntensity] = useState<Intensity>("balanced");
  const [err, setErr] = useState(""), [pending, start] = useTransition(), [prep, setPrep] = useState(0);
  const create = () => start(async () => {
    setErr(""); const t = setInterval(() => setPrep((p) => Math.min(PREP.length - 1, p + 1)), 3500);
    const r = await createNoema({ topic, goal, level, minutes, intensity }); clearInterval(t); setPrep(0);
    if (r.error) return setErr(r.error); router.push(`/estudos/noema/${r.id}`);
  });
  const done = sessions.filter((s) => s.score !== null), avg = done.length ? Math.round(done.reduce((a, s) => a + (s.score ?? 0), 0) / done.length) : null;

  return (
    <div className="noema-root relative -mx-4 min-h-[85dvh] overflow-hidden rounded-none bg-[var(--nv-void)] px-4 pb-16 text-[var(--nv-ivory)] md:mx-0 md:rounded-[28px] md:px-10">
      {/* Órbitas de fundo */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <motion.span className="absolute left-1/2 top-[38%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--nv-violet)]/20" animate={reduce ? {} : { rotate: 360 }} transition={{ repeat: Infinity, duration: 80, ease: "linear" }}><span className="absolute -top-1.5 left-1/2 h-3 w-3 rounded-full bg-[var(--nv-lav)] shadow-[0_0_20px_var(--nv-lav)]" /></motion.span>
        <motion.span className="absolute left-1/2 top-[38%] h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--nv-lav)]/10" animate={reduce ? {} : { rotate: -360 }} transition={{ repeat: Infinity, duration: 140, ease: "linear" }}><span className="absolute left-0 top-1/2 h-2 w-2 rounded-full bg-[var(--nv-violet)]" /></motion.span>
        <span className="absolute left-1/2 top-[38%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--nv-violet)]/20 blur-[100px]" />
      </div>

      <header className="relative flex items-center justify-between pt-6">
        <p className="font-[family-name:var(--nf-display)] text-xl font-bold tracking-tight">NOEMA<span className="text-[var(--nv-violet)]">.</span></p>
        <p className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Pense · Explique · Domine</p>
      </header>

      {!ready && <p role="alert" className="relative mt-6 rounded-2xl border border-[#ffb3c1]/40 bg-[#ff6b8a]/10 p-4 text-[14px]">Rode a migração <b>20261209000000_noema.sql</b> no Supabase para ativar o NOEMA.</p>}

      {/* Botão central estilo jogo */}
      <section className="relative grid place-items-center pb-8 pt-14 text-center">
        <p className="font-[family-name:var(--nf-serif)] text-[clamp(1.4rem,3vw,2rem)] italic text-[var(--nv-moon)]/85">Você estuda muito. Mas quanto realmente aprende?</p>
        <motion.button onClick={() => setOpen(true)} whileHover={reduce ? {} : { scale: 1.04 }} whileTap={{ scale: 0.96 }} aria-haspopup="dialog"
          className="relative mt-10 grid h-56 w-56 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#B794F6,#8B5CF6_45%,#3b2470)] shadow-[0_0_80px_-10px_#8B5CF6,inset_0_0_40px_#ffffff30] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[var(--nv-lav)] sm:h-64 sm:w-64">
          {!reduce && <motion.span aria-hidden className="absolute inset-0 rounded-full border-2 border-[var(--nv-moon)]/60" animate={{ scale: [1, 1.18], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} />}
          <span className="font-[family-name:var(--nf-display)] text-[26px] font-bold leading-tight text-white">Começar<br />sessão</span>
        </motion.button>
        <div className="mt-10 grid w-full max-w-xl grid-cols-3 gap-3 font-[family-name:var(--nf-mono)]">
          {[["Sessões", done.length], ["Média", avg === null ? "—" : `${avg} · ${grade(avg)}`], ["Revisões hoje", due.length]].map(([l, v]) => <div key={String(l)} className="rounded-2xl border border-[var(--nv-moon)]/12 bg-[var(--nv-amethyst)]/60 px-3 py-3 backdrop-blur"><p className="text-[20px] font-bold text-[var(--nv-moon)]">{v}</p><p className="text-[10px] uppercase tracking-[.2em] text-[var(--nv-ivory)]/45">{l}</p></div>)}
        </div>
      </section>

      {due.length > 0 && <Reviews due={due} />}

      <section className="relative mt-10">
        <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Suas investigações</p>
        {sessions.length === 0 ? <p className="mt-3 text-[14px] text-[var(--nv-ivory)]/50">Nenhuma sessão ainda. A primeira leva uns 20 minutos de leitura e até 15 de fala.</p> : (
          <ul className="mt-3 space-y-2">{sessions.map((s, i) => (
            <motion.li key={s.id} initial={reduce ? false : { x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.04 }} className="group flex items-center gap-3 rounded-[18px] border border-[var(--nv-moon)]/10 bg-[var(--nv-amethyst)]/70 pr-3 transition hover:translate-x-1 hover:border-[var(--nv-violet)]">
              <Link href={`/estudos/noema/${s.id}`} className="flex min-h-16 flex-1 items-center gap-4 px-4 py-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--nv-violet)] font-[family-name:var(--nf-display)] text-[15px] font-bold text-[var(--nv-moon)]">{s.score === null ? "…" : grade(s.score)}</span>
                <span className="min-w-0"><span className="block truncate font-[family-name:var(--nf-display)] text-[17px] font-semibold">{s.topic}</span><span className="block font-[family-name:var(--nf-mono)] text-[11px] text-[var(--nv-ivory)]/45">{LEVELS[s.level]} · {new Date(s.created_at).toLocaleDateString("pt-BR")} · {s.score === null ? "em andamento" : `${s.score}/100`}</span></span>
              </Link>
              <button aria-label={`Apagar ${s.topic}`} onClick={() => { if (confirm("Apagar esta sessão e suas revisões?")) deleteNoema(s.id).then(() => router.refresh()); }} className="rounded-full px-2 py-1 text-[12px] text-[var(--nv-ivory)]/30 opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:text-[#ff6b8a]">✕</button>
            </motion.li>))}</ul>)}
      </section>

      <AnimatePresence>{open && (
        <motion.div role="dialog" aria-modal aria-label="Nova sessão" className="fixed inset-0 z-[80] grid place-items-center bg-[#100C18]/85 p-4 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onKeyDown={(e) => e.key === "Escape" && !pending && setOpen(false)}>
          <motion.div initial={reduce ? false : { y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} className="noema-root w-full max-w-xl rounded-[28px] border border-[var(--nv-moon)]/15 bg-[var(--nv-amethyst)] p-6 text-[var(--nv-ivory)]">
            {pending ? (
              <div className="py-10 text-center" aria-live="polite">
                <motion.div className="mx-auto h-20 w-20 rounded-full border-2 border-[var(--nv-violet)] border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} />
                <p className="mt-6 font-[family-name:var(--nf-display)] text-xl">Estamos organizando sua investigação.</p>
                <p className="mt-2 font-[family-name:var(--nf-mono)] text-[12px] text-[var(--nv-lav)]">{PREP[prep]}</p>
              </div>
            ) : (<>
              <label htmlFor="nt" className="font-[family-name:var(--nf-display)] text-2xl font-semibold">O que você quer compreender hoje?</label>
              <input id="nt" autoFocus value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && topic.trim().length > 1 && create()} placeholder="ex.: memória de trabalho, juros compostos, fotossíntese" className="mt-4 w-full rounded-2xl border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] px-4 py-3.5 text-[17px] outline-none focus:border-[var(--nv-violet)]" />
              <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Objetivo (opcional): ex.: entender para a prova de sexta" className="mt-3 w-full rounded-2xl border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] px-4 py-3 text-[14px] outline-none focus:border-[var(--nv-violet)]" />
              <fieldset className="mt-5"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Nível</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">{(Object.keys(LEVELS) as Level[]).map((k) => <button key={k} aria-pressed={level === k} onClick={() => setLevel(k)} className={`min-h-11 rounded-xl text-[13px] ${level === k ? "bg-[var(--nv-violet)] text-white" : "border border-[var(--nv-moon)]/15"}`}>{LEVELS[k]}</button>)}</div></fieldset>
              <fieldset className="mt-4"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Imersão: {minutes} min</legend>
                <input type="range" min={10} max={30} step={5} value={minutes} onChange={(e) => setMinutes(+e.target.value)} className="mt-2 w-full accent-[#8B5CF6]" aria-label="Minutos de imersão" /></fieldset>
              <fieldset className="mt-4"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Visual</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">{(Object.keys(INTENSITY) as Intensity[]).map((k) => <button key={k} aria-pressed={intensity === k} onClick={() => setIntensity(k)} className={`min-h-11 rounded-xl text-[13px] ${intensity === k ? "bg-[var(--nv-violet)] text-white" : "border border-[var(--nv-moon)]/15"}`}>{INTENSITY[k]}</button>)}</div></fieldset>
              {err && <p role="alert" className="mt-4 text-[13px] text-[#ffb3c1]">{err}</p>}
              <div className="mt-6 flex justify-between gap-3"><button onClick={() => setOpen(false)} className="min-h-12 rounded-full px-5 text-[14px] text-[var(--nv-ivory)]/60">Cancelar</button>
                <button onClick={create} disabled={topic.trim().length < 2} className="min-h-12 rounded-full bg-[var(--nv-violet)] px-6 font-[family-name:var(--nf-display)] font-semibold text-white shadow-[0_0_40px_-8px_#8B5CF6] disabled:opacity-40">Preparar investigação</button></div>
              <p className="mt-4 text-[11px] text-[var(--nv-ivory)]/40">Fontes reais via OpenAlex e Wikipédia. A IA só cita o que encontrou; sem fontes suficientes, a sessão não é criada.</p>
            </>)}
          </motion.div>
        </motion.div>)}</AnimatePresence>
    </div>
  );
}

function Reviews({ due }: { due: Due[] }) {
  const router = useRouter(), [cur, setCur] = useState<Due | null>(null), [text, setText] = useState(""), [res, setRes] = useState<{ status: Status; feedback: string; due: string } | null>(null), [err, setErr] = useState(""), [pending, start] = useTransition();
  const sp = useSpeech();
  return (
    <section className="relative mt-6 rounded-[24px] border border-[var(--nv-violet)]/40 bg-[var(--nv-violet)]/10 p-5">
      <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">O que permaneceu depois de alguns dias?</p>
      {!cur ? <ul className="mt-3 flex flex-wrap gap-2">{due.map((d) => <li key={d.id}><button onClick={() => { setCur(d); setText(""); setRes(null); setErr(""); }} className="min-h-11 rounded-full bg-[var(--nv-amethyst)] px-4 text-[13px] hover:bg-[var(--nv-violet)]/30">{d.concept} <span className="text-[var(--nv-ivory)]/45">· {d.topic}</span></button></li>)}</ul> : (
        <div className="mt-3">
          <p className="font-[family-name:var(--nf-display)] text-xl">Explique sem consultar: <b className="text-[var(--nv-moon)]">{cur.concept}</b></p>
          {!res ? (<>
            <textarea value={sp.text || text} onChange={(e) => { sp.setText(""); setText(e.target.value); }} rows={4} aria-label="Sua explicação" className="mt-3 w-full rounded-2xl border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] p-4 font-[family-name:var(--nf-serif)] text-[16px] outline-none focus:border-[var(--nv-violet)]" />
            {err && <p role="alert" className="mt-2 text-[13px] text-[#ffb3c1]">{err}</p>}
            <div className="mt-3 flex flex-wrap justify-between gap-2">
              <div className="flex gap-2"><button onClick={() => setCur(null)} className="min-h-11 rounded-full px-4 text-[13px] text-[var(--nv-ivory)]/60">Voltar</button>{sp.supported && <button onClick={() => (sp.listening ? sp.stop() : sp.start())} className="min-h-11 rounded-full border border-[var(--nv-moon)]/20 px-4 text-[13px]">{sp.listening ? "⏹ Parar" : "🎙 Falar"}</button>}</div>
              <button disabled={pending} onClick={() => { sp.stop(); start(async () => { const r = await reviewConcept(cur.id, sp.text || text); if (r.error) return setErr(r.error); setRes({ status: r.status!, feedback: r.feedback!, due: r.due! }); }); }} className="min-h-11 rounded-full bg-[var(--nv-violet)] px-5 text-[14px] font-semibold text-white disabled:opacity-40">{pending ? "Avaliando…" : "Conferir"}</button>
            </div></>) : (
            <div className="mt-3"><p className="text-[15px]"><b>{STATUS_LABEL[res.status]}.</b> {res.feedback}</p><p className="mt-2 font-[family-name:var(--nf-mono)] text-[12px] text-[var(--nv-lav)]">Próxima revisão: {new Date(res.due + "T12:00:00").toLocaleDateString("pt-BR")}</p>
              <button onClick={() => { setCur(null); router.refresh(); }} className="mt-3 min-h-11 rounded-full bg-[var(--nv-violet)] px-5 text-[14px] font-semibold text-white">Continuar</button></div>)}
        </div>)}
    </section>
  );
}
