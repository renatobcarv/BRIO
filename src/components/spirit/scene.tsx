"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { LakeShader } from "./lake-shader";
import { useReducedMotion } from "motion/react";
import { natureOn, setNature, chime } from "./sound";

/**
 * O Recanto: um refúgio na criação. Cachoeiras caindo num poço de água escura e calma, rochas com musgo verde, céu aberto.
 * A luz muda com a hora do dia (amanhecer, dia, entardecer, noite); névoa sobe das quedas, a água cintila,
 * e à noite aparecem estrelas e vaga-lumes. Sem símbolos religiosos: só criação, água, luz e quietude.
 * Fotos do lago por horário, animadas pelo shader sobre a paisagem pintada.
 */
export type Period = "amanhecer" | "dia" | "entardecer" | "noite";
export const periodOf = (h: number): Period => (h >= 5 && h < 8 ? "amanhecer" : h >= 8 && h < 17 ? "dia" : h >= 17 && h < 19.5 ? "entardecer" : "noite");

const SKY: Record<Period, { top: string; mid: string; low: string; sun: string; light: string; wall: string; rock: string; moss: string; water: string }> = {
  amanhecer: { top: "#4f78c4", mid: "#f2b48f", low: "#ffe0b0", sun: "#fff1c9", light: "255,220,160", wall: "#0b120d", rock: "#4a3b30", moss: "#4f7a3a", water: "#1c2a24" },
  dia: { top: "#1f6fd6", mid: "#5aa9ef", low: "#cfe9ff", sun: "#fffbe8", light: "255,248,220", wall: "#09130c", rock: "#5a4a3c", moss: "#5f9a3f", water: "#1a2b22" },
  entardecer: { top: "#3c3a7a", mid: "#e48a6c", low: "#f9c17f", sun: "#ffd18a", light: "255,180,120", wall: "#0d0d0b", rock: "#43302a", moss: "#4c6a34", water: "#1c1d1a" },
  noite: { top: "#081430", mid: "#16295a", low: "#243b6e", sun: "#e8efff", light: "180,205,255", wall: "#04080a", rock: "#2a303c", moss: "#284636", water: "#0a1420" },
};

export function Scene() {
  const reduce = useReducedMotion(), cv = useRef<HTMLCanvasElement>(null);
  const [hour, setHour] = useState(8), [failedSource, setFailedSource] = useState<string | null>(null), [nat, setNat] = useState(false);
  const p = periodOf(hour);
  const lakeSrc = `/espiritual/bg/${p === "noite" ? "lago-noite" : hour >= 12 ? "lago-tarde" : "lago"}.jpg`;
  const fail = useCallback(() => setFailedSource(lakeSrc), [lakeSrc]);
  useEffect(() => { const t = () => { const d = new Date(); setHour(d.getHours() + d.getMinutes() / 60); }; t(); const i = setInterval(t, 60000); setNat(natureOn()); return () => { clearInterval(i); setNature(false); }; }, []);
  // Natureza só começa depois de um toque (regra dos navegadores para áudio).
  useEffect(() => { if (!nat) return; const go = () => setNature(true, p); window.addEventListener("pointerdown", go, { once: true }); go(); return () => window.removeEventListener("pointerdown", go); }, [nat, p]);
  useEffect(() => {
    const c = cv.current; if (!c) return; const g = c.getContext("2d")!; let w = 0, h = 0, raf = 0; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const night = p === "noite", L = SKY[p].light;
    // Poeira nos feixes de luz (dia) ou vaga-lumes (noite).
    const N = night ? 34 : Math.min(90, Math.round((w * h) / 16000));
    const pts = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.15, vy: -Math.random() * 0.12 - 0.02, r: night ? Math.random() * 1.6 + 1 : Math.random() * 1.3 + 0.3, t: Math.random() * 6, s: Math.random() * 0.02 + 0.01 }));
    const sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const onFx = (e: Event) => { const d = (e as CustomEvent<{ x?: number; y?: number }>).detail; for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = Math.random() * 2.4 + 0.4; sparks.push({ x: d.x ?? w / 2, y: d.y ?? h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0 }); } };
    window.addEventListener("recanto:luz", onFx);
    const draw = () => {
      g.clearRect(0, 0, w, h);
      for (const q of pts) {
        if (!reduce) { q.t += q.s; q.x += q.vx + Math.sin(q.t) * 0.15; q.y += night ? Math.cos(q.t * 0.7) * 0.25 : q.vy; }
        if (q.y < -10) { q.y = h + 10; q.x = Math.random() * w; } if (q.y > h + 10) q.y = -10; if (q.x < -10) q.x = w + 10; if (q.x > w + 10) q.x = -10;
        // A poeira só brilha dentro da faixa diagonal do feixe de luz.
        const beam = night ? 1 : Math.max(0, 1 - Math.abs(q.y - h * 0.58) / (h * 0.3)); // gotículas brilham perto das quedas
        const a = night ? 0.35 + Math.sin(q.t * 3) * 0.35 : (0.15 + Math.sin(q.t * 2) * 0.1) + beam * 0.55;
        if (a <= 0.02) continue;
        g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        g.fillStyle = night ? `rgba(220,255,150,${a})` : `rgba(${L},${a})`;
        if (night || beam > 0.5) { g.shadowColor = night ? "#d9ff8a" : `rgb(${L})`; g.shadowBlur = night ? 12 : 6; }
        g.fill(); g.shadowBlur = 0;
      }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vx *= 0.97; s.vy = s.vy * 0.97 - 0.01; s.life++; const k = 1 - s.life / 70;
        g.globalAlpha = Math.max(0, k); g.fillStyle = `rgb(${L})`; g.shadowColor = `rgb(${L})`; g.shadowBlur = 12; g.beginPath(); g.arc(s.x, s.y, 1.8 * k + 0.4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.shadowBlur = 0; if (s.life > 70) sparks.splice(i, 1); }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); window.removeEventListener("recanto:luz", onFx); };
  }, [p, reduce]);
  const s = SKY[p], night = p === "noite";
  const flip = () => { const v = !nat; setNat(v); setNature(v, p); if (v) chime(); };
  return (
    <>
      <div aria-hidden className="spirit-scene pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ background: s.wall }}>
        {(
          /* Paisagem pintada: céu e nuvens, paredão de rocha com musgo, cachoeiras, poço que reflete a luz. */
          <div className="absolute inset-0">
            <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${s.top} 0%, ${s.mid} 45%, ${s.low} 62%)` }} />
            {night && <div className="rc-stars absolute inset-x-0 top-0 h-[55%]" />}
            <div className="rc-sun absolute rounded-full" style={{ width: night ? 54 : 90, height: night ? 54 : 90, left: p === "entardecer" ? "12%" : p === "amanhecer" ? "78%" : "68%", top: p === "dia" ? "6%" : night ? "8%" : "30%", background: s.sun, boxShadow: `0 0 90px 45px ${s.sun}${night ? "33" : "77"}` }} />
            <div className="rc-cloud absolute left-[-30%] top-[8%] h-16 w-80 rounded-full bg-white blur-2xl" style={{ opacity: night ? 0.05 : 0.7 }} />
            <div className="rc-cloud absolute left-[-55%] top-[18%] h-12 w-96 rounded-full bg-white blur-2xl [animation-delay:-45s]" style={{ opacity: night ? 0.04 : 0.55 }} />
            <div className="rc-cloud absolute left-[-80%] top-[3%] h-14 w-72 rounded-full bg-white blur-2xl [animation-delay:-90s]" style={{ opacity: night ? 0.04 : 0.6 }} />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="rc-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.rock} /><stop offset=".7" stopColor={s.rock} stopOpacity=".9" /><stop offset="1" stopColor={s.wall} /></linearGradient>
                <linearGradient id="rc-pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.water} /><stop offset=".5" stopColor={night ? "#0a1016" : "#2b1a0c"} /><stop offset="1" stopColor={night ? "#05080b" : "#8a5a1c"} /></linearGradient>
                {/* Água corrente: listras que descem sem parar */}
                <pattern id="rc-flow" width="7" height="46" patternUnits="userSpaceOnUse">
                  <rect width="7" height="46" fill={night ? "#9fb3c9" : "#e4f2ff"} />
                  <rect x="1" width="1.6" height="26" fill="#fff" /><rect x="4.4" y="18" width="1.2" height="20" fill="#fff" opacity=".8" />
                  <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 46" dur="0.7s" repeatCount="indefinite" />
                </pattern>
                <filter id="rc-soft"><feGaussianBlur stdDeviation="6" /></filter>
              </defs>
              {/* paredão de rocha em semicírculo, com fendas verticais */}
              <path d="M0 300 L50 270 L120 290 L190 250 L270 268 L340 236 L420 258 L500 228 L590 250 L660 226 L740 252 L820 232 L900 262 L1000 244 L1000 650 L0 650Z" fill="url(#rc-rock)" />
              {[90, 240, 380, 520, 690, 860].map((x, k) => <path key={k} d={`M${x} ${262 + (k % 3) * 8} l${k % 2 ? 8 : -6} 120 l${k % 2 ? -4 : 5} 140`} stroke={s.wall} strokeOpacity=".35" strokeWidth="3" fill="none" />)}
              {/* musgo e vegetação em manchas sobre a rocha */}
              {[[40, 300, 150, 70], [230, 280, 120, 90], [420, 300, 90, 60], [640, 270, 140, 80], [840, 290, 160, 100], [120, 430, 110, 60], [560, 420, 100, 70], [780, 440, 130, 60], [0, 520, 200, 90], [820, 520, 180, 90]].map(([x, y, w2, h2], k) => (
                <ellipse key={k} cx={x + w2 / 2} cy={y + h2 / 2} rx={w2 / 2} ry={h2 / 2} fill={s.moss} opacity={0.55 + (k % 3) * 0.12} filter="url(#rc-soft)" />))}
              <path d="M0 300 L50 270 L120 290 L190 250 L270 268 L340 236 L420 258 L500 228 L590 250 L660 226 L740 252 L820 232 L900 262 L1000 244 L1000 290 L0 330Z" fill={s.moss} opacity=".9" />
              {/* quedas d'água: mais largas embaixo, com espuma na base */}
              {[[170, 22, 300], [318, 44, 262], [470, 14, 330], [620, 52, 250], [790, 26, 286]].map(([x, wd, y0], k) => (
                <g key={k}>
                  <path d={`M${x} ${y0} C${x - 6} ${y0 + 120} ${x + 4} ${y0 + 240} ${x - 10} 640 L${x + wd + 10} 640 C${x + wd + 2} ${y0 + 240} ${x + wd + 8} ${y0 + 120} ${x + wd} ${y0}Z`} fill="url(#rc-flow)" opacity=".85" />
                  <path d={`M${x} ${y0} L${x + wd} ${y0} L${x + wd + 10} 640 L${x - 10} 640Z`} fill="#fff" opacity=".16" filter="url(#rc-soft)" />
                  <ellipse cx={x + wd / 2} cy="640" rx={wd + 30} ry="16" fill="#fff" opacity=".55" filter="url(#rc-soft)" className="rc-sun" />
                </g>))}
              {/* poço escuro com reflexos das quedas */}
              <rect x="0" y="632" width="1000" height="368" fill="url(#rc-pool)" />
              {[[170, 22], [318, 44], [470, 14], [620, 52], [790, 26]].map(([x, wd], k) => <rect key={k} x={x - 4} y="645" width={wd + 8} height="170" fill="#fff" opacity=".1" filter="url(#rc-soft)" />)}
              {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={120 + k * 130} y={670 + k * 42} width={170 - k * 12} height="2.5" rx="1" fill="#fff" opacity=".22" className="rc-ripple" style={{ animationDelay: `${-k * 0.9}s` }} />)}
              {/* margem com capim e a pedra da frente */}
              <path d="M0 640 C80 625 160 650 240 640 L240 1000 L0 1000Z" fill={s.moss} opacity=".7" />
              <path d="M1000 636 C900 622 840 650 760 640 L760 1000 L1000 1000Z" fill={s.moss} opacity=".6" />
              <path d="M200 1000 C230 870 400 840 540 872 C660 900 720 955 740 1000Z" fill={s.rock} />
              <path d="M230 1000 C260 890 400 862 520 888 C620 910 680 958 700 1000Z" fill="#000" opacity=".18" />
            </svg>
            {/* névoa subindo das quedas */}
            <div className="rc-mist absolute inset-x-0 top-[52%] h-[16%]" />
          </div>
        )}
        {/* A foto do lago com shader por cima da paisagem pintada (que fica de reserva). */}
        {failedSource !== lakeSrc && <LakeShader key={lakeSrc} src={lakeSrc} period={p} onFail={fail} />}
        {/* Raios de sol atravessando a névoa */}
        <div className="rc-beams absolute inset-0" style={{ ["--l" as string]: s.light, opacity: night ? 0.25 : 0.8 }} />
        {/* Véu para leitura: escurece à esquerda e embaixo, onde fica o conteúdo, sem apagar a paisagem. */}
        <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${s.wall}b0 0%, ${s.wall}70 35%, transparent 70%), linear-gradient(0deg, ${s.wall}99 0%, transparent 35%)` }} />
        <canvas ref={cv} className="absolute inset-0 h-full w-full" />
        <div className="rc-grain absolute inset-0 opacity-[.05] mix-blend-overlay" />
        <div className="absolute inset-0 shadow-[inset_0_0_220px_80px_rgba(0,0,0,.75)]" />
      </div>
      <button onClick={flip} aria-pressed={nat} aria-label={nat ? "Desligar sons da natureza" : "Ligar sons da natureza"} title="Sons da natureza"
        className={`rc-glass fixed right-4 top-[calc(env(safe-area-inset-top)+72px)] z-30 grid h-11 w-11 place-items-center rounded-full text-[16px] transition hover:scale-105 md:right-6 ${nat ? "text-[#f2dfae]" : "text-white/45"}`}>{nat ? "🍃" : "🔈"}</button>
    </>
  );
}

/** Um brilho de luz no ponto do toque (completar um passo, marcar leitura). */
export const glow = (x?: number, y?: number) => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("recanto:luz", { detail: { x, y } })); };
