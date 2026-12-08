"use client";
import { useEffect, useState, useTransition } from "react";
import { fx } from "./fx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createNoema, deleteNoema, reviewConcept, setFavorite, suggestTopics, type Suggestion } from "@/app/(app)/estudos/noema/actions";
import { grade, INTENSITY, LEVELS, MASTERY_LABEL, masteryOf, STATUS_LABEL, type Intensity, type Level, type Mastery, type Status } from "@/lib/noema";
import { pdfText } from "./pdf";
import { useSpeech } from "./speech";
import { Kinetic, Reveal } from "./stage";
import { Art } from "@/components/pet/art";
import { OrbitMenu, type Area } from "./orbit-menu";

export type SessionCard = { id: string; topic: string; level: Level; created_at: string; state: string; score: number | null; xp: number; favorite: boolean };
export type MasteryRow = { concept: string; topic: string; step: number; last: Status | null; due: string };
export type Due = { id: string; concept: string; topic: string; due_at: string; step: number };

const MENU: { k: string; icon: string; label: string; sub: string; bg: string; href?: string; color: string; desc: string; tags: string[] }[] = [
  { k: "nova", icon: "✦", label: "Nova sessão", sub: "Explorar, explicar e ser questionado", bg: "linear-gradient(90deg,rgba(139,92,246,.55),rgba(109,63,224,.3))", color: "#8B5CF6", desc: "Escolha um tema. O BRIO busca estudos reais, monta uma revista interativa e depois você explica sem consultar.", tags: ["Imersão", "Voz", "Fontes reais"] },
  { k: "ia-tema", icon: "✧", label: "Tema da IA", sub: "A IA propõe o que estudar agora", bg: "linear-gradient(90deg,rgba(232,121,249,.45),rgba(139,92,246,.25))", color: "#e879f9", desc: "A IA lê o que você já estudou e os conceitos que ficaram frágeis, e propõe três caminhos: reforçar um ponto fraco, aprofundar ou conectar temas, ou abrir um horizonte novo. Um toque e a sessão é montada.", tags: ["Personalizado", "Pontos fracos", "1 toque"] },
  { k: "revisar", icon: "↻", label: "Revisar", sub: "O que permaneceu depois de alguns dias?", bg: "linear-gradient(90deg,rgba(183,148,246,.45),rgba(139,92,246,.25))", color: "#B794F6", desc: "Conceitos que vencem hoje voltam para um mini recall: explique de novo e o intervalo cresce (1, 3, 7, 14, 30 dias).", tags: ["Revisão espaçada", "Recall"] },
  { k: "historico", icon: "☰", label: "Investigações", sub: "Suas sessões e notas", bg: "linear-gradient(90deg,rgba(76,47,143,.5),rgba(58,36,112,.25))", color: "#7c5cd6", desc: "Todas as suas investigações, com nota, conceitos demonstrados e correções com fonte.", tags: ["Histórico", "Notas"] },
  { k: "dominio", icon: "◈", label: "Domínio", sub: "Mapa do que você já domina", bg: "linear-gradient(90deg,rgba(167,139,250,.45),rgba(91,33,182,.25))", color: "#a78bfa", desc: "Cada conceito que você estudou, colorido pelo quanto ele resistiu às revisões: frágil, aprendendo, consolidando ou dominado. Mais o seu XP de aprendizagem.", tags: ["Mapa", "XP", "Revisões"] },
  { k: "trilhas", icon: "⚑", label: "Trilhas", sub: "Cursos, módulos e prazos", bg: "linear-gradient(90deg,rgba(59,130,246,.5),rgba(42,95,196,.25))", href: "/estudos", color: "#3b82f6", desc: "Cursos e matérias divididos em módulos, com prazo, minutos por dia e o que está fraco.", tags: ["Planejamento", "Prazos"] },
  { k: "ia", icon: "⚡", label: "Estudar com IA", sub: "Tutor em conversa", bg: "linear-gradient(90deg,rgba(236,72,153,.5),rgba(190,42,119,.25))", href: "/estudos/ia", color: "#ec4899", desc: "Um tutor que conversa com você em vários modos: ensinar, socrático, praticar, avaliar.", tags: ["Tutor", "Conversa"] },
  { k: "conhecimento", icon: "❖", label: "Conhecimento", sub: "Notas e revisão de cartões", bg: "linear-gradient(90deg,rgba(20,184,166,.45),rgba(14,138,125,.22))", href: "/estudos/conhecimento", color: "#14b8a6", desc: "Sua base de notas e cartões de revisão, ligada às trilhas.", tags: ["Notas", "Cartões"] },
  { k: "lab", icon: "⚒", label: "Build Lab", sub: "Projetos práticos", bg: "linear-gradient(90deg,rgba(245,158,11,.5),rgba(199,122,6,.25))", href: "/estudos/lab", color: "#f59e0b", desc: "Projetos práticos para transformar estudo em algo construído.", tags: ["Prática", "Projetos"] },
  { k: "conquistas", icon: "★", label: "Conquistas", sub: "Medalhas e certificados", bg: "linear-gradient(90deg,rgba(148,163,184,.35),rgba(71,85,105,.2))", href: "/estudos/conquistas", color: "#94a3b8", desc: "Medalhas e certificados do que você já domina.", tags: ["Medalhas", "Certificados"] },
];

const PREP = ["Buscando fontes verificáveis…", "Lendo resumos de estudos…", "Extraindo conceitos…", "Compondo a sua revista…"];

export function NoemaHome({ sessions, due, mastery, favReady, ready }: { sessions: SessionCard[]; due: Due[]; mastery: MasteryRow[]; favReady: boolean; ready: boolean }) {
  useEffect(() => { fx("theme", 0, 0, "orbita"); }, []);
  const [onlyFav, setOnlyFav] = useState(false), [material, setMaterial] = useState<{ name: string; text: string; pages: number } | null>(null), [reading, setReading] = useState(false);
  const xp = sessions.reduce((t, x) => t + (x.xp || 0), 0);
  const router = useRouter(), reduce = useReducedMotion();
  const [menu, setMenu] = useState(false), [open, setOpen] = useState(false), [topic, setTopic] = useState(""), [goal, setGoal] = useState(""), [level, setLevel] = useState<Level>("intermediario"), [minutes, setMinutes] = useState(20), [intensity, setIntensity] = useState<Intensity>("balanced");
  const [err, setErr] = useState(""), [pending, start] = useTransition(), [prep, setPrep] = useState(0);
  const [sugs, setSugs] = useState<Suggestion[] | null>(null), [sugBusy, setSugBusy] = useState(false);
  const suggest = async () => { setSugBusy(true); setErr(""); const r = await suggestTopics(); setSugBusy(false); if (r.error) setErr(r.error); else setSugs(r.suggestions!); };
  const create = (o?: { topic: string; goal: string; level: Level }) => start(async () => {
    setErr(""); const t = setInterval(() => setPrep((p) => Math.min(PREP.length - 1, p + 1)), 3500);
    const r = await createNoema({ topic: o?.topic ?? topic, goal: o?.goal ?? goal, level: o?.level ?? level, minutes, intensity, material: material ? { name: material.name, text: material.text } : undefined }); clearInterval(t); setPrep(0);
    if (r.error) return setErr(r.error); router.push(`/estudos/noema/${r.id}`);
  });
  const done = sessions.filter((s) => s.score !== null), avg = done.length ? Math.round(done.reduce((a, s) => a + (s.score ?? 0), 0) / done.length) : null;

  return (
    <>
    <div className="relative mx-auto min-h-[100dvh] max-w-6xl px-4 pb-20 md:px-10">
      {/* Órbitas de fundo */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <motion.span className="absolute left-1/2 top-[38%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--nv-violet)]/20" animate={reduce ? {} : { rotate: 360 }} transition={{ repeat: Infinity, duration: 80, ease: "linear" }}><span className="absolute -top-1.5 left-1/2 h-3 w-3 rounded-full bg-[var(--nv-lav)] shadow-[0_0_20px_var(--nv-lav)]" /></motion.span>
        <motion.span className="absolute left-1/2 top-[38%] h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--nv-lav)]/10" animate={reduce ? {} : { rotate: -360 }} transition={{ repeat: Infinity, duration: 140, ease: "linear" }}><span className="absolute left-0 top-1/2 h-2 w-2 rounded-full bg-[var(--nv-violet)]" /></motion.span>
        <span className="absolute left-1/2 top-[38%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--nv-violet)]/20 blur-[100px]" />
      </div>

      <header className="relative flex items-center gap-4 pr-24 pt-5 md:pt-6">
        <p className="nv-shimmer font-[family-name:var(--nf-display)] text-2xl font-bold tracking-tight">NOEMA.</p>
        <p className="hidden font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.25em] text-[var(--nv-lav)] sm:block">Pense · Explique · Domine</p>
      </header>

      {!ready && <p role="alert" className="relative mt-6 rounded-2xl border border-[#ffb3c1]/40 bg-[#ff6b8a]/10 p-4 text-[14px]">Rode a migração <b>20261209000000_noema.sql</b> no Supabase para ativar o NOEMA.</p>}

      {/* Menu principal estilo jogo: toque no orbe e as áreas de Estudos saem dele. */}
      <section className="relative pb-8 pt-8 md:pt-10">
        <Kinetic as="p" delay={0.3} text="Você estuda muito. Mas quanto realmente aprende?" className="mx-auto max-w-3xl text-center font-[family-name:var(--nf-serif)] text-[clamp(1.6rem,4vw,3rem)] italic leading-tight text-[var(--nv-moon)]" />
        <div className={`relative mt-8 flex min-h-[440px] flex-col items-center justify-center gap-8 transition-all duration-700 md:flex-row ${menu ? "md:justify-start md:gap-0" : ""}`}>
          <motion.button layout onClick={() => { setMenu((m) => !m); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); }} aria-expanded={menu} aria-controls="nv-menu"
            whileHover={reduce ? {} : { scale: 1.05 }} whileTap={{ scale: 0.94 }} transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className={`relative z-10 grid h-60 w-60 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#B794F6,#8B5CF6_45%,#3b2470)] shadow-[0_0_90px_-10px_#8B5CF6,inset_0_0_40px_#ffffff30] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[var(--nv-lav)] md:h-80 md:w-80 ${menu ? "lg:hidden" : ""}`}>
            {!reduce && <motion.span aria-hidden className="absolute inset-0 rounded-full border-2 border-[var(--nv-moon)]/60" animate={{ scale: [1, 1.22], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.2, ease: "easeOut" }} />}
            {!reduce && <motion.span aria-hidden className="absolute inset-0 rounded-full" animate={{ scale: [1, 1.035, 1] }} transition={{ repeat: Infinity, duration: 0.6, ease: "easeInOut" }} style={{ boxShadow: "0 0 60px #B794F680" }} />}
            <span aria-hidden className="nv-ring absolute -inset-6 rounded-full" />
            <span aria-hidden className="pointer-events-none absolute inset-0 [--r:132px] md:[--r:176px]">{Array.from({ length: 72 }, (_, i) => <i key={i} className="absolute bottom-1/2 left-1/2 -ml-[1.5px] block h-[30px] w-[3px] origin-bottom" style={{ transform: `rotate(${i * 5}deg) translateY(calc(var(--r) * -1))` }}><i className="nv-bar block h-full w-full origin-bottom rounded-full bg-gradient-to-t from-[#B794F6] to-transparent" style={{ animationDelay: `${-((i * 37) % 23) / 20}s`, animationDuration: `${0.5 + ((i * 13) % 7) / 10}s` }} /></i>)}</span>
            <span aria-hidden className="absolute inset-0 overflow-hidden rounded-full"><span className="nv-orb-spin absolute -inset-1/4 bg-[conic-gradient(from_0deg,transparent,#ffffff22,transparent_30%,#E9D5FF22,transparent_60%)]" /></span>
            <span aria-hidden className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,#ffffff55,transparent_45%)]" />
            <span className="relative text-center"><span className="block font-[family-name:var(--nf-display)] text-[44px] font-bold leading-none text-white drop-shadow-[0_2px_14px_#3b2470] md:text-[56px]">NOEMA</span><span className="mt-2 block font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.3em] text-white/75">{menu ? "toque para fechar" : "toque para começar"}</span></span>
          </motion.button>
          <AnimatePresence>{menu && (
            <motion.nav id="nv-menu" aria-label="Menu de estudos" className="relative z-0 flex lg:hidden w-full max-w-md flex-col gap-2.5 md:-ml-10 md:pl-0" initial="h" animate="v" exit="h" variants={{ v: { transition: { staggerChildren: 0.06 } }, h: { transition: { staggerChildren: 0.03, staggerDirection: -1 } } }}>
              {MENU.map((m) => { const count = m.k === "revisar" ? due.length : undefined; const inner = (
                <span className="relative flex items-center gap-4 overflow-hidden px-6 py-3.5 [transform:skewX(12deg)] md:pl-16"><span aria-hidden className="nv-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center text-2xl"><Art src={`/cards/noema/${m.k}.webp`} className="size-full object-contain" fallback={m.icon} /></span>
                  <span className="min-w-0 flex-1 text-left"><span className="block font-[family-name:var(--nf-display)] text-[20px] font-bold leading-tight">{m.label}{count ? <span className="ml-2 rounded-full bg-white/25 px-2 text-[13px]">{count}</span> : null}</span><span className="block truncate text-[12px] text-white/70">{m.sub}</span></span>
                  <span aria-hidden className="text-xl opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100">›</span>
                </span>);
                const cls = "nv-glass nv-refract group block w-full origin-left [transform:skewX(-12deg)] rounded-[16px] text-white hover:[transform:skewX(-12deg)_translateX(18px)_scale(1.02)] active:[transform:skewX(-12deg)_scale(.98)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nv-moon)]";
                return (
                  <motion.div key={m.k} variants={{ h: { x: -80, opacity: 0 }, v: { x: 0, opacity: 1 } }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
                    {m.href ? <Link href={m.href} className={cls} style={{ ["--tint" as string]: m.bg }}>{inner}</Link>
                      : <button className={cls} style={{ ["--tint" as string]: m.bg }} onClick={() => (m.k === "nova" ? setOpen(true) : m.k === "ia-tema" ? (setOpen(true), suggest()) : document.getElementById(m.k === "revisar" ? "nv-reviews" : m.k === "dominio" ? "nv-mastery" : "nv-sessions")?.scrollIntoView({ behavior: "smooth" }))}>{inner}</button>}
                  </motion.div>); })}
            </motion.nav>)}</AnimatePresence>
          {menu && <div className="hidden w-full lg:block"><OrbitMenu onClose={() => setMenu(false)}
            onAction={(k) => (k === "nova" ? setOpen(true) : k === "ia-tema" ? (setOpen(true), suggest()) : document.getElementById(k === "revisar" ? "nv-reviews" : k === "dominio" ? "nv-mastery" : "nv-sessions")?.scrollIntoView({ behavior: "smooth" }))}
            areas={MENU.map((m): Area => ({ ...m, count: m.k === "revisar" ? due.length : undefined,
              stats: m.k === "nova" ? [["Média", avg ?? 0, 100], ["Sessões", done.length, 20]] : m.k === "revisar" ? [["Para hoje", due.length, 12]] : m.k === "historico" ? [["Concluídas", done.length, 20]] : m.k === "dominio" ? [["Conceitos", mastery.length, 60], ["XP", xp, 2000]] : undefined }))} /></div>}
        </div>
        <div className="mx-auto mt-6 grid w-full max-w-xl grid-cols-3 gap-3 font-[family-name:var(--nf-mono)]">
          {[["Sessões", done.length], ["Média", avg === null ? "—" : `${avg} · ${grade(avg)}`], ["Revisões hoje", due.length]].map(([l, v]) => <div key={String(l)} className="nv-glass rounded-[20px] px-3 py-3 text-center"><p className="text-[20px] font-bold text-[var(--nv-moon)]">{v}</p><p className="text-[10px] uppercase tracking-[.2em] text-[var(--nv-ivory)]/45">{l}</p></div>)}
        </div>
      </section>

      {due.length > 0 && <div id="nv-reviews"><Reveal><Reviews due={due} /></Reveal></div>}

      <div id="nv-mastery"><MasteryMap rows={mastery} xp={xp} /></div>

      <section id="nv-sessions" className="relative mt-10">
        <div className="flex items-center justify-between gap-3"><p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Suas investigações</p>
          {favReady && sessions.some((x) => x.favorite) && <div className="flex gap-1 rounded-full bg-[var(--nv-amethyst)]/70 p-1 text-[12px]">{[["Todas", false], ["★ Favoritas", true]].map(([l, v]) => <button key={String(l)} aria-pressed={onlyFav === v} onClick={() => setOnlyFav(v as boolean)} className={`rounded-full px-3 py-1 ${onlyFav === v ? "bg-[var(--nv-violet)] text-white" : "text-[var(--nv-ivory)]/60"}`}>{l}</button>)}</div>}</div>
        {sessions.length === 0 ? <p className="mt-3 text-[14px] text-[var(--nv-ivory)]/50">Nenhuma sessão ainda. A primeira leva uns 20 minutos de leitura e até 15 de fala.</p> : (
          <ul className="mt-3 space-y-2">{sessions.filter((x) => !onlyFav || x.favorite).map((s, i) => (
            <motion.li key={s.id} initial={reduce ? false : { x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.04 }} className="nv-glass group flex items-center gap-3 rounded-[22px] pr-3 hover:translate-x-1">
              <Link href={`/estudos/noema/${s.id}`} className="flex min-h-16 flex-1 items-center gap-4 px-4 py-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--nv-violet)] font-[family-name:var(--nf-display)] text-[15px] font-bold text-[var(--nv-moon)]">{s.score === null ? "…" : grade(s.score)}</span>
                <span className="min-w-0"><span className="block truncate font-[family-name:var(--nf-display)] text-[17px] font-semibold">{s.topic}</span><span className="block font-[family-name:var(--nf-mono)] text-[11px] text-[var(--nv-ivory)]/45">{LEVELS[s.level]} · {new Date(s.created_at).toLocaleDateString("pt-BR")} · {s.score === null ? "em andamento" : `${s.score}/100`}</span></span>
              </Link>
              {favReady && <button aria-label={s.favorite ? `Tirar ${s.topic} dos favoritos` : `Favoritar ${s.topic}`} aria-pressed={s.favorite} onClick={() => setFavorite(s.id, !s.favorite).then((r) => (r.error ? alert(r.error) : router.refresh()))} className={`grid h-10 w-10 place-items-center rounded-full text-[18px] ${s.favorite ? "text-[#E9D5FF]" : "text-[var(--nv-ivory)]/30 hover:text-[var(--nv-ivory)]/70"}`}>{s.favorite ? "★" : "☆"}</button>}
              <button aria-label={`Apagar ${s.topic}`} onClick={() => { if (confirm("Apagar esta sessão e suas revisões?")) deleteNoema(s.id).then(() => router.refresh()); }} className="rounded-full px-2 py-1 text-[12px] text-[var(--nv-ivory)]/30 opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:text-[#ff6b8a]">✕</button>
            </motion.li>))}</ul>)}
      </section>

      <AnimatePresence>{open && (
        <motion.div role="dialog" aria-modal aria-label="Nova sessão" className="fixed inset-0 z-[150] grid place-items-center bg-[#100C18]/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onKeyDown={(e) => e.key === "Escape" && !pending && setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget && !pending) setOpen(false); }}>
          <motion.div initial={reduce ? false : { y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} className="noema-root nv-glass relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[30px] p-6 pt-7 text-[var(--nv-ivory)]" style={{ ["--tint" as string]: "rgba(33,24,48,.55)" }}>
            {!pending && <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-[var(--nv-moon)]/20 bg-[var(--nv-void)]/60 text-[18px] text-[var(--nv-ivory)]/75 transition hover:rotate-90 hover:bg-[var(--nv-violet)]/30 hover:text-white">✕</button>}
            {pending ? (
              <div className="py-10 text-center" aria-live="polite">
                <motion.div className="mx-auto h-20 w-20 rounded-full border-2 border-[var(--nv-violet)] border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} />
                <p className="mt-6 font-[family-name:var(--nf-display)] text-xl">Estamos organizando sua investigação.</p>
                <p className="mt-2 font-[family-name:var(--nf-mono)] text-[12px] text-[var(--nv-lav)]">{PREP[prep]}</p>
              </div>
            ) : (<>
              <label htmlFor="nt" className="block pr-12 font-[family-name:var(--nf-display)] text-2xl font-semibold">O que você quer compreender hoje?</label>
              {/* Tema proposto pela IA a partir do seu histórico e dos conceitos frágeis. */}
              <div className="mt-3">
                {!sugs ? (
                  <button type="button" onClick={suggest} disabled={sugBusy} className="nv-glass flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 text-[14px] font-semibold text-[var(--nv-moon)] disabled:opacity-60" style={{ ["--tint" as string]: "rgba(139,92,246,.25)" }}>
                    {sugBusy ? <><motion.span aria-hidden className="inline-block h-4 w-4 rounded-full border-2 border-[var(--nv-lav)] border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }} />Lendo o seu histórico…</> : <>✦ Deixe a IA propor um tema</>}
                  </button>
                ) : (
                  <div>
                    <div className="flex items-center justify-between"><p className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Propostas para você</p>
                      <button type="button" onClick={suggest} disabled={sugBusy} className="text-[12px] text-[var(--nv-ivory)]/55 underline underline-offset-4">{sugBusy ? "Pensando…" : "Outras ideias"}</button></div>
                    <ul className="mt-2 grid gap-2">{sugs.map((g, k) => (
                      <motion.li key={g.topic} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.08 }}>
                        <div className="rounded-2xl border border-[var(--nv-moon)]/12 bg-[var(--nv-amethyst)]/60 p-3">
                          <p className="font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.2em] text-[var(--nv-lav)]">{({ reforco: "Reforçar", aprofundar: "Aprofundar", conectar: "Conectar", novo: "Novo horizonte" } as const)[g.kind] ?? "Sugestão"} · {LEVELS[g.level]}</p>
                          <p className="mt-0.5 font-[family-name:var(--nf-display)] text-[18px] font-semibold leading-tight">{g.topic}</p>
                          <p className="mt-1 text-[12.5px] leading-snug text-[var(--nv-ivory)]/65">{g.why}</p>
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={() => create({ topic: g.topic, goal: g.goal, level: g.level })} className="min-h-10 rounded-full bg-[var(--nv-violet)] px-4 text-[13px] font-semibold text-white">Estudar agora →</button>
                            <button type="button" onClick={() => { setTopic(g.topic); setGoal(g.goal); setLevel(g.level); setSugs(null); }} className="min-h-10 rounded-full px-3 text-[13px] text-[var(--nv-ivory)]/60 hover:text-white">Ajustar antes</button>
                          </div>
                        </div>
                      </motion.li>))}</ul>
                    <p className="mt-3 text-center text-[11px] text-[var(--nv-ivory)]/40">ou escreva o seu tema abaixo</p>
                  </div>)}
              </div>
              <input id="nt" autoFocus value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && topic.trim().length > 1 && create()} placeholder="ex.: memória de trabalho, juros compostos, fotossíntese" className="mt-4 w-full rounded-2xl border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] px-4 py-3.5 text-[17px] outline-none focus:border-[var(--nv-violet)]" />
              <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Objetivo (opcional): ex.: entender para a prova de sexta" className="mt-3 w-full rounded-2xl border border-[var(--nv-moon)]/15 bg-[var(--nv-void)] px-4 py-3 text-[14px] outline-none focus:border-[var(--nv-violet)]" />
              <fieldset className="mt-5"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Nível</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">{(Object.keys(LEVELS) as Level[]).map((k) => <button key={k} aria-pressed={level === k} onClick={() => setLevel(k)} className={`min-h-11 rounded-xl text-[13px] ${level === k ? "bg-[var(--nv-violet)] text-white" : "border border-[var(--nv-moon)]/15"}`}>{LEVELS[k]}</button>)}</div></fieldset>
              <fieldset className="mt-4"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Imersão: {minutes} min</legend>
                <input type="range" min={10} max={30} step={5} value={minutes} onChange={(e) => setMinutes(+e.target.value)} className="mt-2 w-full accent-[#8B5CF6]" aria-label="Minutos de imersão" /></fieldset>
              <fieldset className="mt-4"><legend className="font-[family-name:var(--nf-mono)] text-[10.5px] uppercase tracking-[.2em] text-[var(--nv-lav)]">Visual</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">{(Object.keys(INTENSITY) as Intensity[]).map((k) => <button key={k} aria-pressed={intensity === k} onClick={() => setIntensity(k)} className={`min-h-11 rounded-xl text-[13px] ${intensity === k ? "bg-[var(--nv-violet)] text-white" : "border border-[var(--nv-moon)]/15"}`}>{INTENSITY[k]}</button>)}</div></fieldset>
              <div className="mt-4 rounded-2xl border border-dashed border-[var(--nv-lav)]/35 p-3">
                {material ? (
                  <div className="flex items-center justify-between gap-3 text-[13px]"><span className="min-w-0 truncate">📄 <b>{material.name}</b> · {material.pages} pág. · vira a fonte principal</span><button onClick={() => setMaterial(null)} className="shrink-0 text-[var(--nv-ivory)]/55 underline">Remover</button></div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-[var(--nv-ivory)]/70">
                    <span>{reading ? "Lendo o PDF…" : "📄 Estudar a partir do seu PDF (apostila, artigo, resumo)"}</span>
                    <span className="shrink-0 rounded-full border border-[var(--nv-lav)]/40 px-3 py-1 text-[var(--nv-moon)]">Escolher</span>
                    <input type="file" accept="application/pdf" className="sr-only" disabled={reading} onChange={async (e) => {
                      const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
                      if (f.size > 25e6) return setErr("PDF grande demais (máximo 25 MB).");
                      setReading(true); setErr("");
                      try { const r = await pdfText(f); if (r.text.trim().length < 200) setErr("Não achei texto nesse PDF (pode ser imagem escaneada)."); else { setMaterial({ name: f.name.replace(/\.pdf$/i, ""), text: r.text, pages: r.pages }); if (!topic.trim()) setTopic(f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, 80)); } }
                      catch { setErr("Não consegui ler esse PDF."); } finally { setReading(false); }
                    }} />
                  </label>)}
                <p className="mt-1.5 text-[11px] text-[var(--nv-ivory)]/40">O arquivo é lido no seu aparelho; só o texto vai para a sessão, e ele não é publicado.</p>
              </div>
              {err && <p role="alert" className="mt-4 text-[13px] text-[#ffb3c1]">{err}</p>}
              <div className="mt-6 flex justify-between gap-3"><button onClick={() => setOpen(false)} className="min-h-12 rounded-full px-5 text-[14px] text-[var(--nv-ivory)]/60">Cancelar</button>
                <button onClick={() => create()} disabled={topic.trim().length < 2} className="min-h-12 rounded-full bg-[var(--nv-violet)] px-6 font-[family-name:var(--nf-display)] font-semibold text-white shadow-[0_0_40px_-8px_#8B5CF6] disabled:opacity-40">Preparar investigação</button></div>
              <p className="mt-4 text-[11px] text-[var(--nv-ivory)]/40">Fontes reais via OpenAlex e Wikipédia. A IA só cita o que encontrou; sem fontes suficientes, a sessão não é criada.</p>
            </>)}
          </motion.div>
        </motion.div>)}</AnimatePresence>
    </div>
    </>
  );
}

function Reviews({ due }: { due: Due[] }) {
  const router = useRouter(), [cur, setCur] = useState<Due | null>(null), [text, setText] = useState(""), [res, setRes] = useState<{ status: Status; feedback: string; due: string } | null>(null), [err, setErr] = useState(""), [pending, start] = useTransition();
  const sp = useSpeech();
  return (
    <section className="nv-glass relative mt-6 rounded-[28px] p-5" style={{ ["--tint" as string]: "rgba(139,92,246,.14)" }}>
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

const M_COLOR: Record<Mastery, string> = { dominado: "#8B5CF6", consolidando: "#B794F6", aprendendo: "#6b6280", fragil: "#ff6b8a" };
/** Mapa de domínio (RF23): conceitos por tema, coloridos pelo quanto resistiram às revisões. */
function MasteryMap({ rows, xp }: { rows: MasteryRow[]; xp: number }) {
  if (!rows.length) return null;
  const groups = new Map<string, MasteryRow[]>();
  for (const r of rows) groups.set(r.topic, [...(groups.get(r.topic) ?? []), r]);
  const count = (m: Mastery) => rows.filter((r) => masteryOf(r.step, r.last) === m).length, level = Math.floor(Math.sqrt(xp / 50)) + 1;
  return (
    <section className="nv-glass relative mt-10 rounded-[28px] p-5" aria-labelledby="nv-m">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p id="nv-m" className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Mapa de domínio</p>
          <p className="mt-1 font-[family-name:var(--nf-display)] text-2xl font-semibold">{count("dominado")} de {rows.length} conceitos dominados</p></div>
        <div className="text-right font-[family-name:var(--nf-mono)]"><p className="text-[11px] uppercase tracking-[.2em] text-[var(--nv-ivory)]/50">Nível {level}</p><p className="text-xl text-[var(--nv-moon)]">{xp} XP</p></div>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/5">{(["dominado", "consolidando", "aprendendo", "fragil"] as Mastery[]).map((m) => <span key={m} style={{ width: `${(count(m) / rows.length) * 100}%`, background: M_COLOR[m] }} />)}</div>
      <ul className="mt-2 flex flex-wrap gap-3 text-[11.5px] text-[var(--nv-ivory)]/60">{(["dominado", "consolidando", "aprendendo", "fragil"] as Mastery[]).map((m) => <li key={m} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: M_COLOR[m] }} />{MASTERY_LABEL[m]} · {count(m)}</li>)}</ul>
      <div className="mt-5 space-y-4">{[...groups].map(([t, list]) => (
        <div key={t}><p className="font-[family-name:var(--nf-display)] text-[15px] font-semibold">{t}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">{list.map((r, i) => { const m = masteryOf(r.step, r.last); return (
            <li key={i} title={`${MASTERY_LABEL[m]} · próxima revisão ${new Date(r.due + "T12:00:00").toLocaleDateString("pt-BR")}`} className="rounded-full border px-3 py-1 text-[12.5px]" style={{ borderColor: `${M_COLOR[m]}aa`, background: `${M_COLOR[m]}22` }}>{r.concept}</li>); })}</ul>
        </div>))}</div>
      <p className="mt-4 text-[11px] text-[var(--nv-ivory)]/40">XP vem só de evidência: conceitos demonstrados, correções e revisões certas. Tempo de tela não conta.</p>
    </section>
  );
}
