"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { GlassDefs } from "./glass";

/** Palco do NOEMA: tela inteira por cima do BRIO, com constelação viva, granulação e luz que segue o cursor. */
export function NoemaStage({ children, exit = "/estudos" }: { children: React.ReactNode; exit?: string }) {
  const reduce = useReducedMotion(), cv = useRef<HTMLCanvasElement>(null), glow = useRef<HTMLDivElement>(null), par = useRef<HTMLDivElement>(null), [fs, setFs] = useState(false);
  useEffect(() => { const on = () => setFs(!!document.fullscreenElement); document.addEventListener("fullscreenchange", on); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("fullscreenchange", on); document.body.style.overflow = ""; }; }, []);
  useEffect(() => {
    const c = cv.current; if (!c) return; const g = c.getContext("2d")!; let w = 0, h = 0, raf = 0; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const mouse = { x: -999, y: -999 };
    const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const N = Math.min(110, Math.round((w * h) / 14000));
    const pts = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.18, r: Math.random() * 1.4 + 0.3, t: Math.random() * 6 }));
    const move = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; if (glow.current) glow.current.style.transform = `translate(${e.clientX - 300}px, ${e.clientY - 300}px)`; if (par.current && !reduce) { const nx = e.clientX / w - 0.5, ny = e.clientY / h - 0.5; par.current.style.setProperty("--px", String(nx)); par.current.style.setProperty("--py", String(ny)); } };
    window.addEventListener("pointermove", move);
    const draw = () => {
      g.clearRect(0, 0, w, h);
      for (const p of pts) {
        if (!reduce) { p.x += p.vx; p.y += p.vy; p.t += 0.02; const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy); if (d < 120 && d > 0) { p.x += (dx / d) * 0.6; p.y += (dy / d) * 0.6; } }
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fillStyle = `rgba(233,213,255,${0.35 + Math.sin(p.t) * 0.25})`; g.fill();
      }
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 110) continue;
        const near = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < 180;
        g.strokeStyle = near ? `rgba(183,148,246,${0.55 * (1 - d / 110)})` : `rgba(139,92,246,${0.18 * (1 - d / 110)})`; g.lineWidth = near ? 0.9 : 0.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); window.removeEventListener("pointermove", move); };
  }, [reduce]);
  const toggle = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  return (
    <div className="noema-root fixed inset-0 z-[120] overflow-y-auto overflow-x-hidden bg-[var(--nv-void)] text-[var(--nv-ivory)]" data-noema-scroll>
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,#2a1650_0%,transparent_55%),radial-gradient(ellipse_at_90%_100%,#1d1240_0%,transparent_50%)]" />
        <canvas ref={cv} className="absolute inset-0 h-full w-full" />
        <div ref={par} className="absolute inset-0" style={{ ["--px" as string]: "0", ["--py" as string]: "0" }}>
          {SHAPES.map((s, i) => (
            <div key={i} className="absolute transition-transform duration-700 ease-out" style={{ left: s.x, top: s.y, transform: `translate(calc(var(--px) * ${s.d}px), calc(var(--py) * ${s.d}px))` }}>
              <svg width={s.size} height={s.size} viewBox="0 0 100 100" className="nv-float" style={{ animationDuration: `${s.t}s`, animationDelay: `${-i * 1.7}s`, opacity: s.o }}>
                {s.k === "tri" ? <polygon points="50,6 94,90 6,90" fill={s.fill ? "url(#nvg)" : "none"} stroke="#B794F6" strokeWidth="1.5" /> : s.k === "ring" ? <circle cx="50" cy="50" r="44" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeDasharray="3 7" /> : <rect x="14" y="14" width="72" height="72" rx="6" fill="none" stroke="#E9D5FF" strokeWidth="1.2" transform="rotate(45 50 50)" />}
                <defs><linearGradient id="nvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8B5CF6" stopOpacity=".35" /><stop offset="1" stopColor="#8B5CF6" stopOpacity="0" /></linearGradient></defs>
              </svg>
            </div>))}
        </div>
        <div ref={glow} className="absolute left-0 top-0 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,#8B5CF633_0%,transparent_65%)] transition-transform duration-300 ease-out" style={{ transform: "translate(-999px,-999px)" }} />
        <div className="noema-grain absolute inset-0 opacity-[.07] mix-blend-overlay" />
        <div className="absolute inset-0 shadow-[inset_0_0_200px_60px_#05030a]" />
      </div>
      <GlassDefs />
      <div className="fixed right-3 top-3 z-[140] flex gap-2">
        <button onClick={toggle} aria-label={fs ? "Sair da tela cheia" : "Tela cheia"} className="nv-glass nv-pill grid h-11 w-11 place-items-center text-[14px] hover:scale-105">{fs ? "🗗" : "⛶"}</button>
        <Link href={exit} onClick={() => document.fullscreenElement && document.exitFullscreen()} aria-label="Sair do NOEMA" className="nv-glass nv-pill grid h-11 w-11 place-items-center text-[15px] hover:scale-105">✕</Link>
      </div>
      <motion.div className="relative" initial={reduce ? false : { opacity: 0, scale: 1.02, filter: "blur(8px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>
    </div>
  );
}

const SHAPES = [
  { k: "tri", x: "8%", y: "18%", size: 90, d: 40, t: 18, o: 0.35, fill: true }, { k: "ring", x: "82%", y: "12%", size: 140, d: 25, t: 26, o: 0.4, fill: false },
  { k: "dia", x: "88%", y: "62%", size: 70, d: 60, t: 22, o: 0.3, fill: false }, { k: "tri", x: "14%", y: "72%", size: 130, d: 30, t: 30, o: 0.25, fill: false },
  { k: "ring", x: "48%", y: "86%", size: 60, d: 70, t: 16, o: 0.35, fill: false }, { k: "tri", x: "66%", y: "38%", size: 44, d: 90, t: 14, o: 0.3, fill: true },
  { k: "dia", x: "30%", y: "8%", size: 40, d: 80, t: 20, o: 0.3, fill: false },
] as const;

/** Tipografia cinética: as palavras sobem e se revelam em sequência. */
export function Kinetic({ text, className = "", delay = 0, as: Tag = "h1" }: { text: string; className?: string; delay?: number; as?: "h1" | "h2" | "p" }) {
  const reduce = useReducedMotion(), M = motion[Tag];
  return (
    <M className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[.08em] align-bottom">
          <motion.span className="inline-block" initial={reduce ? false : { y: "110%", rotate: 6 }} animate={{ y: 0, rotate: 0 }} transition={{ delay: delay + i * 0.07, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>{w}&nbsp;</motion.span>
        </span>))}
    </M>
  );
}

/** Bloco que surge ao entrar na tela. */
export function Reveal({ children, i = 0 }: { children: React.ReactNode; i?: number }) {
  const reduce = useReducedMotion();
  return <motion.div initial={reduce ? false : { opacity: 0, y: 50, filter: "blur(6px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: true, margin: "-10% 0px" }} transition={{ duration: 0.8, delay: (i % 3) * 0.05, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>;
}
