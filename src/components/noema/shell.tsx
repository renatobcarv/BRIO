"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { Kinetic, NoemaStage } from "./stage";

export const AREAS = [
  { href: "/estudos/noema", icon: "◉", label: "Órbita", title: "NOEMA", sub: "", color: "#8B5CF6" },
  { href: "/estudos", icon: "⚑", label: "Trilhas", title: "Trilhas", sub: "Cursos e matérias em módulos, com prazo, ritmo diário e pontos fracos.", color: "#3b82f6" },
  { href: "/estudos/ia", icon: "⚡", label: "IA", title: "Estudar com IA", sub: "Um tutor que ensina, pergunta, corrige e avalia com você.", color: "#ec4899" },
  { href: "/estudos/conhecimento", icon: "❖", label: "Conhecimento", title: "Conhecimento", sub: "Suas notas e cartões, revisados no tempo certo.", color: "#14b8a6" },
  { href: "/estudos/lab", icon: "⚒", label: "Build Lab", title: "Build Lab", sub: "Projetos práticos: o estudo vira algo construído.", color: "#f59e0b" },
  { href: "/estudos/conquistas", icon: "★", label: "Conquistas", title: "Conquistas", sub: "Medalhas, evidências de domínio e certificados.", color: "#94a3b8" },
] as const;

const areaOf = (p: string) => (p.startsWith("/estudos/noema") ? AREAS[0] : [...AREAS].slice(1).reverse().find((a) => (a.href === "/estudos" ? p === "/estudos" : p.startsWith(a.href))) ?? AREAS[1]);

/** Palco único de Estudos: tela cheia, barra de vidro entre as áreas e cabeçalho cinético por área. */
export function NoemaShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/estudos", a = areaOf(path);
  const focus = /^\/estudos\/noema\/[0-9a-f-]{36}/.test(path); // sessão: sem distrações
  const deep = /^\/estudos\/ia\/[0-9a-f-]{36}/.test(path);
  return (
    <MotionConfig reducedMotion="user">
    <NoemaStage exit="/">
      {/* Na Órbita o próprio menu em órbita já leva a todas as áreas: a barra seria duplicada. */}
      {!focus && path !== "/estudos/noema" && (
        <nav aria-label="Áreas de estudo" className="fixed inset-x-0 bottom-3 z-[130] flex justify-center px-3 md:bottom-auto md:top-3">
          <div className="nv-glass nv-refract nv-pill flex max-w-full gap-1 overflow-x-auto p-1.5 [scrollbar-width:none]">
            {AREAS.map((x) => { const on = x.href === a.href; return (
              <Link key={x.href} href={x.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition ${on ? "text-white" : "text-white/60 hover:text-white"}`}>
                {on && <motion.span layoutId="nv-dock" className="absolute inset-0 rounded-full" style={{ background: `${x.color}`, boxShadow: `0 0 24px ${x.color}aa` }} transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                <span className="relative text-[15px]">{x.icon}</span><span className="relative hidden sm:inline">{x.label}</span>
              </Link>); })}
          </div>
        </nav>)}
      {a.href !== "/estudos/noema" && !deep ? (
        <div className="relative mx-auto max-w-6xl px-4 pb-28 pt-8 md:px-8 md:pt-24">
          <header className="relative mb-8">
            <span aria-hidden className="absolute -left-10 -top-16 h-56 w-56 rounded-full blur-3xl" style={{ background: `${a.color}44` }} />
            <p className="relative font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em]" style={{ color: a.color }}>{a.icon} NOEMA · Estudos</p>
            <Kinetic key={a.href} text={a.title} className="relative mt-2 font-[family-name:var(--nf-display)] text-[clamp(2.6rem,7vw,5rem)] font-bold leading-[.95] tracking-tight" />
            <p className="relative mt-3 max-w-2xl font-[family-name:var(--nf-serif)] text-[19px] italic text-[var(--nv-moon)]/80">{a.sub}</p>
          </header>
          <div className="noema-skin relative" style={{ ["--area" as string]: a.color }}>{children}</div>
        </div>
      ) : deep ? <div className="noema-skin relative mx-auto max-w-6xl px-2 pb-24 pt-4 md:pt-20" style={{ ["--area" as string]: a.color }}>{children}</div> : children}
    </NoemaStage>
    </MotionConfig>
  );
}
