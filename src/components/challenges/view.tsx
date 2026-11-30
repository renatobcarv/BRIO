"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { abandonChallenge, deleteCustom, startChallenge, startKit, toggleRestDay } from "@/app/(app)/desafios/actions";
import { CATALOG, CATS, KITS, REST_OPTIONS, WEEKDAYS, canToggleRest, goalOf, isRest, restBudget, MAX_ACTIVE, TIERS, daysDone, def, medals, recommend, scaled, shieldsFor, status, tierOf, totals, unlocked, type Active, type Category, type ChallengeDef, type ChallengesPrefs, type Finished, type TierDays } from "@/lib/challenges";
import { ChallengeToday } from "./parts";
import { ART, Ceremony, Film, MedalArt, PosterArt, useArt } from "./cinema";
import { Builder } from "./builder";
import { shareMedal } from "./share";

const EASE = [0.22, 1, 0.36, 1] as const;
const spring = { type: "spring", stiffness: 260, damping: 32 } as const;
type Tab = "ativos" | "catalogo" | "medalhas";
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("pt-BR") : n.toFixed(2).replace(/0+$/, "").replace(".", ","));
const nº = (n: number) => `Nº ${String(n).padStart(2, "0")}`;

export function ChallengesView({ data, today, earned = [] }: { data: ChallengesPrefs; today: string; earned?: Finished[] }) {
  const [tab, setTab] = useState<Tab>((data.active ?? []).length ? "ativos" : "catalogo");
  const [open, setOpen] = useState<ChallengeDef | null>(null);
  const [dur, setDur] = useState<TierDays>(unlocked(data));
  const [cat, setCat] = useState<Category | "todos">("todos");
  const [q, setQ] = useState("");
  const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const custom = data.custom ?? [];
  const [build, setBuild] = useState(false);
  const [kitMsg, setKitMsg] = useState("");
  const shown = [...CATALOG, ...custom].filter((c) => !q.trim() || norm(c.name + " " + c.desc + " " + c.items.map((i) => i.label).join(" ")).includes(norm(q.trim())));
  const [err, setErr] = useState("");
  const [ceremony, setCeremony] = useState(earned);
  const [pending, start] = useTransition();
  const active = data.active ?? [], level = unlocked(data), won = medals(data);
  const best = useMemo(() => new Map(won.map((m) => [m.id, m.days])), [won]);
  const hero = useArt(ART.hero);
  const rec = recommend(data);
  const [remind, setRemind] = useState<string | null>(data.remind ?? "20:00");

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
              {(() => { const st = active.map((x) => status(x, today, custom)), ok = st.filter((x) => x.todayDone).length; return (
                <div className="flex items-center justify-between rounded-[12px] border border-white/[.06] bg-white/[.02] px-4 py-3">
                  <div><p className="text-[10px] font-bold tracking-[.3em] text-white/45">HOJE</p><p className="text-[15px] mt-0.5">{ok === active.length ? "Tudo cumprido. Descanse com honra." : `Falta${active.length - ok > 1 ? "m" : ""} ${active.length - ok} de ${active.length}`}</p></div>
                  <p className="poster-title text-4xl">{ok}<span className="text-white/35 text-xl">/{active.length}</span></p>
                </div>); })()}
              {active.map((a) => <Scene key={a.id} a={a} today={today} pending={pending} data={data}
                onAbandon={() => { const c = def(a.id, custom)!; if (confirm(`Desistir de ${c.name}? Ele vai para o histórico como não concluído.`)) start(async () => { const e = await abandonChallenge(a.id); setErr(e ?? ""); }); }} />)}
            </div>
          ))}

          {tab === "catalogo" && (
            <div className="mt-4 min-w-0">
              {/* Monte o seu */}
              <motion.button whileTap={{ scale: 0.98 }} onClick={() => setBuild(true)} className="relative mb-4 w-full overflow-hidden rounded-[12px] border border-[#bf8cff55] p-4 text-left" style={{ background: "radial-gradient(90% 120% at 100% 0%, #bf8cff2e, #0b0b0d 60%)" }}>
                <p className="text-[10px] font-bold tracking-[.35em] text-[#bf8cff]">OU MONTE SEU DESAFIO</p>
                <p className="poster-title text-3xl mt-1">Sua regra.<br />Qualquer área da vida.</p>
                <p className="text-[12.5px] text-white/55 mt-2">Corpo, mente, espiritual, finanças, relações, hábitos ou trabalho: você define as metas do dia e a duração.</p>
              </motion.button>
              {rec && !q && (
                <button onClick={() => setOpen(rec)} className="mb-4 flex w-full items-center gap-3 rounded-[12px] border border-white/[.06] bg-white/[.02] p-3 text-left">
                  <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-[6px]"><PosterArt id={rec.id} cat={rec.cat} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold tracking-[.3em] text-white/45">PRÓXIMO PASSO PARA VOCÊ</span><span className="block font-semibold text-[15px] mt-0.5">{rec.name}</span><span className="block text-[12px] text-white/50 line-clamp-1">{rec.desc}</span></span>
                  <span className="text-white/40">›</span>
                </button>)}
              {/* Kits prontos */}
              <p className="text-[10px] font-bold tracking-[.35em] text-white/45">KITS PRONTOS · COMECE COM UM TOQUE</p>
              <ul className="mt-2 mb-5 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                {KITS.map((k) => (
                  <li key={k.id} className="w-[230px] shrink-0 rounded-[12px] border border-white/[.07] bg-white/[.02] p-3">
                    <p className="font-semibold text-[15px]">{k.name}</p>
                    <p className="text-[12px] text-white/50 mt-0.5 line-clamp-2">{k.desc}</p>
                    <p className="text-[11.5px] mt-2" style={{ color: "#ffb21e" }}>{k.ids.map((id) => def(id)?.name).join(" · ")}</p>
                    <button className="mt-3 w-full min-h-10 rounded-[8px] bg-white text-[12.5px] font-semibold text-black disabled:opacity-40" disabled={pending}
                      onClick={() => start(async () => { const e = await startKit(k.id, dur, remind); if (e) setKitMsg(e); else { setKitMsg(""); setTab("ativos"); } })}>Começar kit · {dur} dias</button>
                  </li>))}
              </ul>
              {kitMsg && <p role="alert" className="-mt-3 mb-4 text-[12.5px] text-[#ff8a80]">{kitMsg}</p>}
              {/* Passo 1: duração */}
              <div className="rounded-[12px] border border-white/[.06] bg-white/[.02] p-3">
                <p className="text-[10px] font-bold tracking-[.35em] text-white/45">1 · ESCOLHA A DURAÇÃO</p>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {TIERS.map((t) => { const lock = t.days > level, on = dur === t.days; return (
                    <button key={t.days} disabled={lock} onClick={() => setDur(t.days)} aria-pressed={on} className="relative rounded-[10px] border border-white/10 py-2 disabled:opacity-35">
                      {on && <motion.span layoutId="dur-pick" className="absolute inset-0 rounded-[10px]" style={{ background: t.color }} transition={spring} />}
                      <span className={`relative block num text-[17px] leading-none ${on ? "text-black" : ""}`}>{lock ? "🔒" : t.days}</span>
                      <span className={`relative mt-1 block text-[9px] tracking-[.08em] ${on ? "text-black/70" : "text-white/45"}`}>{lock ? "bloqueado" : "dias"}</span>
                    </button>); })}
                </div>
                <p className="mt-2 text-[11px] text-white/50">
                  {tierOf(dur).name} · intensidade {Math.round(tierOf(dur).intensity * 100)}% · <b className="text-white/80">+{tierOf(dur).xp} XP</b> ao concluir · {shieldsFor(dur)} {shieldsFor(dur) === 1 ? "escudo" : "escudos"}
                  {TIERS.find((t) => t.days > level) ? ` · conclua um de ${level} dias para liberar o próximo` : ""}
                </p>
                {/* Passo 2: busca e categoria */}
                <p className="mt-3 text-[10px] font-bold tracking-[.35em] text-white/45">2 · SELECIONE SEU DESAFIO</p>
                <input className="field mt-2 !min-h-11" type="search" placeholder="Buscar: flexões, leitura, corrida…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar desafio" />
                <div className="mt-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                  {(["todos", ...Object.keys(CATS)] as (Category | "todos")[]).map((k) => (
                    <button key={k} onClick={() => setCat(k)} aria-pressed={cat === k} className="shrink-0 min-h-9 rounded-full border px-3 text-[12px]"
                      style={cat === k ? { background: "#fff", color: "#000", borderColor: "transparent" } : { borderColor: "rgba(255,255,255,.14)", color: "rgba(255,255,255,.7)" }}>
                      {k === "todos" ? "Todos" : CATS[k as Category].label}
                    </button>))}
                </div>
              </div>

              <div className="mt-5 grid min-w-0 gap-8 [&>*]:min-w-0">
                {(Object.keys(CATS) as Category[]).filter((k) => cat === "todos" || k === cat).map((k) => { const items = shown.filter((c) => c.cat === k); if (!items.length) return null; return (
                  <section key={k} aria-label={CATS[k].label} className="min-w-0">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-[11px] font-bold tracking-[.35em]" style={{ color: CATS[k].color }}>{CATS[k].label.toUpperCase()}</h2>
                      <span className="num text-[11px] text-white/35">{items.length}</span>
                    </div>
                    <ul className="mt-3 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none]">
                      {items.map((c) => { const metrics = c.items.map((it) => scaled(it, dur)); return (
                        <li key={c.id} className="snap-start shrink-0 w-[168px]">
                          <motion.button layoutId={`poster-${c.id}`} onClick={() => setOpen(c)} className="relative block w-full aspect-[3/4] overflow-hidden rounded-[10px] text-left" whileTap={{ scale: 0.97 }} transition={spring}>
                            <PosterArt id={c.id} cat={c.cat} />
                            <Film strength={0.6} />
                            <span className="absolute left-3 top-3 text-[9px] font-bold tracking-[.25em] text-white/70">{c.n ? nº(c.n) : "MEU"}{c.intense ? " · ⚡" : ""}</span>
                            {best.get(c.id) && <span className="absolute right-2 top-2"><MedalArt days={best.get(c.id)!} size={22} /></span>}
                            {active.some((x) => x.id === c.id) && <span className="absolute right-2 top-2 rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-black">ATIVO</span>}
                            <span className="poster-title absolute inset-x-3 bottom-3 text-[21px]">{c.name}</span>
                          </motion.button>
                          <p className="mt-2 text-[11.5px] leading-snug text-white/75 line-clamp-3">{goalOf(c)}</p>
                          {/* Métricas do dia no nível escolhido */}
                          <ul className="mt-2 grid gap-0.5 text-[11.5px] leading-snug">
                            {metrics.slice(0, 3).map((it) => <li key={it.key} className="flex justify-between gap-2"><span className="truncate text-white/60">{it.label}</span><span className="num shrink-0" style={{ color: CATS[k].color }}>{it.check ? "✓" : `${fmt(it.target)}${it.unit ? " " + it.unit : ""}`}</span></li>)}
                            {metrics.length > 3 && <li className="text-white/35">+{metrics.length - 3} meta{metrics.length - 3 > 1 ? "s" : ""}</li>}
                            {daysDone(c.id, data) > 0 && <li className="text-white/40">{daysDone(c.id, data)} dias já cumpridos</li>}
                          </ul>
                          <button onClick={() => setOpen(c)} className="mt-2 w-full min-h-9 rounded-[8px] border border-white/12 text-[12px] font-semibold">{active.some((x) => x.id === c.id) ? "Ver progresso" : `Começar ${dur} dias`}</button>
                        </li>); })}
                    </ul>
                  </section>); })}
                {shown.length === 0 && <p className="py-8 text-center text-white/50">Nenhum desafio com “{q}”.</p>}
                <p className="text-[12px] text-white/40">⚡ Protocolos intensos: progrida aos poucos e respeite dias de recuperação. Os desafios são opções para combinar, não obrigações simultâneas.</p>
              </div>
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
                      <p className="mt-2 text-[12px] font-semibold leading-tight">{def(m.id, custom)?.name}</p>
                      <p className="text-[10px] tracking-[.15em]" style={{ color: tierOf(m.days).color }}>{tierOf(m.days).name.toUpperCase()}</p>
                      <button className="mt-1 min-h-8 text-[11px] text-white/55 underline underline-offset-4" onClick={() => shareMedal(def(m.id, custom)?.name ?? "Desafio", m.days)}>compartilhar</button>
                    </motion.div>))}
                </div>)}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {open && <Trailer c={open} level={open.cat === "vida" ? 90 : level} initial={open.cat === "vida" ? Math.min(dur, 30) as TierDays : dur} best={best.get(open.id)} isActive={active.some((a) => a.id === open.id)} full={active.length >= MAX_ACTIVE} pending={pending} onClose={() => setOpen(null)}
          remind={remind} setRemind={setRemind} data={data}
          onDelete={open.cat === "vida" ? () => start(async () => { const e = await deleteCustom(open.id); if (e) setErr(e); else setOpen(null); }) : undefined}
          onStart={(days, rest, restDow) => start(async () => { const e = await startChallenge(open.id, days, remind, rest, restDow); if (e) setErr(e); else { setErr(""); setOpen(null); setTab("ativos"); } })} />}
        {build && <FullSheet title="Monte seu desafio" onClose={() => setBuild(false)}><Builder onDone={() => { setBuild(false); setCat("vida"); }} /></FullSheet>}
      </AnimatePresence>
      {ceremony.length > 0 && <Ceremony items={ceremony} custom={custom} onClose={() => setCeremony([])} />}
    </div>
  );
}

/** Desafio em andamento: o dia em números grandes, uma linha de progresso e o que falta hoje. */
function Scene({ a: a0, today, onAbandon, pending, data }: { a: Active; today: string; onAbandon: () => void; pending: boolean; data: ChallengesPrefs }) {
  const [a, setA] = useState(a0);
  const [restErr, setRestErr] = useState("");
  const [, startRest] = useTransition();
  const toggle = (d: string) => { if (!canToggleRest(a, d, today)) return; const set = new Set(a.restDays ?? []); if (set.has(d)) set.delete(d); else set.add(d); setA({ ...a, restDays: [...set].sort() }); setRestErr(""); startRest(async () => { const e = await toggleRestDay(a.id, d); if (e) { setRestErr(e); setA(a); } }); };
  const rb = restBudget(a), plan = !!a.rest || !!a.restDow?.length;
  const c = def(a.id, data.custom)!, st = status(a, today, data.custom), color = CATS[c.cat].color, tot = totals(a.id, data).filter((t) => t.total > 0);
  return (
    <section aria-label={c.name}>
      <div className="relative h-44 overflow-hidden rounded-[12px]">
        <PosterArt id={c.id} cat={c.cat} className="[&_img]:object-[50%_30%]" />
        <Film strength={0.8} />
        <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
          <div>
            <p className="text-[9px] font-bold tracking-[.3em] text-white/60">{c.n ? nº(c.n) : "MEU DESAFIO"} · {tierOf(a.days).name.toUpperCase()}</p>
            <p className="poster-title text-3xl mt-1">{c.name}</p>
            <p className="mt-1 max-w-[220px] text-[11px] leading-snug text-white/65 line-clamp-2">{goalOf(c)}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap text-right leading-none"><span className="poster-title text-5xl">{String(st.day).padStart(2, "0")}</span><span className="num text-[13px] text-white/50"> / {a.days}</span></p>
        </div>
      </div>
      {/* Calendário do desafio: toque num dia (hoje ou adiante) para marcar ou tirar a folga. */}
      <div className="mt-3 grid grid-cols-7 gap-1">
        {Array.from({ length: a.days }, (_, i) => { const d = new Date(Date.parse(a.start + "T12:00:00Z") + i * 864e5).toISOString().slice(0, 10), rest = isRest(a, d), ok = !rest && d <= today && c.items.every((it) => (a.log[d]?.[it.key] ?? 0) >= scaled(it, a.days).target), can = plan && canToggleRest(a, d, today);
          return (
            <motion.button key={d} whileTap={can ? { scale: 0.9 } : undefined} disabled={!can} onClick={() => toggle(d)}
              aria-label={`${d.split("-").reverse().slice(0, 2).join("/")}: ${rest ? "descanso" : ok ? "cumprido" : d < today ? "falhou" : d === today ? "hoje" : "treino"}${can ? ", toque para alternar folga" : ""}`}
              className="relative aspect-square rounded-[6px] text-[10px] num grid place-items-center"
              style={{ background: rest ? "rgba(120,170,255,.16)" : ok ? color : d < today ? "rgba(255,69,58,.28)" : "rgba(255,255,255,.05)", color: ok ? "#000" : rest ? "#9cc2ff" : d === today ? "#fff" : "rgba(255,255,255,.45)",
                boxShadow: d === today ? "0 0 0 1.5px rgba(255,255,255,.75)" : can && !rest ? "inset 0 0 0 1px rgba(255,255,255,.08)" : undefined }}>
              {rest ? "☾" : i + 1}
            </motion.button>); })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-white/45">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: color }} />treino cumprido</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#78aaff]/40" />☾ descanso</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#ff453a]/40" />falhou</span>
      </div>
      {plan && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-white/[.07] px-3 py-2.5">
          <p className="text-[12px] text-white/60">{a.rest ? <>Folgas: <b className="text-white">{rb.used}</b> de {rb.total} usadas. Toque num dia de hoje em diante para marcar.</> : null}{a.restDow?.length ? <> Folga fixa: {a.restDow.map((d) => WEEKDAYS[d]).join(", ")}.</> : null}</p>
          {a.rest && !isRest(a, today) && rb.left > 0 && <button className="shrink-0 min-h-9 rounded-full border border-[#78aaff66] px-3 text-[12px] text-[#9cc2ff]" onClick={() => toggle(today)}>Hoje é descanso</button>}
        </div>)}
      {restErr && <p role="alert" className="mt-2 text-[12px] text-[#ff8a80]">{restErr}</p>}
      <div className="mt-2 flex justify-between text-[11px] text-white/45">
        <span>{st.done} {st.done === 1 ? "dia cumprido" : "dias cumpridos"}</span>
        <span>{a.rest ? `descanso 1 a cada ${a.rest} · ` : ""}{st.shields ? `${st.shieldsLeft} de ${st.shields} escudos` : "sem escudos"}</span>
      </div>
      <div className="mt-4"><ChallengeToday a={a} today={today} custom={data.custom} /></div>
      {tot.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-white/55">
          <span className="text-[10px] font-bold tracking-[.3em] text-white/35 w-full">VOCÊ JÁ FEZ</span>
          {tot.map((t) => <span key={t.key}><b className="num text-white" style={{ color }}>{fmt(+t.total.toFixed(1))}</b> {t.unit || ""} {t.label.toLowerCase()}</span>)}
        </div>)}
      <button className="mt-2 text-[12px] text-white/35 min-h-9" disabled={pending} onClick={onAbandon}>Desistir</button>
    </section>
  );
}

/** Abertura de um desafio: o pôster cresce para a tela inteira e as metas entram como créditos. */
function Trailer({ c, level, initial, best, isActive, full, pending, onClose, onStart, remind, setRemind, onDelete, data }: { c: ChallengeDef; level: TierDays; initial: TierDays; best?: number; isActive: boolean; full: boolean; pending: boolean; onClose: () => void; onStart: (d: TierDays, rest: number, restDow: number[]) => void; remind: string | null; setRemind: (v: string | null) => void; onDelete?: () => void; data: ChallengesPrefs }) {
  const [days, setDays] = useState<TierDays>(initial);
  const [rest, setRest] = useState<number>(c.intense ? 4 : 0);
  const [restDow, setRestDow] = useState<number[]>([]);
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
          <motion.p className="text-[10px] font-bold tracking-[.4em]" style={{ color }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>{c.n ? `${nº(c.n)} · ` : ""}{CATS[c.cat].label.toUpperCase()}{c.intense ? " · INTENSO" : ""}</motion.p>
          <motion.h2 className="poster-title text-[56px] mt-2" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }}>{c.name}</motion.h2>
          <motion.p className="mt-3 max-w-md text-[15px] text-white/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>{c.desc}</motion.p>
        </div>
      </motion.div>

      <div className="mx-auto max-w-xl px-5 pb-[calc(env(safe-area-inset-bottom)+28px)]">
        <div className="mt-6 rounded-[12px] border p-4" style={{ borderColor: `${color}44`, background: `${color}0f` }}>
          <p className="text-[10px] font-bold tracking-[.35em]" style={{ color }}>OBJETIVO · O QUE VOCÊ GANHA</p>
          <p className="mt-1.5 text-[16px] leading-snug">{goalOf(c)}</p>
        </div>
        <p className="mt-6 text-[10px] font-bold tracking-[.35em] text-white/45">NÍVEL</p>
        <div className="mt-3 flex gap-2">
          {TIERS.map((x) => { const lock = x.days > level; return (
            <button key={x.days} disabled={lock} onClick={() => setDays(x.days)} aria-pressed={days === x.days} className="relative flex-1 py-3 disabled:opacity-30">
              {days === x.days && <motion.span layoutId="tier-pick" className="absolute inset-0 rounded-[10px] bg-white" transition={spring} />}
              <span className={`relative block num text-[17px] ${days === x.days ? "text-black" : ""}`}>{lock ? "—" : x.days}</span>
              <span className={`relative block text-[9px] tracking-[.1em] ${days === x.days ? "text-black/60" : "text-white/40"}`}>{x.name.toUpperCase()}</span>
            </button>); })}
        </div>

        <p className="mt-8 text-[10px] font-bold tracking-[.35em] text-white/45">DESCANSO</p>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {REST_OPTIONS.map((o) => (
            <button key={o.v} onClick={() => setRest(o.v)} aria-pressed={rest === o.v} className="relative min-h-11 rounded-[10px] border border-white/10 text-[12px]">
              {rest === o.v && <motion.span layoutId="rest-pick" className="absolute inset-0 rounded-[10px] bg-white" transition={spring} />}
              <span className={`relative ${rest === o.v ? "text-black font-semibold" : "text-white/70"}`}>{o.l}</span>
            </button>))}
        </div>
        <p className="mt-1.5 text-[11.5px] text-white/45">{rest ? `Cota de ${Math.floor(days / rest)} folgas em ${days} dias: você marca no calendário do desafio, no dia que precisar.` : c.intense ? "Protocolo intenso: considere 1 descanso a cada 3 ou 4 dias." : "Todos os dias valem."}</p>
        <p className="mt-4 text-[11px] text-white/55">Ou folga fixa na semana (até 3):</p>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((w, i) => { const on = restDow.includes(i); return (
            <button key={w} onClick={() => setRestDow(on ? restDow.filter((x) => x !== i) : restDow.length < 3 ? [...restDow, i] : restDow)} aria-pressed={on}
              className="min-h-10 rounded-[8px] border text-[11.5px]" style={on ? { background: "#78aaff33", borderColor: "#78aaff", color: "#cfe0ff" } : { borderColor: "rgba(255,255,255,.1)", color: "rgba(255,255,255,.6)" }}>{w}</button>); })}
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
        {daysDone(c.id, data) > 0 && <p className="mt-6 text-[13px] text-white/60">Histórico: <b className="text-white">{daysDone(c.id, data)}</b> dias já cumpridos neste desafio.{totals(c.id, data).filter((t) => t.total > 0).map((t) => ` ${fmt(+t.total.toFixed(1))} ${t.unit} de ${t.label.toLowerCase()}.`).join("")}</p>}
        <div className="mt-6 flex items-center justify-between gap-3 rounded-[12px] border border-white/[.08] p-3">
          <div><p className="text-[14px]">Lembrete diário</p><p className="text-[11.5px] text-white/45">Entra na sua agenda com alarme, todos os dias do desafio.</p></div>
          <div className="flex items-center gap-2">
            {remind && <input type="time" className="field !min-h-10 w-[92px]" value={remind} onChange={(e) => setRemind(e.target.value || null)} aria-label="Horário do lembrete" />}
            <button role="switch" aria-checked={!!remind} aria-label="Lembrete diário" onClick={() => setRemind(remind ? null : "20:00")} className="relative h-7 w-12 shrink-0 rounded-full transition-colors" style={{ background: remind ? "#30d158" : "rgba(255,255,255,.15)" }}>
              <motion.span className="absolute top-0.5 h-6 w-6 rounded-full bg-white" animate={{ left: remind ? 22 : 2 }} transition={spring} />
            </button>
          </div>
        </div>
        <p className="mt-6 text-[12px] leading-relaxed text-white/45">Cada dia cumprido vale XP e uma recompensa-surpresa. Escudos perdoam dias falhados; acabaram os escudos, o desafio termina.{best ? ` Sua melhor medalha aqui: ${tierOf(best).name}.` : ""}</p>
        <motion.button whileTap={{ scale: 0.98 }} className="mt-6 w-full min-h-14 rounded-[12px] bg-white text-[15px] font-semibold text-black disabled:opacity-40" disabled={pending || isActive || full} onClick={() => onStart(days, rest, restDow)}>
          {isActive ? "Já está em andamento" : full ? `Limite de ${MAX_ACTIVE} desafios ativos` : `Começar · ${days} dias`}
        </motion.button>
        {onDelete && !isActive && <button className="mt-3 w-full min-h-11 text-[13px] text-white/45" disabled={pending} onClick={() => { if (confirm(`Apagar o desafio “${c.name}”?`)) onDelete(); }}>Apagar este desafio</button>}
      </div>
    </motion.div>,
    document.body,
  );
}

/** Tela cheia simples (para o construtor). */
function FullSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  if (!mounted) return null;
  return createPortal(
    <motion.div role="dialog" aria-modal aria-label={title} className="fixed inset-0 z-[80] overflow-y-auto bg-[#050505]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={spring}>
      <div className="mx-auto max-w-xl px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+28px)]">
        <div className="flex items-center justify-between"><p className="text-[10px] font-bold tracking-[.4em] text-[#bf8cff]">MEU DESAFIO</p><button onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-full bg-white/[.06]">✕</button></div>
        <h2 className="poster-title text-5xl mt-2 mb-6">{title}</h2>
        {children}
      </div>
    </motion.div>,
    document.body,
  );
}
