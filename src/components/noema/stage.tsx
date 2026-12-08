"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ambientOn, setAmbient, setSound, sfx, soundOn } from "./fx";
import { GlassDefs } from "./glass";

/** Palco do NOEMA: tela inteira por cima do BRIO. Três camadas de estrelas com profundidade, aurora, estrelas cadentes,
 *  explosões no clique, dobra de luz nas transições, arte de fundo por tema e sons sintetizados (com botão para desligar). */
export function NoemaStage({ children, exit = "/estudos" }: { children: React.ReactNode; exit?: string }) {
  const reduce = useReducedMotion(), cv = useRef<HTMLCanvasElement>(null), glow = useRef<HTMLDivElement>(null), par = useRef<HTMLDivElement>(null), [fs, setFs] = useState(false);
  const [snd, setSnd] = useState(true), [ambi, setAmbi] = useState(false), [theme, setTheme] = useState("orbita"), [warp, setWarp] = useState(0), [bgOk, setBgOk] = useState(true);
  useEffect(() => { setSnd(soundOn()); setAmbi(ambientOn()); }, []);
  useEffect(() => { const on = () => setFs(!!document.fullscreenElement); document.addEventListener("fullscreenchange", on); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("fullscreenchange", on); document.body.style.overflow = ""; setAmbient(false); }; }, []);
  // Ambiente só começa depois de um toque (regra dos navegadores para áudio).
  useEffect(() => { if (!ambi) return; const go = () => setAmbient(true); window.addEventListener("pointerdown", go, { once: true }); go(); return () => window.removeEventListener("pointerdown", go); }, [ambi]);
  useEffect(() => { setBgOk(true); }, [theme]);
  useEffect(() => {
    const c = cv.current; if (!c) return; const g = c.getContext("2d")!; let w = 0, h = 0, raf = 0; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const mouse = { x: -999, y: -999 }; let speed = 1, scrollY = 0, lastScroll = 0, nextStar = performance.now() + 3000;
    const scroller = document.querySelector<HTMLElement>("[data-noema-scroll]");
    const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const N = Math.min(170, Math.round((w * h) / 9000));
    // z: 0 = fundo (pequenas, lentas), 2 = frente (maiores, rápidas, reagem mais ao scroll).
    const pts = Array.from({ length: N }, (_, i) => { const z = i % 3; return { x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.12 * (z + 1), vy: (Math.random() - 0.5) * 0.12 * (z + 1), r: Math.random() * 0.8 + 0.3 + z * 0.5, t: Math.random() * 6, z, hue: Math.random() < 0.15 ? 1 : 0 }; });
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string };
    const sparks: Spark[] = [], stars: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const COLORS = ["#E9D5FF", "#B794F6", "#8B5CF6", "#F5F0FF", "#f0abfc"];
    const burst = (x: number, y: number, n = 18, power = 3) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = Math.random() * power + 0.5; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 40 + Math.random() * 30, r: Math.random() * 2 + 0.6, c: COLORS[i % COLORS.length] }); } };
    const onFx = (e: Event) => {
      const d = (e as CustomEvent<{ kind: string; x?: number; y?: number; theme?: string }>).detail;
      if (d.kind === "theme" && d.theme) return setTheme(d.theme);
      if (reduce) return;
      if (d.kind === "burst") burst(d.x ?? w / 2, d.y ?? h / 2);
      if (d.kind === "warp") { speed = 14; setWarp((k) => k + 1); }
      if (d.kind === "success") { for (let k = 0; k < 6; k++) setTimeout(() => burst(w * (0.15 + Math.random() * 0.7), h * (0.2 + Math.random() * 0.5), 40, 6), k * 180); }
    };
    window.addEventListener("noema:fx", onFx);
    const move = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; if (glow.current) glow.current.style.transform = `translate(${e.clientX - 300}px, ${e.clientY - 300}px)`; if (par.current && !reduce) { const nx = e.clientX / w - 0.5, ny = e.clientY / h - 0.5; par.current.style.setProperty("--px", String(nx)); par.current.style.setProperty("--py", String(ny)); } };
    window.addEventListener("pointermove", move);
    // Som e faísca em todo botão e link, sem precisar mexer em cada componente.
    const down = (e: PointerEvent) => { const el = (e.target as HTMLElement).closest("button,a,[role=button],input[type=range]"); if (!el) return; sfx.click(); if (!reduce) burst(e.clientX, e.clientY, 12, 2.2); };
    const over = (e: PointerEvent) => { const el = (e.target as HTMLElement).closest("button,a,[role=button]"); if (el && !el.contains(e.relatedTarget as Node)) sfx.hover(); };
    window.addEventListener("pointerdown", down); window.addEventListener("pointerover", over);
    const onScroll = () => { if (!scroller) return; scrollY = scroller.scrollTop; const dv = scrollY - lastScroll; lastScroll = scrollY; speed = Math.min(6, speed + Math.abs(dv) * 0.02); if (par.current) par.current.style.setProperty("--sy", String(scrollY)); };
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    const draw = (now: number) => {
      g.clearRect(0, 0, w, h);
      speed += (1 - speed) * 0.04;
      const cx = w / 2, cy = h / 2, warping = speed > 3;
      for (const p of pts) {
        if (!reduce) {
          const k = (p.z + 1) / 3; p.t += 0.02;
          if (warping) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1; p.x += (dx / d) * speed * k * 1.4; p.y += (dy / d) * speed * k * 1.4; }
          else { p.x += p.vx * speed; p.y += p.vy * speed; }
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy); if (d < 130 && d > 0) { p.x += (dx / d) * 0.8 * k; p.y += (dy / d) * 0.8 * k; }
        }
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        const py = ((p.y - scrollY * 0.04 * (p.z + 1)) % h + h) % h, a = (0.25 + p.z * 0.15) + Math.sin(p.t) * 0.2;
        if (warping) { const dx = p.x - cx, dy = py - cy, d = Math.hypot(dx, dy) || 1, L = speed * 3 * ((p.z + 1) / 3); g.strokeStyle = `rgba(233,213,255,${Math.min(0.8, a + 0.2)})`; g.lineWidth = p.r; g.beginPath(); g.moveTo(p.x, py); g.lineTo(p.x - (dx / d) * L, py - (dy / d) * L); g.stroke(); continue; }
        g.beginPath(); g.arc(p.x, py, p.r, 0, Math.PI * 2); g.fillStyle = p.hue ? `rgba(240,171,252,${a})` : `rgba(233,213,255,${a})`;
        if (p.z === 2) { g.shadowColor = "#B794F6"; g.shadowBlur = 8; } g.fill(); g.shadowBlur = 0;
      }
      if (!warping) for (let i = 0; i < pts.length; i++) { const a = pts[i]; if (a.z === 0) continue; for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j]; if (b.z !== a.z) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 120) continue;
        const near = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < 200;
        g.strokeStyle = near ? `rgba(183,148,246,${0.6 * (1 - d / 120)})` : `rgba(139,92,246,${0.16 * (1 - d / 120)})`; g.lineWidth = near ? 0.9 : 0.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      } }
      // Estrelas cadentes de tempos em tempos.
      if (!reduce && now > nextStar) { nextStar = now + 4000 + Math.random() * 7000; stars.push({ x: Math.random() * w * 0.8 + w * 0.2, y: Math.random() * h * 0.4, vx: -(6 + Math.random() * 5), vy: 2.5 + Math.random() * 2, life: 0 }); }
      for (let i = stars.length - 1; i >= 0; i--) { const s = stars[i]; s.x += s.vx; s.y += s.vy; s.life++;
        const grd = g.createLinearGradient(s.x, s.y, s.x - s.vx * 14, s.y - s.vy * 14); grd.addColorStop(0, "rgba(245,240,255,.9)"); grd.addColorStop(1, "rgba(183,148,246,0)");
        g.strokeStyle = grd; g.lineWidth = 1.6; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 14, s.y - s.vy * 14); g.stroke();
        if (s.life > 90 || s.x < -100 || s.y > h + 100) stars.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vx *= 0.96; s.vy = s.vy * 0.96 + 0.04; s.life++;
        const k = 1 - s.life / s.max; g.globalAlpha = Math.max(0, k); g.fillStyle = s.c; g.shadowColor = s.c; g.shadowBlur = 10; g.beginPath(); g.arc(s.x, s.y, s.r * (0.5 + k), 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1; g.shadowBlur = 0; if (s.life >= s.max) sparks.splice(i, 1); }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); window.removeEventListener("pointermove", move); window.removeEventListener("noema:fx", onFx); window.removeEventListener("pointerdown", down); window.removeEventListener("pointerover", over); scroller?.removeEventListener("scroll", onScroll); };
  }, [reduce]);
  const toggle = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  const flipSnd = () => { const v = !snd; setSnd(v); setSound(v); if (!v) setAmbi(false); };
  const flipAmb = () => { const v = !ambi; setAmbi(v); if (v && !snd) { setSnd(true); setSound(true); } setAmbient(v); };
  return (
    <div className="noema-root fixed inset-0 z-[120] overflow-y-auto overflow-x-hidden bg-[var(--nv-void)] text-[var(--nv-ivory)]" data-noema-scroll>
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,#2a1650_0%,transparent_55%),radial-gradient(ellipse_at_90%_100%,#1d1240_0%,transparent_50%)]" />
        {/* Arte de fundo por tema (public/noema/bg/<tema>.webp). Sem o arquivo, some sem deixar buraco. */}
        <AnimatePresence>
          {bgOk && (
            // eslint-disable-next-line @next/next/no-img-element
            <motion.img key={theme} src={`/noema/bg/${theme}.webp`} alt="" onError={() => setBgOk(false)} className="nv-kenburns absolute inset-0 h-full w-full object-cover object-[8%_center] mix-blend-screen md:object-center"
              initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} transition={{ duration: 1.6 }} />)}
        </AnimatePresence>
        <div className="nv-aurora absolute inset-[-20%]"><span /><span /><span /></div>
        <canvas ref={cv} className="absolute inset-0 h-full w-full" />
        <div ref={par} className="absolute inset-0" style={{ ["--px" as string]: "0", ["--py" as string]: "0", ["--sy" as string]: "0" }}>
          {SHAPES.map((s, i) => (
            <div key={i} className="absolute transition-transform duration-700 ease-out" style={{ left: s.x, top: s.y, transform: `translate(calc(var(--px) * ${s.d}px), calc(var(--py) * ${s.d}px + var(--sy) * ${-s.d / 400}px))` }}>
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
      {/* Dobra de luz: uma onda clara atravessa a tela a cada troca de etapa. */}
      <AnimatePresence>
        {warp > 0 && !reduce && (
          <motion.div key={warp} aria-hidden className="pointer-events-none fixed inset-0 z-[135]" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.1, ease: "easeOut" }}>
            <motion.div className="absolute inset-y-0 w-[45%] bg-[linear-gradient(90deg,transparent,rgba(183,148,246,.28),rgba(245,240,255,.45),rgba(183,148,246,.28),transparent)] blur-xl"
              initial={{ x: "-60vw", skewX: -18 }} animate={{ x: "160vw" }} transition={{ duration: 0.9, ease: [0.65, 0, 0.35, 1] }} />
            <motion.div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,.35),transparent_60%)]" initial={{ scale: 0.3, opacity: 0.9 }} animate={{ scale: 2.2, opacity: 0 }} transition={{ duration: 0.9 }} />
          </motion.div>)}
      </AnimatePresence>
      <GlassDefs />
      <div className="fixed right-3 top-3 z-[140] flex gap-2">
        <button onClick={flipAmb} aria-pressed={ambi} aria-label={ambi ? "Desligar trilha ambiente" : "Ligar trilha ambiente"} title="Trilha ambiente" className={`nv-glass nv-pill hidden h-11 w-11 place-items-center text-[15px] hover:scale-105 sm:grid ${ambi ? "text-[var(--nv-moon)]" : "text-white/40"}`}>♫</button>
        <button onClick={flipSnd} aria-pressed={snd} aria-label={snd ? "Desligar sons" : "Ligar sons"} title="Sons" className="nv-glass nv-pill grid h-11 w-11 place-items-center text-[15px] hover:scale-105">{snd ? "🔊" : "🔇"}</button>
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
