"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { fx, sfx } from "./fx";
import { assessRecall, contestCorrection, fillCollage, fillVideos, saveCheckpoint, submitAnswers, type Report } from "@/app/(app)/estudos/noema/actions";
import { clockNow, clockPause, clockResume, grade, LEVELS, RUBRIC, RUBRIC_LABEL, STATUS_LABEL, toMarkdown, type Assessment, type Clock, type Plan, type Source, type Stage, type Status } from "@/lib/noema";
import { Cite, Editorial } from "./editorial";
import { useSpeech, useTTS } from "./speech";
import { Kinetic } from "./stage";

export type NoemaRow = { id: string; topic: string; level: keyof typeof LEVELS; goal: string | null; minutes: number; intensity: "immersive" | "balanced" | "focus"; sources: Source[]; plan: Plan; checkpoint: { stage?: Stage; elapsedMs?: number; recallMs?: number; draft?: string }; transcript: string | null; assessment: Assessment | null; report: Report | null };

const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const ST_COLOR: Record<Status, string> = { demonstrado: "#8B5CF6", parcial: "#B794F6", ausente: "#6b6280", incorreto: "#ff6b8a", incerto: "#E9D5FF" };
const STEPS: [Stage, string][] = [["briefing", "Briefing"], ["immersion", "Imersão"], ["recall", "Explicação"], ["transcript", "Revisão do texto"], ["challenge", "Desafio"], ["debrief", "Resultado"]];

function useClock(initialMs: number) {
  const [c, setC] = useState<Clock>({ startedAt: null, elapsedMs: initialMs }), [, tick] = useState(0);
  useEffect(() => { if (!c.startedAt) return; const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, [c.startedAt]);
  return { ms: clockNow(c, Date.now()), running: !!c.startedAt, start: () => setC((x) => clockResume(x, Date.now())), pause: () => setC((x) => clockPause(x, Date.now())), reset: () => setC({ startedAt: null, elapsedMs: 0 }) };
}

function Btn({ children, onClick, disabled, kind = "primary", className = "" }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; kind?: "primary" | "ghost"; className?: string }) {
  return <button onClick={onClick} disabled={disabled} className={`min-h-12 rounded-full px-6 font-[family-name:var(--nf-display)] text-[15px] font-semibold transition active:scale-[.97] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nv-lav)] ${kind === "primary" ? "nv-glass bg-[var(--nv-violet)]/70 text-white shadow-[0_0_40px_-8px_var(--nv-violet)] hover:-translate-y-0.5" : "nv-glass text-[var(--nv-ivory)] hover:-translate-y-0.5"} ${className}`}>{children}</button>;
}

export function NoemaSession({ row }: { row: NoemaRow }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>(row.report ? "debrief" : row.checkpoint.stage ?? "briefing");
  const [assessment, setAssessment] = useState<Assessment | null>(row.assessment), [report, setReport] = useState<Report | null>(row.report);
  const [err, setErr] = useState(""), [pending, start] = useTransition();
  const study = useClock(row.checkpoint.elapsedMs ?? 0), recallClock = useClock(row.checkpoint.recallMs ?? 0);
  const sp = useSpeech();
  const [draft, setDraft] = useState(row.checkpoint.draft ?? row.transcript ?? ""), [hideTimer, setHideTimer] = useState(false), [typing, setTyping] = useState(false);
  const [qi, setQi] = useState(0), [answers, setAnswers] = useState<string[]>([]);
  const host = useRef<HTMLDivElement>(null);
  // Sessões sem imagens (antigas, ou tema sem artigo na Wikipédia) buscam a colagem ao abrir.
  const [images, setImages] = useState(row.plan.collage ?? []);
  const [vids, setVids] = useState(row.plan.videos ?? []);
  useEffect(() => { if (row.intensity !== "focus" && !row.plan.videos) fillVideos(row.id).then((r) => r.videos && setVids(r.videos)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [row.id]);
  useEffect(() => { if (row.intensity !== "focus" && images.length < 8) fillCollage(row.id).then((r) => r.collage?.length && setImages(r.collage)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [row.id]);
  // Tema da sessão vira a arte de fundo; cada troca de etapa dobra a luz e soa; o resultado é celebrado.
  useEffect(() => { fx("theme", 0, 0, row.plan.theme ?? "geral"); return () => fx("theme", 0, 0, "orbita"); }, [row.plan.theme]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } fx("warp"); sfx.step(); if (stage === "debrief") setTimeout(() => { sfx.success(); fx("success"); }, 700); }, [stage]);
  useEffect(() => { if (err) sfx.error(); }, [err]);
  const go = (s: Stage, extra: { draft?: string } = {}) => { setStage(s); setErr(""); saveCheckpoint(row.id, { stage: s, elapsedMs: study.ms, recallMs: recallClock.ms, ...extra }); document.querySelector("[data-noema-scroll]")?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); };

  // Salva o progresso a cada 20 s e ao sair da página.
  const live = useRef({ stage, ms: study.ms, rms: recallClock.ms }); live.current = { stage, ms: study.ms, rms: recallClock.ms };
  useEffect(() => { const id = setInterval(() => { if (live.current.stage !== "debrief") saveCheckpoint(row.id, { stage: live.current.stage, elapsedMs: live.current.ms, recallMs: live.current.rms }); }, 20000); return () => clearInterval(id); }, [row.id]);
  useEffect(() => { if (stage === "immersion") study.start(); else study.pause(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stage]);
  useEffect(() => { if (sp.text) setDraft(sp.text); }, [sp.text]);

  const left = row.minutes * 60000 - study.ms, recallLeft = 15 * 60000 - recallClock.ms;
  const questions = assessment?.questions ?? [];

  const finishRecall = () => { sp.stop(); recallClock.pause(); go("transcript", { draft }); };
  const assess = () => start(async () => { const r = await assessRecall(row.id, draft); if (r.error) return setErr(r.error); setAssessment(r.assessment!); setQi(0); setAnswers([]); setStage("challenge"); });
  const finish = (ans: string[]) => start(async () => { const r = await submitAnswers(row.id, questions.map((q, i) => ({ conceptId: q.conceptId, question: q.question, answer: ans[i] ?? "" }))); if (r.error) return setErr(r.error); setReport(r.report!); setAssessment(r.report!.assessment); setStage("debrief"); });

  return (
    <>
    <div ref={host} className="relative min-h-[100dvh]">
      {/* Barra superior discreta */}
      <div className="sticky top-0 z-30 flex min-h-[68px] items-center gap-3 border-b border-[var(--nv-moon)]/10 bg-[var(--nv-void)]/85 py-2.5 pl-4 pr-40 backdrop-blur-xl sm:pr-56">
        <Link href="/estudos/noema" className="font-[family-name:var(--nf-display)] text-[15px] font-bold tracking-tight">NOEMA<span className="text-[var(--nv-violet)]">.</span></Link>
        <ol className="hidden flex-1 items-center justify-center gap-1 md:flex" aria-label="Etapas">{STEPS.map(([k, l], i) => { const on = k === stage, done = STEPS.findIndex((s) => s[0] === stage) > i; return <li key={k} aria-current={on ? "step" : undefined} className={`rounded-full px-3 py-1 font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.12em] ${on ? "bg-[var(--nv-violet)] text-white" : done ? "text-[var(--nv-lav)]" : "text-[var(--nv-ivory)]/35"}`}>{l}</li>; })}</ol>
        <span className="flex-1 md:hidden" />
        {stage === "immersion" && <span className="font-[family-name:var(--nf-mono)] text-[13px] tabular-nums text-[var(--nv-lav)]" aria-live="off">{left >= 0 ? fmt(left) : `+${fmt(-left)}`}</span>}
      </div>
      {err && <p role="alert" className="mx-auto mt-4 max-w-3xl rounded-2xl border border-[#ff6b8a]/50 bg-[#ff6b8a]/10 px-4 py-3 text-[14px]">{err}</p>}

      <AnimatePresence mode="wait">
        <motion.main key={stage} initial={reduce ? false : { opacity: 0, y: 60, scale: 0.94, rotateX: 8, filter: "blur(14px)" }} animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0, filter: "blur(0px)" }} exit={reduce ? undefined : { opacity: 0, y: -40, scale: 1.04, filter: "blur(10px)" }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} style={{ transformPerspective: 1200 }} className="mx-auto max-w-6xl px-4 pb-24 pt-8 md:px-8">
          {stage === "briefing" && (
            <section className="grid min-h-[70vh] place-items-center text-center">
              <div className="max-w-3xl">
                <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.35em] text-[var(--nv-lav)]">{LEVELS[row.level]} · {row.minutes} min de imersão · até 15 min de fala</p>
                <Kinetic text={row.topic} delay={0.2} className="mt-4 font-[family-name:var(--nf-display)] text-[clamp(2.8rem,8vw,6.5rem)] font-bold leading-[.92] tracking-tight" />
                <ul className="mx-auto mt-8 max-w-xl space-y-2 text-left text-[15px] text-[var(--nv-ivory)]/75">{row.plan.objectives.map((o, i) => <li key={i} className="flex gap-3"><span className="font-[family-name:var(--nf-mono)] text-[var(--nv-violet)]">0{i + 1}</span>{o}</li>)}</ul>
                <p className="mt-6 text-[13px] text-[var(--nv-ivory)]/50">{row.sources.length} fontes verificáveis · você vai explicar sem consulta depois</p>
                <div className="mt-8 flex flex-wrap justify-center gap-3"><Btn onClick={() => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); go("immersion"); }}>Explorar. Questionar. Conectar.</Btn></div>
              </div>
            </section>)}

          {stage === "immersion" && (
            <>
              <Editorial blocks={row.plan.blocks} sources={row.sources} intensity={row.intensity} collage={images} videos={vids} />
              <div className="sticky bottom-4 z-20 mt-16 flex flex-wrap items-center justify-center gap-3 rounded-full border border-[var(--nv-moon)]/15 bg-[#1a1326]/95 p-2 shadow-[0_20px_60px_-10px_rgba(0,0,0,.9),0_0_40px_-12px_#8B5CF6] backdrop-blur-xl md:mx-auto md:w-fit">
                <Btn kind="ghost" onClick={() => (study.running ? study.pause() : study.start())}>{study.running ? "Pausar" : "Retomar"}</Btn>
                <Btn onClick={() => go("recall")}>Estou pronto para explicar →</Btn>
              </div>
            </>)}

          {stage === "recall" && (
            <section className="grid min-h-[72vh] place-items-center text-center" aria-labelledby="rc">
              <div className="w-full max-w-2xl">
                <h1 id="rc" className="sr-only">Agora, explique com suas próprias palavras.</h1><Kinetic as="p" text="Agora, explique com suas próprias palavras." className="font-[family-name:var(--nf-display)] text-[clamp(1.8rem,4vw,2.8rem)] font-semibold leading-tight" />
                <p className="mt-3 text-[14px] text-[var(--nv-ivory)]/55">Os materiais estão ocultos. Fale como se ensinasse alguém: mecanismos, causas, exemplos. Nada é corrigido durante a fala.</p>
                {!typing ? (
                  <>
                    <div className="relative mx-auto mt-10 grid h-56 w-56 place-items-center">
                      <span aria-hidden className="absolute inset-0 rounded-full border border-[var(--nv-violet)]/30" />
                      <span aria-hidden className="absolute inset-6 rounded-full border border-[var(--nv-lav)]/20" />
                      <div aria-hidden className="flex h-24 items-center gap-[3px]">{sp.levels.map((v, i) => <span key={i} className="w-[3px] rounded-full bg-[var(--nv-lav)] transition-[height] duration-75" style={{ height: `${6 + v * 90}px`, opacity: sp.listening ? 0.4 + v : 0.25 }} />)}</div>
                      {sp.listening && <span className="absolute -top-2 flex items-center gap-2 rounded-full bg-[#ff3b5c] px-3 py-1 text-[11px] font-bold text-white"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />OUVINDO</span>}
                    </div>
                    {!hideTimer && <p className="mt-4 font-[family-name:var(--nf-mono)] text-[13px] tabular-nums text-[var(--nv-ivory)]/50">{fmt(recallLeft)} restantes</p>}
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      {!sp.listening ? <Btn onClick={() => { recallClock.start(); sp.start(); }} disabled={!sp.supported}>{recallClock.ms > 0 ? "Retomar fala" : "🎙 Começar a falar"}</Btn>
                        : <Btn kind="ghost" onClick={() => { sp.stop(); recallClock.pause(); }}>Pausar</Btn>}
                      <Btn kind="ghost" onClick={finishRecall} disabled={!draft.trim()}>Terminar</Btn>
                    </div>
                    <div className="mt-5 flex flex-wrap justify-center gap-4 text-[12px] text-[var(--nv-ivory)]/55">
                      <button className="underline underline-offset-4" onClick={() => setHideTimer((v) => !v)}>{hideTimer ? "Mostrar tempo" : "Ocultar tempo"}</button>
                      <button className="underline underline-offset-4" onClick={() => { sp.stop(); setTyping(true); recallClock.start(); }}>Prefiro escrever</button>
                    </div>
                    {sp.interim && <p className="mx-auto mt-4 max-w-lg text-[13px] italic text-[var(--nv-ivory)]/40">{sp.interim}</p>}
                    {(sp.error || !sp.supported) && <p className="mt-4 text-[13px] text-[#ffb3c1]">{sp.error || "Este navegador não reconhece fala. Use “Prefiro escrever” (ou o Chrome)."}</p>}
                    <p className="mx-auto mt-8 max-w-md text-[11px] leading-relaxed text-[var(--nv-ivory)]/35">O microfone só liga quando você toca em começar. O BRIO não grava nem guarda áudio: o reconhecimento de fala é feito pelo seu navegador (no Chrome, pelo serviço do Google) e só o texto chega aqui, para você revisar antes da avaliação.</p>
                  </>
                ) : (
                  <div className="mt-8 text-left">
                    <label htmlFor="tx" className="sr-only">Sua explicação</label>
                    <textarea id="tx" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={12} placeholder="Explique o assunto como se ensinasse alguém…" className="w-full nv-glass rounded-[26px] p-5 font-[family-name:var(--nf-serif)] text-[18px] leading-relaxed outline-none focus:border-[var(--nv-violet)]" />
                    <div className="mt-4 flex justify-between gap-3"><Btn kind="ghost" onClick={() => setTyping(false)}>Voltar ao microfone</Btn><Btn onClick={finishRecall} disabled={draft.trim().length < 30}>Terminar</Btn></div>
                  </div>)}
              </div>
            </section>)}

          {stage === "transcript" && (
            <section className="mx-auto max-w-3xl">
              <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Revisão da transcrição</p>
              <h1 className="mt-2 font-[family-name:var(--nf-display)] text-3xl font-semibold">Confira o que foi entendido</h1>
              <p className="mt-2 text-[14px] text-[var(--nv-ivory)]/60">Corrija só erros de transcrição (palavras trocadas). Não acrescente conteúdo novo: a avaliação mede o que você explicou.</p>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={14} aria-label="Transcrição" className="mt-5 w-full nv-glass rounded-[26px] p-5 font-[family-name:var(--nf-serif)] text-[18px] leading-relaxed outline-none focus:border-[var(--nv-violet)]" />
              <div className="mt-5 flex flex-wrap justify-between gap-3"><Btn kind="ghost" onClick={() => go("recall")}>Voltar e continuar falando</Btn><Btn onClick={assess} disabled={pending || draft.trim().length < 30}>{pending ? "Avaliando com as fontes…" : "Avaliar minha explicação"}</Btn></div>
            </section>)}

          {stage === "challenge" && assessment && (
            <section className="mx-auto grid min-h-[70vh] max-w-3xl place-items-center">
              {questions.length === 0 ? <div className="text-center"><p className="font-[family-name:var(--nf-display)] text-2xl">Nenhuma lacuna relevante para perguntar.</p><Btn className="mt-6" onClick={() => finish([])} disabled={pending}>{pending ? "Fechando…" : "Ver resultado"}</Btn></div> : (
                <div className="w-full">
                  <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Vamos aprofundar este conceito · {qi + 1}/{questions.length}</p>
                  <p className="mt-1 text-[13px] text-[var(--nv-ivory)]/50">{row.plan.concepts.find((c) => c.id === questions[qi].conceptId)?.name}</p>
                  <h2 className="mt-4 font-[family-name:var(--nf-serif)] text-[clamp(1.6rem,3.5vw,2.4rem)] leading-snug">{questions[qi].question}</h2>
                  <Listen key={qi} text={questions[qi].question} auto />
                  <ChallengeInput key={qi} onSubmit={(a) => { const next = [...answers]; next[qi] = a; setAnswers(next); if (qi + 1 < questions.length) setQi(qi + 1); else finish(next); }} pending={pending} last={qi + 1 === questions.length} />
                </div>)}
            </section>)}

          {stage === "debrief" && assessment && <Debrief row={row} a={assessment} report={report} onChange={setAssessment} />}
        </motion.main>
      </AnimatePresence>
    </div>
    </>
  );
}

function ChallengeInput({ onSubmit, pending, last }: { onSubmit: (a: string) => void; pending: boolean; last: boolean }) {
  const sp = useSpeech(), [v, setV] = useState("");
  useEffect(() => { if (sp.text) setV(sp.text); }, [sp.text]);
  return (
    <div className="mt-6">
      <textarea value={v} onChange={(e) => setV(e.target.value)} rows={6} aria-label="Sua resposta" placeholder="Responda com suas palavras (ou use o microfone)…" className="w-full nv-glass rounded-[26px] p-5 font-[family-name:var(--nf-serif)] text-[18px] leading-relaxed outline-none focus:border-[var(--nv-violet)]" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {sp.supported ? <Btn kind="ghost" onClick={() => (sp.listening ? sp.stop() : sp.start())}>{sp.listening ? "⏹ Parar" : "🎙 Falar"}</Btn> : <span />}
        <div className="flex gap-3"><Btn kind="ghost" onClick={() => { sp.stop(); onSubmit(""); }} disabled={pending}>Pular</Btn><Btn onClick={() => { sp.stop(); onSubmit(v); }} disabled={pending || v.trim().length < 3}>{pending ? "Avaliando…" : last ? "Responder e ver resultado" : "Responder"}</Btn></div>
      </div>
    </div>
  );
}

function Debrief({ row, a, report, onChange }: { row: NoemaRow; a: Assessment; report: Report | null; onChange: (a: Assessment) => void }) {
  const g = grade(a.knowledgeScore), byId = useMemo(() => Object.fromEntries(row.plan.concepts.map((c) => [c.id, c])), [row.plan.concepts]);
  return (
    <section className="space-y-10">
      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr]">
        <div className="relative mx-auto grid h-56 w-56 place-items-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90"><circle cx="60" cy="60" r="52" fill="none" stroke="#ffffff12" strokeWidth="8" /><motion.circle cx="60" cy="60" r="52" fill="none" stroke="var(--nv-violet)" strokeWidth="8" strokeLinecap="round" strokeDasharray={2 * Math.PI * 52} initial={{ strokeDashoffset: 2 * Math.PI * 52 }} animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - a.knowledgeScore / 100) }} transition={{ duration: 1.2, ease: "easeOut" }} /></svg>
          <div className="text-center"><motion.p initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.9, type: "spring" }} className="font-[family-name:var(--nf-display)] text-6xl font-bold text-[var(--nv-moon)]">{g}</motion.p><p className="font-[family-name:var(--nf-mono)] text-[13px] text-[var(--nv-ivory)]/60">{a.knowledgeScore}/100</p></div>
        </div>
        <div>
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Veja o que demonstrou e o que falta explorar</p>
          <Kinetic text={row.topic} delay={0.4} className="mt-2 font-[family-name:var(--nf-display)] text-[clamp(2rem,5vw,3.4rem)] font-bold leading-none" />
          <p className="mt-4 max-w-2xl font-[family-name:var(--nf-serif)] text-[18px] leading-relaxed text-[var(--nv-ivory)]/85">{a.summary}</p>
          <Listen text={a.summary} />
          <p className="mt-3 text-[12px] text-[var(--nv-ivory)]/45">Estimativa pedagógica, não certificação. Confiança da avaliação: {Math.round(a.confidence * 100)}%.{report ? ` · +${report.xp} XP por conceitos demonstrados e correções` : ""}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="nv-glass rounded-[26px] p-5">
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Rubrica</p>
          {(Object.keys(RUBRIC) as (keyof typeof RUBRIC)[]).map((k) => <div key={k} className="mt-3"><div className="flex justify-between text-[13px]"><span>{RUBRIC_LABEL[k]} <span className="text-[var(--nv-ivory)]/40">· {RUBRIC[k]}%</span></span><span className="font-[family-name:var(--nf-mono)]">{Math.round(a.criteria[k])}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full bg-[var(--nv-violet)]" initial={{ width: 0 }} animate={{ width: `${a.criteria[k]}%` }} transition={{ duration: 0.8 }} /></div></div>)}
          <div className="mt-4 border-t border-white/10 pt-3"><div className="flex justify-between text-[13px]"><span>Comunicação <span className="text-[var(--nv-ivory)]/40">· separada, não entra na nota</span></span><span className="font-[family-name:var(--nf-mono)]">{Math.round(a.communication)}</span></div></div>
        </div>
        <div className="nv-glass rounded-[26px] p-5">
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Conceitos</p>
          <ul className="mt-2 space-y-2.5">{a.concepts.map((c) => <li key={c.conceptId} className="flex gap-3"><span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: ST_COLOR[c.status] }} /><div><p className="text-[14px] font-semibold">{byId[c.conceptId]?.name} <span className="font-normal text-[var(--nv-ivory)]/55">· {STATUS_LABEL[c.status]}</span></p>{c.note && <p className="text-[13px] text-[var(--nv-ivory)]/60">{c.note}</p>}</div></li>)}</ul>
        </div>
      </div>

      {a.corrections.length > 0 && (
        <div>
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Correções com fonte</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">{a.corrections.map((c, i) => <Correction key={i} c={c} sources={row.sources} onContest={(arg) => contestCorrection(row.id, i, arg).then((r) => { if (r.assessment) onChange(r.assessment); return r.error; })} />)}</div>
        </div>)}

      {report?.answers?.some((x) => x.feedback) && (
        <div>
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Suas respostas no desafio</p>
          <div className="mt-3 space-y-3">{report.answers.map((x, i) => <div key={i} className="rounded-[18px] border border-[var(--nv-moon)]/12 p-4"><p className="text-[14px] font-semibold">{x.question}</p><p className="mt-1 text-[13px] italic text-[var(--nv-ivory)]/55">{x.answer}</p>{x.feedback && <p className="mt-2 text-[14px]">{x.feedback}<Cite ids={x.sourceIds} sources={row.sources} /></p>}</div>)}</div>
        </div>)}

      {report && (
        <div className="rounded-[22px] border border-[var(--nv-violet)]/40 bg-[var(--nv-violet)]/10 p-5">
          <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Revisão programada</p>
          <p className="mt-1 text-[14px] text-[var(--nv-ivory)]/70">O que permaneceu depois de alguns dias? Cada conceito volta no tempo certo (1, 3, 7, 14, 30 dias).</p>
          <ul className="mt-3 flex flex-wrap gap-2">{report.reviews.map((r, i) => <li key={i} className="rounded-full bg-[var(--nv-amethyst)] px-3 py-1.5 text-[12.5px]">{r.concept} · <span className="font-[family-name:var(--nf-mono)] text-[var(--nv-lav)]">{new Date(r.due + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span></li>)}</ul>
        </div>)}
      <div className="flex flex-wrap gap-3"><button type="button" onClick={() => {
        const md = toMarkdown({ topic: row.topic, plan: row.plan, sources: row.sources, assessment: a }), url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
        const l = document.createElement("a"); l.href = url; l.download = `noema-${row.topic.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.md`; l.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }} className="min-h-12 rounded-full border border-[var(--nv-lav)]/40 px-6 py-3 font-[family-name:var(--nf-display)] font-semibold text-[var(--nv-moon)] hover:bg-[var(--nv-violet)]/20">Exportar (.md)</button><Link href="/estudos/noema" className="min-h-12 rounded-full bg-[var(--nv-violet)] px-6 py-3 font-[family-name:var(--nf-display)] font-semibold text-white">Nova sessão</Link></div>
    </section>
  );
}

/** Ouvir em voz alta (RF14). Com auto, lê sozinho se o estudante ligou a leitura automática. */
function Listen({ text, auto = false }: { text: string; auto?: boolean }) {
  const t = useTTS(), [on, setOn] = useState(false);
  useEffect(() => { let v = false; try { v = localStorage.getItem("noema-tts") === "1"; } catch {} setOn(v); if (auto && v) t.speak(text); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  if (!t.supported) return null;
  const toggle = () => { const v = !on; setOn(v); try { localStorage.setItem("noema-tts", v ? "1" : "0"); } catch {} if (v) t.speak(text); else t.stop(); };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-[12.5px]">
      <button type="button" onClick={() => (t.speaking ? t.stop() : t.speak(text))} className="rounded-full border border-[var(--nv-lav)]/40 px-3 py-1.5 text-[var(--nv-moon)] hover:bg-[var(--nv-violet)]/20">{t.speaking ? "⏹ Parar leitura" : "🔊 Ouvir"}</button>
      {auto && <label className="flex cursor-pointer items-center gap-2 text-[var(--nv-ivory)]/55"><input type="checkbox" checked={on} onChange={toggle} className="accent-[#8B5CF6]" />Ler as perguntas sozinho</label>}
    </div>
  );
}

/** Correção com fonte + recurso de contestação (o estudante argumenta; a IA rejulga com as fontes). */
function Correction({ c, sources, onContest }: { c: Assessment["corrections"][number]; sources: Source[]; onContest: (arg: string) => Promise<string | undefined> }) {
  const [open, setOpen] = useState(false), [arg, setArg] = useState(""), [err, setErr] = useState(""), [pending, start] = useTransition();
  const ok = c.contest?.verdict === "aceita";
  return (
    <div className={`rounded-[18px] border p-4 ${ok ? "border-[var(--nv-violet)]/50 bg-[var(--nv-violet)]/10" : "border-[#ff6b8a]/30 bg-[#ff6b8a]/[.06]"}`}>
      <p className="text-[13px] italic text-[var(--nv-ivory)]/60">Você disse: “{c.studentStatement}”</p>
      <p className={`mt-2 text-[14px] leading-relaxed ${ok ? "line-through opacity-60" : ""}`}>{c.feedback}<Cite ids={c.sourceIds} sources={sources} /></p>
      {c.contest ? (
        <div className="mt-3 border-t border-white/10 pt-3 text-[13px]">
          <p className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Contestação {ok ? "aceita" : "analisada: correção mantida"}</p>
          <p className="mt-1 italic text-[var(--nv-ivory)]/55">“{c.contest.argument}”</p>
          <p className="mt-1 leading-relaxed">{c.contest.reply}</p>
        </div>
      ) : !open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 text-[12.5px] text-[var(--nv-lav)] underline underline-offset-4">Discordo desta correção</button>
      ) : (
        <div className="mt-3">
          <textarea value={arg} onChange={(e) => setArg(e.target.value)} rows={3} aria-label="Por que você discorda" placeholder="Explique por que sua afirmação está certa (ou é outra forma válida de dizer)…" className="w-full rounded-[14px] border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] p-3 text-[14px] outline-none focus:border-[var(--nv-violet)]" />
          {err && <p role="alert" className="mt-1 text-[12px] text-[#ffb3c1]">{err}</p>}
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-full px-3 text-[13px] text-[var(--nv-ivory)]/60">Cancelar</button>
            <button type="button" disabled={pending || arg.trim().length < 15} onClick={() => start(async () => { const e = await onContest(arg); if (e) setErr(e); })} className="min-h-10 rounded-full bg-[var(--nv-violet)] px-4 text-[13px] font-semibold disabled:opacity-40">{pending ? "Reavaliando com as fontes…" : "Enviar contestação"}</button>
          </div>
        </div>)}
    </div>
  );
}
