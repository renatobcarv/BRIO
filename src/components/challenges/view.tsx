"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { abandonChallenge, startChallenge } from "@/app/(app)/desafios/actions";
import { CATALOG, CATS, MAX_ACTIVE, TIERS, def, medals, scaled, shieldsFor, status, tierOf, unlocked, type Category, type ChallengeDef, type ChallengesPrefs, type Finished, type TierDays } from "@/lib/challenges";
import { ChallengeToday } from "./parts";
import { ART, Ceremony, Film, MedalArt, PosterArt, useArt } from "./cinema";

const EASE = [0.22, 1, 0.36, 1] as const;
const spring = { type: "spring", stiffness: 260, damping: 32 } as const;
type Tab = "ativos" | "catalogo" | "medalhas";
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("pt-BR") : n.toFixed(2).replace(/0+$/, "").replace(".", ","));
const nº = (n: number) => `Nº ${String(n).padStart(2, "0")}`;

export function ChallengesView({ data, today, earned = [] }: { data: ChallengesPrefs; today: string; earned?: Finished[] }) {
  const [tab, setTab] = useState<Tab>((data.active ?? []).length ? "ativos" : "catalogo");
  const [open, setOpen] = useState<ChallengeDef | null>(null);
  const [err, setErr] = useState("");
  const [ceremony, setCeremony] = useState(earned);
  const [pending, start] = useTransition();
  const active = data.active ?? [], level = unlocked(data), won = medals(data);
  const best = useMemo(() => new Map(won.map((m) => [m.id, m.days])), [won]);
  const hero = useArt(ART.hero);

  return (
    <div className="pb-8 min-w-0 overflow-x-clip">
      {/* Abertura */}
      <header className="relative -mx-4 -mt-8 md:mx-0 md:mt-0 md:rounded-[14px] overflow-hidden" style={{ minHeight: 300 }}>
        <div className="absolute inset-0 bg-[radial-gradient(80%_70%_at_75%_10%,#3a2200,transparent_60%),linear-gradient(180deg,#111,#050505)]" />
        {hero && <motion.img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 0.85, scale: 1 }} transition={{ duration: 1.4, ease: EASE }} />}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-[#050505]" />
        <Film />
        <div className="relative flex min-h-[300px] flex-col justify-end px-5 pb-6 pt-16">
          <motion.p className="text-[10px] font-bold tracking-[.5em] text-white/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>DESAFIOS</motion.p>
          <motion.h1 className="poster-title text-[52px] mt-2" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.9, ease: EASE }}>Prove<br />para você.</motion.h1>
          <div className="mt-5 flex items-center gap-3">
            {TIERS.map((t) => <span key={t.days} className="flex items-center gap-1.5 text-[10px] tracking-[.15em]" style={{ color: t.days <= level ? t.color : "#48484a" }}><i className="h-1.5 w-1.5 rounded-full" style={{ background: t.days <= level ? t.color : "#2c2c2e" }} />{t.days}</span>)}
          </div>
          <p className="mt-2 text-[12px] text-white/50">Nível liberado: <b style={{ color: tierOf(level).color }}>{tierOf(level).name}</b> · até {MAX_ACTIVE} desafios ao mesmo tempo</p>
        </div>
      </header>

      {/* Abas discretas */}
      <nav className="mt-2 flex gap-6 border-b border-white/[.06]" aria-label="Seções de desafios">
        {([["ativos", "Em andamento", active.length], ["catalogo", "Catálogo", 80], ["medalhas", "Medalhas", won.length]] as [Tab, string, number][]).map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`relative min-h-12 text-[14px] ${tab === k ? "text-white" : "text-white/45"}`}>
            {l} <span className="num text-[11px] text-white/35">{n}</span>
            {tab === k && <motion.span layoutId="ch-line" className="absolute inset-x-0 -bottom-px h-[2px] bg-white" transition={spring} />}
          </button>))}
      </nav>
      {err && <p role="alert" className="mt-3 text-[13px] text-[#ff8a80]">{err}</p>}

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
          {tab === "ativos" && (active.length === 0 ? (
            <button className="mt-8 w-full text-left" onClick={() => setTab("catalogo")}>
              <p className="poster-title text-4xl text-white/90">Nenhuma cena<br />em andamento.</p>
              <p className="text-[14px] text-white/50 mt-3">Escolha o primeiro desafio no catálogo →</p>
            </button>
          ) : (
            <div className="grid gap-10 mt-6">
              {active.map((a) => <Scene key={a.id} a={a} today={today} pending={pending}
                onAbandon={() => { const c = def(a.id)!; if (confirm(`Desistir de ${c.name}? Ele vai para o histórico como não concluído.`)) start(async () => { const e = await abandonChallenge(a.id); setErr(e ?? ""); }); }} />)}
            </div>
          ))}

          {tab === "catalogo" && (
            <div className="mt-6 grid min-w-0 gap-9 [&>*]:min-w-0">
              {(Object.keys(CATS) as Category[]).map((cat) => (
                <section key={cat} aria-label={CATS[cat].label} className="min-w-0">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-[11px] font-bold tracking-[.35em]" style={{ color: CATS[cat].color }}>{CATS[cat].label.toUpperCase()}</h2>
                    <span className="num text-[11px] text-white/35">{CATALOG.filter((c) => c.cat === cat).length}</span>
                  </div>
                  <ul className="mt-3 -mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none]">
                    {CATALOG.filter((c) => c.cat === cat).map((c) => (
                      <li key={c.id} className="snap-start shrink-0">
                        <motion.button layoutId={`poster-${c.id}`} onClick={() => setOpen(c)} className="relative block w-[150px] aspect-[2/3] overflow-hidden rounded-[10px] text-left" whileTap={{ scale: 0.97 }} transition={spring}>
                          <PosterArt id={c.id} cat={c.cat} />
                          <Film strength={0.6} />
                          <span className="absolute left-3 top-3 text-[9px] font-bold tracking-[.25em] text-white/60">{nº(c.n)}{c.intense ? " · ⚡" : ""}</span>
                          {best.get(c.id) && <span className="absolute right-2 top-2"><MedalArt days={best.get(c.id)!} size={22} /></span>}
                          {active.some((x) => x.id === c.id) && <span className="absolute right-2 top-2 rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-black">ATIVO</span>}
                          <span className="poster-title absolute inset-x-3 bottom-3 text-[22px]">{c.name}</span>
                        </motion.button>
                      </li>))}
                  </ul>
                </section>))}
              <p className="text-[12px] text-white/40">⚡ Protocolos intensos: progrida aos poucos e respeite dias de recuperação. Os desafios são opções para combinar, não obrigações simultâneas.</p>
            </div>
          )}

          {tab === "medalhas" && (
            <div className="mt-6">
              <div className="flex justify-between">{TIERS.map((t) => (
                <div key={t.days} className="text-center"><MedalArt days={t.days} size={48} locked={t.days > level} /><p className="mt-2 text-[10px] tracking-[.15em]" style={{ color: t.days <= level ? t.color : "#48484a" }}>{t.name.toUpperCase()}</p></div>))}
              </div>
              {won.length === 0 ? <p className="mt-10 text-center poster-title text-3xl text-white/40">A primeira medalha<br />está a 7 dias.</p> : (
                <div className="mt-8 grid grid-cols-3 gap-x-3 gap-y-6">
                  {won.map((m, i) => (
                    <motion.div key={m.id} className="text-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, ease: EASE }}>
                      <div className="mx-auto w-fit"><MedalArt days={m.days} size={64} /></div>
                      <p className="mt-2 text-[12px] font-semibold leading-tight">{def(m.id)?.name}</p>
                      <p className="text-[10px] tracking-[.15em]" style={{ color: tierOf(m.days).color }}>{tierOf(m.days).name.toUpperCase()}</p>
                    </motion.div>))}
                </div>)}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {open && <Trailer c={open} level={level} best={best.get(open.id)} isActive={active.some((a) => a.id === open.id)} full={active.length >= MAX_ACTIVE} pending={pending} onClose={() => setOpen(null)}
          onStart={(days) => start(async () => { const e = await startChallenge(open.id, days); if (e) setErr(e); else { setErr(""); setOpen(null); setTab("ativos"); } })} />}
      </AnimatePresence>
      {ceremony.length > 0 && <Ceremony items={ceremony} onClose={() => setCeremony([])} />}
    </div>
  );
}

/** Desafio em andamento: o dia em números grandes, uma linha de progresso e o que falta hoje. */
function Scene({ a, today, onAbandon, pending }: { a: import("@/lib/challenges").Active; today: string; onAbandon: () => void; pending: boolean }) {
  const c = def(a.id)!, st = status(a, today), color = CATS[c.cat].color;
  return (
    <section aria-label={c.name}>
      <div className="relative h-44 overflow-hidden rounded-[12px]">
        <PosterArt id={c.id} cat={c.cat} className="[&_img]:object-[50%_30%]" />
        <Film strength={0.8} />
        <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
          <div>
            <p className="text-[9px] font-bold tracking-[.3em] text-white/60">{nº(c.n)} · {tierOf(a.days).name.toUpperCase()}</p>
            <p className="poster-title text-3xl mt-1">{c.name}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap text-right leading-none"><span className="poster-title text-5xl">{String(st.day).padStart(2, "0")}</span><span className="num text-[13px] text-white/50"> / {a.days}</span></p>
        </div>
      </div>
      <div className="mt-3 h-[3px] rounded-full bg-white/[.08] overflow-hidden"><motion.i className="block h-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${st.pct * 100}%` }} transition={{ duration: 1.2, ease: EASE }} /></div>
      <div className="mt-2 flex justify-between text-[11px] text-white/45">
        <span>{st.done} {st.done === 1 ? "dia cumprido" : "dias cumpridos"}</span>
        <span>{st.shields ? `${st.shieldsLeft} de ${st.shields} escudos` : "sem escudos neste nível"}</span>
      </div>
      <div className="mt-4"><ChallengeToday a={a} today={today} /></div>
      <button className="mt-2 text-[12px] text-white/35 min-h-9" disabled={pending} onClick={onAbandon}>Desistir</button>
    </section>
  );
}

/** Abertura de um desafio: o pôster cresce para a tela inteira e as metas entram como créditos. */
function Trailer({ c, level, best, isActive, full, pending, onClose, onStart }: { c: ChallengeDef; level: TierDays; best?: number; isActive: boolean; full: boolean; pending: boolean; onClose: () => void; onStart: (d: TierDays) => void }) {
  const [days, setDays] = useState<TierDays>(level);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const t = tierOf(days), color = CATS[c.cat].color;
  if (!mounted) return null;
  return createPortal(
    <motion.div role="dialog" aria-modal aria-label={c.name} className="fixed inset-0 z-[80] overflow-y-auto bg-[#050505]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div layoutId={`poster-${c.id}`} className="relative h-[62vh] min-h-[380px] overflow-hidden" transition={spring}>
        <PosterArt id={c.id} cat={c.cat} />
        <Film />
        <button onClick={onClose} aria-label="Fechar" className="absolute right-4 top-[calc(env(safe-area-inset-top)+14px)] grid h-10 w-10 place-items-center rounded-full bg-black/50 backdrop-blur text-white/80">✕</button>
        <div className="absolute inset-x-5 bottom-6">
          <motion.p className="text-[10px] font-bold tracking-[.4em]" style={{ color }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>{nº(c.n)} · {CATS[c.cat].label.toUpperCase()}{c.intense ? " · INTENSO" : ""}</motion.p>
          <motion.h2 className="poster-title text-[56px] mt-2" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }}>{c.name}</motion.h2>
          <motion.p className="mt-3 max-w-md text-[15px] text-white/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>{c.desc}</motion.p>
        </div>
      </motion.div>

      <div className="mx-auto max-w-xl px-5 pb-[calc(env(safe-area-inset-bottom)+28px)]">
        <p className="mt-6 text-[10px] font-bold tracking-[.35em] text-white/45">NÍVEL</p>
        <div className="mt-3 flex gap-2">
          {TIERS.map((x) => { const lock = x.days > level; return (
            <button key={x.days} disabled={lock} onClick={() => setDays(x.days)} aria-pressed={days === x.days} className="relative flex-1 py-3 disabled:opacity-30">
              {days === x.days && <motion.span layoutId="tier-pick" className="absolute inset-0 rounded-[10px] bg-white" transition={spring} />}
              <span className={`relative block num text-[17px] ${days === x.days ? "text-black" : ""}`}>{lock ? "—" : x.days}</span>
              <span className={`relative block text-[9px] tracking-[.1em] ${days === x.days ? "text-black/60" : "text-white/40"}`}>{x.name.toUpperCase()}</span>
            </button>); })}
        </div>

        <p className="mt-8 text-[10px] font-bold tracking-[.35em] text-white/45">META DIÁRIA</p>
        <ul className="mt-2">
          {c.items.map((raw, i) => { const it = scaled(raw, days); return (
            <motion.li key={it.key + days} className="flex items-baseline justify-between border-b border-white/[.06] py-3.5" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i, ease: EASE }}>
              <span className="text-[16px]">{it.label}</span><span className="num text-[16px]" style={{ color }}>{it.check ? "feito" : `${fmt(it.target)} ${it.unit}`}</span>
            </motion.li>); })}
        </ul>

        <div className="mt-6 grid grid-cols-3 text-center">
          {[[`${days}`, "dias"], [`+${t.xp}`, "XP ao concluir"], [`${shieldsFor(days)}`, "escudos"]].map(([v, l]) => (
            <div key={l}><p className="poster-title text-3xl">{v}</p><p className="mt-1 text-[10px] tracking-[.12em] text-white/40">{l.toUpperCase()}</p></div>))}
        </div>
        <p className="mt-6 text-[12px] leading-relaxed text-white/45">Cada dia cumprido vale XP e uma recompensa-surpresa. Escudos perdoam dias falhados; acabaram os escudos, o desafio termina.{best ? ` Sua melhor medalha aqui: ${tierOf(best).name}.` : ""}</p>
        <motion.button whileTap={{ scale: 0.98 }} className="mt-6 w-full min-h-14 rounded-[12px] bg-white text-[15px] font-semibold text-black disabled:opacity-40" disabled={pending || isActive || full} onClick={() => onStart(days)}>
          {isActive ? "Já está em andamento" : full ? `Limite de ${MAX_ACTIVE} desafios ativos` : `Começar · ${days} dias`}
        </motion.button>
      </div>
    </motion.div>,
    document.body,
  );
}
