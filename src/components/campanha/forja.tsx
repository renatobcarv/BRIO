"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useTransition } from "react";
import { METRICS, PILLARS, PILLAR_ORDER, type Goal, type MetricKind, type Pillar } from "@/lib/campaign";
import { startCampaign } from "@/app/(app)/sistema/campanha/actions";

const EASE = [0.16, 1, 0.3, 1] as const;
const br = (n: number, d = 0) => n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const PER_TXT: Record<Goal["per"], string> = { total: "até o fim", semana: "por semana", mes: "por mês" };
const OPTIONS: Record<Pillar, MetricKind[]> = { corpo: ["peso", "treinos", "manual"], mente: ["estudo", "leitura"], financas: ["guardar", "gastos"], espirito: ["biblia", "pioneiro"] };

type Draft = { name: string; identity: string; weeks: 12 | 16 | 26; mode: "normal" | "caverna"; goals: Goal[] };

export function Forja({ kg, initial }: { kg: number | null; initial?: Partial<Draft> }) {
  const reduce = useReducedMotion();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0), [dir, setDir] = useState(1), [err, setErr] = useState<string | null>(null), [won, setWon] = useState(false);
  const mk = (kind: MetricKind, extra: Partial<Goal> = {}): Goal => ({ id: kind === "manual" ? `manual${Date.now().toString(36)}` : kind, pillar: METRICS[kind].pillar, kind, label: METRICS[kind].label, target: METRICS[kind].def, per: METRICS[kind].per, ...extra });
  const [d, setD] = useState<Draft>({
    name: initial?.name ?? "", identity: initial?.identity ?? "", weeks: initial?.weeks ?? 16, mode: initial?.mode ?? "normal",
    goals: initial?.goals ?? [mk("peso", { start: kg ?? undefined, target: kg ? Math.round((kg - 8) * 2) / 2 : 80 }), mk("treinos"), mk("estudo"), mk("guardar"), mk("biblia")],
  });
  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); setErr(null); };
  const STEPS = ["Começo", "Propósito", "Ritmo", "Pilares", "Pacto"];
  const can = step !== 1 || d.name.trim().length >= 2;

  const submit = () => start(async () => {
    const e = await startCampaign({ name: d.name, identity: d.identity, weeks: d.weeks, mode: d.mode, goals: d.goals.map((g) => ({ ...g, label: g.label || METRICS[g.kind].label })) });
    if (e) { setErr(e); return; }
    setWon(true); setTimeout(() => { window.location.assign("/sistema/campanha"); }, reduce ? 200 : 1700);
  });

  return (
    <div className="cp-forja relative mx-auto max-w-3xl pb-16">
      <div className="mb-6 flex items-center gap-2" aria-label={`Etapa ${step + 1} de ${STEPS.length}`}>
        {STEPS.map((s, i) => <button key={s} onClick={() => i < step && go(i)} className="group flex flex-1 flex-col gap-1.5 text-left" disabled={i >= step}>
          <span className="h-1 overflow-hidden rounded-full bg-[#27272a]"><motion.i className="block h-full bg-[#fafafa]" animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.6, ease: EASE }} /></span>
          <span className={`hidden text-[11px] sm:block ${i === step ? "text-[#fafafa]" : "text-[#52525b]"}`}>{s}</span>
        </button>)}
      </div>

      <div className="relative min-h-[460px]">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: reduce ? 0 : dir * 48, filter: "blur(8px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: reduce ? 0 : dir * -48, filter: "blur(8px)" }} transition={{ duration: 0.55, ease: EASE }}>
            {step === 0 && <Intro onGo={() => go(1)} />}
            {step === 1 && <section>
              <h2 className="cp-h">Qual é a campanha?</h2>
              <p className="cp-sub">Um nome curto que você vai ver todo dia. Depois, quem você está se tornando.</p>
              <input autoFocus className="cp-big-input mt-8" placeholder="Ex.: Forja 80" maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
              <textarea className="cp-mid-input mt-4" rows={2} maxLength={140} placeholder="Ex.: Homem de família, íntegro e firme, que põe Jeová em primeiro lugar." value={d.identity} onChange={(e) => setD({ ...d, identity: e.target.value })} />
            </section>}
            {step === 2 && <section>
              <h2 className="cp-h">Quanto tempo e com que força?</h2>
              <p className="cp-sub">Curto o bastante para ter urgência. Longo o bastante para mudar o corpo e o bolso.</p>
              <div className="mt-8 grid grid-cols-3 gap-3">{([12, 16, 26] as const).map((w) => <Choice key={w} on={d.weeks === w} onClick={() => setD({ ...d, weeks: w })}>
                <span className="text-[44px] font-semibold leading-none tracking-[-.04em] num">{w}</span><span className="mt-2 text-[13px] text-[#a1a1aa]">semanas{w === 16 ? " · recomendado" : ""}</span><span className="text-[12px] text-[#71717a]">{w === 12 ? "3 meses" : w === 16 ? "4 meses" : "6 meses"}</span></Choice>)}</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Choice on={d.mode === "normal"} onClick={() => setD({ ...d, mode: "normal" })}><span className="text-[18px] font-semibold">Normal</span><span className="mt-1 text-[13px] text-[#a1a1aa]">Atraso é recuperado nas semanas seguintes, com cobrança firme.</span></Choice>
                <Choice on={d.mode === "caverna"} onClick={() => setD({ ...d, mode: "caverna" })} dark><span className="text-[18px] font-semibold">Modo Caverna</span><span className="mt-1 text-[13px] text-[#a1a1aa]">Foco total. Cobrança dura e sem desculpas; atraso pesa mais.</span></Choice>
              </div>
            </section>}
            {step === 3 && <Pillars d={d} setD={setD} mk={mk} kg={kg} />}
            {step === 4 && <section>
              <h2 className="cp-h">O pacto.</h2>
              <p className="cp-sub">É isso que o Sistema vai cobrar de você pelas próximas {d.weeks} semanas.</p>
              <div className="cp-contract mt-8 rounded-[24px] border border-white/[.1] p-6">
                <p className="text-[12px] uppercase tracking-[.22em] text-[#a1a1aa]">{d.weeks} semanas{d.mode === "caverna" ? " · Modo Caverna" : ""}</p>
                <p className="mt-2 text-[32px] font-semibold leading-tight tracking-[-.03em]">{d.name || "Sem nome"}</p>
                {d.identity && <p className="mt-2 text-[15px] text-[#d4d4d8]">{d.identity}</p>}
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">{d.goals.map((g) => <li key={g.id} className="flex items-center gap-3 rounded-[16px] bg-white/[.04] px-4 py-3">
                  <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PILLARS[g.pillar].color }} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{g.label}</span><span className="block text-[12px] text-[#a1a1aa]">{goalLine(g, kg)}</span></span></li>)}</ul>
              </div>
              <div className="mt-8 grid place-items-center"><Hold onDone={submit} busy={pending} won={won} /></div>
              {err && <p className="mt-4 text-center text-sm text-[#ff6961]">{err}</p>}
            </section>}
          </motion.div>
        </AnimatePresence>
      </div>

      {step > 0 && step < 4 && <div className="mt-8 flex items-center justify-between">
        <button onClick={() => go(step - 1)} className="btn">Voltar</button>
        <button onClick={() => go(step + 1)} disabled={!can || (step === 3 && d.goals.length === 0)} className="btn btn-accent min-w-32">Continuar</button>
      </div>}
      <AnimatePresence>{won && <Burst />}</AnimatePresence>
    </div>
  );
}

function goalLine(g: Goal, kg: number | null) {
  const m = METRICS[g.kind];
  if (g.kind === "peso") return `${br(g.start ?? kg ?? 0, 1)} → ${br(g.target, 1)} kg`;
  if (m.unit === "R$") return `R$ ${br(g.target)} ${PER_TXT[g.per]}${g.kind === "gastos" ? " no máximo" : ""}`;
  if (g.kind === "estudo" || g.kind === "pioneiro") return `${g.target >= 60 ? `${br(g.target / 60, 1)} h` : `${g.target} min`} ${PER_TXT[g.per]}`;
  return `${br(g.target)} ${m.unit} ${PER_TXT[g.per]}`;
}

function Intro({ onGo }: { onGo: () => void }) {
  const reduce = useReducedMotion();
  const lines = ["Uma direção.", "Quatro pilares.", "Cada dia apontando para o mesmo lugar."];
  return (
    <section className="relative grid min-h-[460px] place-content-center text-center">
      <div className="cp-orbit" aria-hidden>{PILLAR_ORDER.map((p, i) => <span key={p} style={{ ["--c" as string]: PILLARS[p].color, ["--d" as string]: `${i * -2.5}s` }} />)}</div>
      {lines.map((l, i) => <motion.p key={l} initial={{ opacity: 0, y: reduce ? 0 : 16, filter: "blur(10px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.9, delay: reduce ? 0 : 0.2 + i * 0.55, ease: EASE }}
        className={`relative ${i === 2 ? "mt-2 text-[17px] text-[#a1a1aa]" : "text-[clamp(30px,6vw,52px)] font-semibold leading-[1.05] tracking-[-.04em]"}`}>{l}</motion.p>)}
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 2 }} onClick={onGo} className="btn btn-accent relative mx-auto mt-10 h-12 px-8 text-[15px]">Montar minha Campanha</motion.button>
    </section>
  );
}

function Choice({ on, onClick, children, dark }: { on: boolean; onClick: () => void; children: React.ReactNode; dark?: boolean }) {
  return <motion.button whileTap={{ scale: 0.97 }} onClick={onClick} aria-pressed={on}
    className={`relative flex flex-col items-start rounded-[22px] border p-5 text-left transition-colors ${on ? "border-[#fafafa] bg-white/[.08]" : "border-white/[.08] bg-[#121214]/80 hover:border-white/20"} ${dark && on ? "cp-cave" : ""}`}>
    {on && <motion.span layoutId={undefined} className="absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full bg-[#fafafa] text-[12px] text-[#09090b]" initial={{ scale: 0 }} animate={{ scale: 1 }}>✓</motion.span>}
    {children}</motion.button>;
}

function Pillars({ d, setD, mk, kg }: { d: Draft; setD: (x: Draft) => void; mk: (k: MetricKind, e?: Partial<Goal>) => Goal; kg: number | null }) {
  const set = (id: string, patch: Partial<Goal>) => setD({ ...d, goals: d.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  const has = (k: MetricKind) => d.goals.some((g) => g.kind === k);
  const add = (k: MetricKind) => setD({ ...d, goals: [...d.goals, mk(k, k === "peso" ? { start: kg ?? undefined, target: kg ? Math.round((kg - 8) * 2) / 2 : 80 } : {})] });
  const del = (id: string) => setD({ ...d, goals: d.goals.filter((g) => g.id !== id) });
  return (
    <section>
      <h2 className="cp-h">Os quatro pilares.</h2>
      <p className="cp-sub">Até dois alvos por pilar. O BRIO mede sozinho pelos seus registros e divide em semanas e dias.</p>
      <div className="mt-8 grid gap-3">
        {PILLAR_ORDER.map((p) => {
          const gs = d.goals.filter((g) => g.pillar === p), full = gs.length >= 2;
          return <div key={p} className="rounded-[22px] border border-white/[.08] bg-[#121214]/80 p-4 sm:p-5" style={{ boxShadow: `inset 3px 0 0 ${PILLARS[p].color}` }}>
            <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-[17px] font-semibold">{PILLARS[p].label} <span className="text-[13px] font-normal text-[#71717a]">· {PILLARS[p].sub}</span></p>
              <div className="flex flex-wrap gap-1.5">{OPTIONS[p].filter((k) => k === "manual" || !has(k)).map((k) => <button key={k} disabled={full} onClick={() => add(k)} className="rounded-full border border-white/[.1] px-3 py-1 text-[12px] text-[#d4d4d8] hover:bg-white/[.06] disabled:opacity-30">+ {k === "manual" ? "Compromisso" : METRICS[k].label}</button>)}</div></div>
            <AnimatePresence initial={false}>{gs.map((g) => <motion.div key={g.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[16px] bg-white/[.04] p-3">
                {g.kind === "manual" ? <input className="field min-w-0 flex-1 px-3 text-[14px]" maxLength={40} placeholder="Ex.: Sem doce" value={g.label} onChange={(e) => set(g.id, { label: e.target.value })} />
                  : <span className="min-w-0 flex-1 text-[14px] font-medium">{METRICS[g.kind].label}<span className="block text-[12px] font-normal text-[#a1a1aa]">{g.kind === "peso" ? `hoje: ${kg ? br(kg, 1) + " kg" : "sem registro"}` : METRICS[g.kind].better === "down" ? "teto " + PER_TXT[g.per] : PER_TXT[g.per]}</span></span>}
                <Stepper value={g.target} step={METRICS[g.kind].step} unit={METRICS[g.kind].unit} onChange={(n) => set(g.id, { target: n })} />
                <button onClick={() => del(g.id)} aria-label="Remover" className="grid h-9 w-9 place-items-center rounded-full text-[#71717a] hover:bg-white/[.06] hover:text-[#fafafa]">×</button>
              </div></motion.div>)}</AnimatePresence>
            {!gs.length && <p className="mt-3 text-[13px] text-[#52525b]">Sem alvo neste pilar.</p>}
          </div>;
        })}
      </div>
    </section>
  );
}

function Stepper({ value, step, unit, onChange }: { value: number; step: number; unit: string; onChange: (n: number) => void }) {
  const fix = (n: number) => Math.max(step, Math.round(n / step) * step);
  return <div className="flex items-center gap-1 rounded-full border border-white/[.1] bg-[#09090b] p-1">
    <button onClick={() => onChange(fix(value - step))} className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-white/[.08]" aria-label="Menos">−</button>
    <input inputMode="decimal" className="w-16 bg-transparent text-center text-[15px] font-semibold outline-none num" value={String(value).replace(".", ",")} onChange={(e) => { const n = Number(e.target.value.replace(",", ".")); if (Number.isFinite(n) && n > 0) onChange(n); }} />
    <span className="pr-1 text-[12px] text-[#a1a1aa]">{unit}</span>
    <button onClick={() => onChange(fix(value + step))} className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-white/[.08]" aria-label="Mais">+</button>
  </div>;
}

/** Segurar para firmar: 1,4 s pressionado preenche o anel e confirma. */
function Hold({ onDone, busy, won }: { onDone: () => void; busy: boolean; won: boolean }) {
  const [p, setP] = useState(0), raf = useRef<number | null>(null), t0 = useRef(0), fired = useRef(false);
  const MS = 1400, R = 46, L = 2 * Math.PI * R;
  const stop = () => { if (raf.current) cancelAnimationFrame(raf.current); raf.current = null; if (!fired.current) setP(0); };
  const tick = (now: number) => { const v = Math.min(1, (now - t0.current) / MS); setP(v); if (v >= 1) { fired.current = true; navigator.vibrate?.(40); onDone(); return; } raf.current = requestAnimationFrame(tick); };
  const begin = () => { if (busy || won || fired.current) return; t0.current = performance.now(); raf.current = requestAnimationFrame(tick); };
  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);
  return (
    <div className="grid place-items-center gap-3">
      <button type="button" onPointerDown={(e) => { e.preventDefault(); begin(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !raf.current) begin(); }} onKeyUp={stop}
        className="cp-hold relative grid h-[120px] w-[120px] select-none place-items-center rounded-full" aria-label="Segure para começar a Campanha" style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}>
        <svg width="120" height="120" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={R} fill="none" stroke="#27272a" strokeWidth="6" />
          <circle cx="60" cy="60" r={R} fill="none" stroke="#fafafa" strokeWidth="6" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - p)} />
        </svg>
        <span className="relative grid h-[84px] w-[84px] place-items-center rounded-full bg-[#fafafa] text-[13px] font-semibold text-[#09090b]" style={{ transform: `scale(${1 - p * 0.08})` }}>{busy || fired.current ? "…" : "Segure"}</span>
      </button>
      <p className="text-[13px] text-[#a1a1aa]">{won ? "Campanha iniciada." : "Segure para firmar o compromisso"}</p>
    </div>
  );
}

function Burst() {
  return (
    <motion.div className="pointer-events-none fixed inset-0 z-[80] grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="absolute inset-0 bg-[#09090b]" initial={{ opacity: 0 }} animate={{ opacity: 0.92 }} transition={{ duration: 0.5 }} />
      {PILLAR_ORDER.map((p, i) => <motion.span key={p} className="absolute rounded-full border-[3px]" style={{ borderColor: PILLARS[p].color }}
        initial={{ width: 20, height: 20, opacity: 0.9 }} animate={{ width: 900, height: 900, opacity: 0 }} transition={{ duration: 1.6, delay: i * 0.12, ease: EASE }} />)}
      <motion.p className="relative text-center text-[clamp(32px,7vw,60px)] font-semibold tracking-[-.04em]" initial={{ opacity: 0, scale: 0.9, filter: "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ delay: 0.25, duration: 0.8, ease: EASE }}>Semana 1 começa agora.</motion.p>
    </motion.div>
  );
}
