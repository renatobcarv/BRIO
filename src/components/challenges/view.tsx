"use client";
import { useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { abandonChallenge, startChallenge } from "@/app/(app)/desafios/actions";
import { Sheet } from "@/components/kit";
import { CATALOG, CATS, MAX_ACTIVE, TIERS, def, medals, scaled, shieldsFor, status, tierOf, unlocked, type Category, type ChallengeDef, type ChallengesPrefs, type TierDays } from "@/lib/challenges";
import { ChallengeToday, Medal } from "./parts";

const A = "#ffb21e";
const spring = { type: "spring", stiffness: 300, damping: 30 } as const;
type Tab = "ativos" | "catalogo" | "medalhas";
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("pt-BR") : n.toFixed(2).replace(/0+$/, "").replace(".", ","));

function Ring({ pct, color, children, size = 76 }: { pct: number; color: string; children: React.ReactNode; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0 grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="5" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ type: "spring", stiffness: 50, damping: 18 }} style={{ filter: `drop-shadow(0 0 6px ${color}88)` }} />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

export function ChallengesView({ data, today }: { data: ChallengesPrefs; today: string }) {
  const [tab, setTab] = useState<Tab>((data.active ?? []).length ? "ativos" : "catalogo");
  const [pick, setPick] = useState<ChallengeDef | null>(null);
  const [cat, setCat] = useState<Category | "todos">("todos");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const active = data.active ?? [], level = unlocked(data), earned = medals(data);
  const best = useMemo(() => new Map(earned.map((m) => [m.id, m.days])), [earned]);
  const list = CATALOG.filter((c) => cat === "todos" || c.cat === cat);
  const nextTier = TIERS.find((t) => t.days > level);

  return (
    <div className="pb-6">
      {/* Cabeçalho: nível liberado e escada */}
      <header className="rise relative overflow-hidden rounded-[10px] border p-5" style={{ borderColor: `${tierOf(level).color}55`, background: `radial-gradient(120% 90% at 0% 0%, ${tierOf(level).color}26, #0b0b0d 60%)` }}>
        <p className="text-[10px] font-bold tracking-[.35em]" style={{ color: tierOf(level).color }}>DESAFIOS</p>
        <h1 className="font-display text-4xl mt-1 uppercase leading-none">Prove para você.</h1>
        <p className="text-[13px] text-white/60 mt-2">Escolha até {MAX_ACTIVE}. Comece no de 7 dias; cada conclusão libera o próximo nível e rende uma medalha.</p>
        <div className="flex items-end justify-between gap-1 mt-5">
          {TIERS.map((t) => { const on = t.days <= level; return (
            <div key={t.days} className="flex-1 text-center">
              <div className="mx-auto w-fit"><Medal days={t.days} size={36} locked={!on} glow={t.days === level} /></div>
              <p className="text-[10px] mt-1" style={{ color: on ? t.color : "#636366" }}>{t.name}</p>
            </div>); })}
        </div>
        {nextTier && <p className="text-[12px] text-white/50 mt-3 text-center">Conclua um desafio de {level} dias para liberar o de {nextTier.days}.</p>}
      </header>

      {/* Abas */}
      <div className="sticky top-[env(safe-area-inset-top)] z-10 mt-4 grid grid-cols-3 gap-1 rounded-[12px] bg-[#111113]/90 p-1 backdrop-blur-xl">
        {([["ativos", `Ativos · ${active.length}`], ["catalogo", "Catálogo"], ["medalhas", `Medalhas · ${earned.length}`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className="relative min-h-11 rounded-[9px] text-[13px] font-semibold">
            {tab === k && <motion.span layoutId="ch-tab" className="absolute inset-0 rounded-[9px] bg-white" transition={spring} />}
            <span className={`relative ${tab === k ? "text-black" : "text-white/60"}`}>{l}</span>
          </button>
        ))}
      </div>
      {err && <p role="alert" className="mt-3 text-[13px] text-[#ff8a80]">{err}</p>}

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {tab === "ativos" && (active.length === 0 ? (
            <button className="mt-4 w-full rounded-[10px] border border-dashed border-white/20 p-6 text-left" onClick={() => setTab("catalogo")}>
              <p className="font-display text-2xl">Nenhum desafio ativo.</p>
              <p className="text-[13px] text-white/55 mt-1">Abra o catálogo e escolha o primeiro. Sete dias já mudam a forma como você se vê.</p>
            </button>
          ) : (
            <div className="grid gap-4 mt-4">
              {active.map((a) => { const c = def(a.id)!, st = status(a, today), color = CATS[c.cat].color; return (
                <section key={a.id} className="rounded-[10px] border p-4" style={{ borderColor: `${color}44`, background: `linear-gradient(180deg, ${color}12, #0b0b0d 45%)` }}>
                  <div className="flex items-center gap-4">
                    <Ring pct={st.pct} color={color}><p className="num text-xl leading-none">{st.done}</p><p className="text-[9px] text-white/50">de {a.days}</p></Ring>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold tracking-[.25em]" style={{ color }}>{CATS[c.cat].label.toUpperCase()} · {tierOf(a.days).name.toUpperCase()}</p>
                      <p className="font-display text-2xl leading-tight">{c.name}</p>
                      <p className="text-[12px] text-white/55">Dia {st.day} de {a.days}{st.shields ? ` · ${st.shieldsLeft}/${st.shields} escudos` : ""}</p>
                    </div>
                    <Medal days={a.days} size={34} />
                  </div>
                  {/* trilha dos dias */}
                  <div className="flex flex-wrap gap-[3px] mt-3" aria-hidden>
                    {Array.from({ length: a.days }, (_, i) => { const d = new Date(Date.parse(a.start + "T12:00:00Z") + i * 864e5).toISOString().slice(0, 10); const ok = d <= today && c.items.every((it) => (a.log[d]?.[it.key] ?? 0) >= scaled(it, a.days).target);
                      return <i key={i} className="h-2 rounded-[2px]" style={{ width: a.days > 30 ? 6 : 10, background: ok ? color : d < today ? "rgba(255,69,58,.45)" : d === today ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.08)" }} />; })}
                  </div>
                  <div className="mt-4"><ChallengeToday a={a} today={today} /></div>
                  <button className="text-[12px] text-white/40 mt-3 min-h-9" disabled={pending} onClick={() => { if (confirm(`Desistir de ${c.name}? Ele vai para o histórico como não concluído.`)) start(async () => { const e = await abandonChallenge(a.id); setErr(e ?? ""); }); }}>Desistir</button>
                </section>); })}
            </div>
          ))}

          {tab === "catalogo" && (
            <>
              <div className="flex gap-2 overflow-x-auto py-3 -mx-4 px-4">
                {(["todos", ...Object.keys(CATS)] as (Category | "todos")[]).map((k) => (
                  <button key={k} onClick={() => setCat(k)} aria-pressed={cat === k} className="shrink-0 min-h-9 rounded-full border px-3.5 text-[12.5px]"
                    style={cat === k ? { background: k === "todos" ? "#fff" : CATS[k as Category].color, color: "#000", borderColor: "transparent" } : { borderColor: "rgba(255,255,255,.14)", color: "rgba(255,255,255,.7)" }}>
                    {k === "todos" ? "Todos · 80" : CATS[k as Category].label}
                  </button>))}
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {list.map((c, i) => { const color = CATS[c.cat].color, b = best.get(c.id), on = active.some((a) => a.id === c.id); return (
                  <motion.li key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }}>
                    <button onClick={() => setPick(c)} className="w-full text-left rounded-[10px] border border-white/[.07] bg-white/[.025] p-3.5 flex items-center gap-3 hover:bg-white/[.05] transition-colors">
                      <span className="num w-8 shrink-0 text-[12px] text-white/35">{String(c.n).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-[15px]" style={{ color: on ? color : undefined }}>{c.name}{c.intense ? " ⚡" : ""}</span>
                        <span className="block text-[12px] text-white/50 line-clamp-1">{c.desc}</span>
                      </span>
                      {b ? <Medal days={b} size={26} glow={false} /> : on ? <span className="text-[10px] font-bold" style={{ color }}>ATIVO</span> : null}
                    </button>
                  </motion.li>); })}
              </ul>
              <p className="text-[12px] text-white/40 mt-4">⚡ Protocolos intensos: progrida aos poucos e respeite dias de recuperação. Os desafios são opções para combinar, não obrigações simultâneas.</p>
            </>
          )}

          {tab === "medalhas" && (
            earned.length === 0 ? <p className="mt-6 text-center font-display italic text-white/50 text-lg">Sua primeira medalha está a 7 dias de distância.</p> : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-4">
                {earned.map((m, i) => (
                  <motion.div key={m.id} className="rounded-[10px] border border-white/[.07] bg-white/[.03] p-3 text-center" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: i * 0.04 }}>
                    <div className="mx-auto w-fit"><Medal days={m.days} size={44} /></div>
                    <p className="text-[12px] font-semibold mt-1 leading-tight">{def(m.id)?.name}</p>
                    <p className="text-[10px]" style={{ color: tierOf(m.days).color }}>{tierOf(m.days).name}</p>
                  </motion.div>))}
              </div>)
          )}
        </motion.div>
      </AnimatePresence>

      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick ? pick.name : ""}>
        {pick && <Detail c={pick} level={level} activeCount={active.length} isActive={active.some((a) => a.id === pick.id)} best={best.get(pick.id)}
          onStart={(days) => start(async () => { const e = await startChallenge(pick.id, days); if (e) setErr(e); else { setErr(""); setPick(null); setTab("ativos"); } })} pending={pending} />}
      </Sheet>
    </div>
  );
}

function Detail({ c, level, activeCount, isActive, best, onStart, pending }: { c: ChallengeDef; level: TierDays; activeCount: number; isActive: boolean; best?: number; onStart: (d: TierDays) => void; pending: boolean }) {
  const color = CATS[c.cat].color;
  const [days, setDays] = useState<TierDays>(level);
  const t = tierOf(days), full = activeCount >= MAX_ACTIVE;
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[.3em]" style={{ color }}>{CATS[c.cat].label.toUpperCase()}{c.intense ? " · INTENSO" : ""}</p>
      <p className="text-[14px] text-white/70 mt-2">{c.desc}</p>
      <p className="label mt-5">Nível</p>
      <div className="grid grid-cols-5 gap-1.5 mt-2">
        {TIERS.map((x) => { const lock = x.days > level; return (
          <button key={x.days} disabled={lock} onClick={() => setDays(x.days)} aria-pressed={days === x.days} className="relative rounded-[10px] border border-white/10 py-2 disabled:opacity-40">
            {days === x.days && <motion.span layoutId="tier-pick" className="absolute inset-0 rounded-[10px]" style={{ border: `1.5px solid ${x.color}`, background: `${x.color}1f` }} transition={spring} />}
            <span className="relative num block text-[15px]">{lock ? "🔒" : x.days}</span><span className="relative block text-[9px] text-white/50">{x.name}</span>
          </button>); })}
      </div>
      <p className="label mt-5">Meta diária no nível {t.name}</p>
      <ul className="mt-2 grid gap-1.5">
        {c.items.map((raw) => { const it = scaled(raw, days); return (
          <li key={it.key} className="flex justify-between rounded-[8px] bg-white/[.04] px-3 py-2.5 text-[14px]"><span>{it.label}</span><span className="num" style={{ color }}>{it.check ? "✓ feito" : `${fmt(it.target)} ${it.unit}`}</span></li>); })}
      </ul>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="rounded-[8px] bg-white/[.04] py-2"><p className="num text-lg">{days}</p><p className="text-[10px] text-white/50">dias</p></div>
        <div className="rounded-[8px] bg-white/[.04] py-2"><p className="num text-lg" style={{ color: A }}>+{t.xp}</p><p className="text-[10px] text-white/50">XP ao concluir</p></div>
        <div className="rounded-[8px] bg-white/[.04] py-2"><p className="num text-lg">{shieldsFor(days)}</p><p className="text-[10px] text-white/50">escudos</p></div>
      </div>
      <p className="text-[12px] text-white/45 mt-3">Cada dia cumprido vale XP e uma recompensa-surpresa. Escudos perdoam dias falhados; acabou o escudo, o desafio termina.{best ? ` Sua melhor medalha aqui: ${tierOf(best).name}.` : ""}</p>
      <button className="btn btn-accent w-full mt-5" disabled={pending || isActive || full} onClick={() => onStart(days)}>
        {isActive ? "Já está ativo" : full ? `Limite de ${MAX_ACTIVE} ativos` : `Começar · ${days} dias`}
      </button>
    </div>
  );
}
