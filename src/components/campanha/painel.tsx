"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { METRICS, PILLARS, PILLAR_ORDER, type CampaignView, type GoalView } from "@/lib/campaign";
import { endCampaign, saveReview, toggleCampaignManual } from "@/app/(app)/sistema/campanha/actions";
import { CampaignRings, CountUp, WeekTrack } from "./rings";

const EASE = [0.16, 1, 0.3, 1] as const;
const br = (n: number, d = 0) => n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const val = (g: GoalView, n: number) => (g.unit === "R$" ? `R$ ${br(n)}` : g.unit === "kg" ? `${br(n, 1)} kg` : `${br(n)} ${g.unit}`);

export function CampanhaPainel({ v, weights, today }: { v: CampaignView; weights: { date: string; kg: number }[]; today: string }) {
  const reduce = useReducedMotion();
  const r = useRouter(), [pending, start] = useTransition(), [msg, setMsg] = useState<string | null>(null);
  const act = (fn: () => Promise<string | null>) => start(async () => { const e = await fn(); setMsg(e); if (!e) r.refresh(); });
  const rise = (i: number) => ({ initial: { opacity: 0, y: reduce ? 0 : 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: reduce ? 0 : i * 0.08, ease: EASE } });
  const peso = v.goals.find((g) => g.goal.kind === "peso");
  const caverna = v.c.mode === "caverna";

  return (
    <div className="cp space-y-5 pb-16">
      {/* Cabeçalho */}
      <motion.section {...rise(0)} className="cp-hero relative overflow-hidden rounded-[28px] border border-white/[.08] p-6 sm:p-8">
        <div className="cp-aurora" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 max-w-xl">
            <p className="text-[12px] font-medium uppercase tracking-[.22em] text-[#a1a1aa]">Campanha{caverna ? " · Modo Caverna" : ""} · Semana {v.week} de {v.weeks}</p>
            <h1 className="mt-3 text-[clamp(30px,6vw,52px)] font-semibold leading-[1.02] tracking-[-.04em]">{v.c.name}</h1>
            {v.c.identity && <p className="mt-3 text-[16px] leading-relaxed text-[#d4d4d8]">{v.c.identity}</p>}
            <div className="mt-6 flex flex-wrap gap-2.5">
              <span className="cp-chip"><b><CountUp to={v.daysLeft} /></b> dias restantes</span>
              <span className="cp-chip"><b><CountUp to={Math.round(v.progress * 100)} suffix="%" /></b> do tempo</span>
              <span className="cp-chip">semana termina em <b>{v.daysLeftWeek} {v.daysLeftWeek === 1 ? "dia" : "dias"}</b></span>
            </div>
          </div>
          <div className="mx-auto sm:mx-0"><CampaignRings pillars={v.pillars} score={v.score} size={240} /></div>
        </div>
        <div className="relative mt-8">
          <div className="mb-2 flex justify-between text-[12px] text-[#71717a]"><span>Semanas</span><span>meta de cada semana: 85%</span></div>
          <WeekTrack history={v.history} week={v.week} />
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PILLAR_ORDER.filter((p) => v.pillars[p] != null).map((p) => (
            <div key={p} className="flex items-center gap-2.5 rounded-full bg-white/[.04] px-3 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PILLARS[p].color, boxShadow: `0 0 12px ${PILLARS[p].color}` }} />
              <span className="min-w-0 flex-1 truncate text-[13px]">{PILLARS[p].label}</span>
              <span className="text-[13px] font-semibold num">{Math.round((v.pillars[p] ?? 0) * 100)}%</span>
            </div>))}
        </div>
      </motion.section>

      {/* Revisão semanal */}
      {v.needReview && <Review week={v.dayOfWeek >= 7 ? v.week : v.week - 1} onSave={(x) => act(() => saveReview(x))} pending={pending} />}

      {/* Alvos por pilar */}
      <section>
        <h2 className="mb-3 px-1 text-[20px] font-semibold tracking-[-.02em]">Esta semana</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {v.goals.map((g, i) => <GoalCard key={g.goal.id} g={g} i={i} today={today} onManual={() => act(() => toggleCampaignManual(g.goal.id))} done={!!v.c.manual?.[today]?.includes(g.goal.id)} pending={pending} />)}
        </div>
      </section>

      {/* Curva do peso */}
      {peso?.total && weights.length > 0 && <motion.section {...rise(3)} className="glass p-5 sm:p-6"><WeightChart g={peso} weights={weights} v={v} /></motion.section>}

      {/* Rodapé */}
      <section className="flex flex-wrap items-center justify-between gap-3 px-1 text-[13px] text-[#71717a]">
        <span>Começou em {v.c.startDate.split("-").reverse().join("/")} · tudo medido pelos seus registros</span>
        <span className="flex gap-4">
          <Link href="/sistema/campanha?nova=1" className="underline underline-offset-4">Refazer campanha</Link>
          <button className="underline underline-offset-4" disabled={pending} onClick={() => { if (confirm("Encerrar esta Campanha? Ela vai para o histórico.")) act(endCampaign); }}>Encerrar</button>
        </span>
      </section>
      {msg && <p className="text-sm text-[#ff6961]">{msg}</p>}
    </div>
  );
}

function GoalCard({ g, i, today, done, pending, onManual }: { g: GoalView; i: number; today: string; done: boolean; pending: boolean; onManual: () => void }) {
  const reduce = useReducedMotion(), col = PILLARS[g.pillar].color, m = METRICS[g.goal.kind];
  const isTotal = !!g.total, down = m.better === "down" && !isTotal;
  const over = down && g.done > g.quota;
  const big = isTotal ? (g.total!.current == null ? "—" : val(g, g.total!.current)) : `${br(g.done)}`;
  const of = isTotal ? `meta ${val(g, g.total!.target)}` : `${down ? "de limite " : "de "}${val(g, g.quota)}`;
  void today;
  return (
    <motion.article initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: reduce ? 0 : 0.2 + i * 0.06, ease: EASE }}
      className="cp-goal glass relative overflow-hidden p-5" style={{ ["--pc" as string]: col }}>
      <span className="cp-goal-glow" aria-hidden />
      <div className="relative flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[12px] text-[#a1a1aa]"><i className="h-2 w-2 rounded-full" style={{ background: col }} />{PILLARS[g.pillar].label}</span>
        <Link href={g.href} className="text-[12px] text-[#71717a] hover:text-[#fafafa]">abrir ›</Link>
      </div>
      <p className="relative mt-2 text-[15px] font-medium">{g.label}</p>
      <p className="relative mt-1 flex items-baseline gap-2"><span className="text-[32px] font-semibold leading-none tracking-[-.03em] num" style={{ color: over ? "#ff453a" : undefined }}>{big}</span><span className="text-[13px] text-[#a1a1aa]">{of}</span></p>
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-[#27272a]">
        <motion.i className="block h-full rounded-full" style={{ background: over ? "#ff453a" : col }} initial={{ width: 0 }}
          animate={{ width: `${(down ? Math.min(1, g.done / Math.max(1, g.quota)) : g.pct) * 100}%` }} transition={{ duration: reduce ? 0 : 1.2, delay: reduce ? 0 : 0.35 + i * 0.06, ease: EASE }} />
      </div>
      <p className="relative mt-2.5 text-[13px] text-[#a1a1aa]">{g.note}</p>
      {g.today > 0 && !isTotal && !down && <p className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-1.5 text-[12px]"><span className="h-1.5 w-1.5 rounded-full bg-[#fafafa] cp-pulse" />{m.days ? (g.goal.kind === "treinos" ? "Hoje: 1 treino" : "Conta hoje") : `Hoje: ${val(g, g.today)}`}</p>}
      {g.goal.kind === "manual" && <button disabled={pending} onClick={onManual} className={`relative mt-4 h-11 w-full rounded-full text-[14px] font-medium transition ${done ? "bg-[#30d158] text-[#09090b]" : "bg-[#fafafa] text-[#09090b] hover:bg-[#e4e4e7]"}`}>{done ? "Cumprido hoje ✓" : "Cumpri hoje"}</button>}
    </motion.article>
  );
}

function WeightChart({ g, weights, v }: { g: GoalView; weights: { date: string; kg: number }[]; v: CampaignView }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(640);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = W < 480 ? 200 : 240, L = 36, R = 12, T = 18, B = 28, days = v.weeks * 7;
  const s = g.total!.start, t = g.total!.target, kgs = [s, t, ...weights.map((w) => w.kg)];
  const lo = Math.floor(Math.min(...kgs) - 1), hi = Math.ceil(Math.max(...kgs) + 1);
  const x = (d: string) => L + (Math.max(0, Math.min(days, (Date.parse(d + "T12:00:00Z") - Date.parse(v.c.startDate + "T12:00:00Z")) / 864e5)) / days) * (W - L - R);
  const y = (kg: number) => T + ((hi - kg) / (hi - lo)) * (H - T - B);
  const pts = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.kg).toFixed(1)}`).join("");
  const area = pts.length > 1 ? `${line}L${x(pts.at(-1)!.date).toFixed(1)} ${H - B}L${x(pts[0].date).toFixed(1)} ${H - B}Z` : "";
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const col = PILLARS.corpo.color, cur = g.total!.current;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><p className="text-[13px] text-[#a1a1aa]">Peso · rumo a {br(t, 1)} kg</p>
          <p className="mt-1 text-[28px] font-semibold tracking-[-.03em] num">{cur == null ? "—" : `${br(cur, 1)} kg`}<span className="ml-2 text-[14px] font-normal text-[#a1a1aa]">{cur == null ? "registre o peso" : `${br(Math.abs(cur - s), 1)} kg ${cur <= s ? "perdidos" : "ganhos"} · faltam ${br(Math.abs(cur - t), 1)}`}</span></p></div>
        <span className="flex items-center gap-3 text-[12px] text-[#a1a1aa]"><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded" style={{ background: col }} />você</span><span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-[#71717a]" />ritmo ideal</span></span>
      </div>
      <div ref={box} className="mt-4 w-full"><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label="Peso ao longo da campanha">
        <defs><linearGradient id="cp-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".28" /><stop offset="1" stopColor={col} stopOpacity="0" /></linearGradient></defs>
        {ticks.map((k) => <g key={k}><line x1={L} x2={W - R} y1={y(k)} y2={y(k)} stroke="#27272a" /><text x={L - 8} y={y(k) + 4} textAnchor="end" fontSize="11" fill="#71717a">{br(k)}</text></g>)}
        <line x1={x(v.c.startDate)} y1={y(s)} x2={W - R} y2={y(t)} stroke="#71717a" strokeDasharray="5 6" strokeWidth="1.5" />
        <line x1={x(v.weekFrom)} x2={x(v.weekFrom)} y1={T} y2={H - B} stroke="#fafafa" strokeOpacity=".15" />
        <text x={x(v.weekFrom) + 6} y={T + 10} fontSize="11" fill="#a1a1aa">semana {v.week}</text>
        {area && <motion.path d={area} fill="url(#cp-area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: reduce ? 0 : 0.9 }} />}
        {pts.length > 1 && <motion.path d={line} fill="none" stroke={col} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 1.6, ease: EASE }} />}
        {pts.map((p, i) => <motion.circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r={i === pts.length - 1 ? 5 : 3} fill={i === pts.length - 1 ? col : "#09090b"} stroke={col} strokeWidth="2"
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: reduce ? 0 : 0.4 + i * 0.05 }} />)}
        <text x={L} y={H - 8} fontSize="11" fill="#71717a">início</text><text x={W - R} y={H - 8} textAnchor="end" fontSize="11" fill="#71717a">semana {v.weeks}</text>
      </svg></div>
    </div>
  );
}

function Review({ week, onSave, pending }: { week: number; onSave: (x: { week: number; worked: string; stuck: string; change: string }) => void; pending: boolean }) {
  const [f, setF] = useState({ worked: "", stuck: "", change: "" });
  const qs: [keyof typeof f, string][] = [["worked", "O que funcionou?"], ["stuck", "O que travou?"], ["change", "O que muda na próxima semana?"]];
  return (
    <motion.section initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="glass relative overflow-hidden p-5 sm:p-6">
      <p className="text-[12px] uppercase tracking-[.2em] text-[#a1a1aa]">Revisão da semana {week}</p>
      <h3 className="mt-2 text-[22px] font-semibold tracking-[-.02em]">Dois minutos para ajustar a rota.</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">{qs.map(([k, q]) => <label key={k} className="grid gap-1.5 text-[13px] text-[#a1a1aa]">{q}
        <textarea rows={3} className="field resize-none p-3 text-[14px] text-[#fafafa]" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}</div>
      <button disabled={pending || !Object.values(f).some((x) => x.trim())} onClick={() => onSave({ week, ...f })} className="btn btn-accent mt-4">Fechar a semana</button>
    </motion.section>
  );
}
