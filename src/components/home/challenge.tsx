"use client";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { logUrge, pledgeToday, relapse, saveChallenge } from "@/app/(app)/home-actions";
import { useXp } from "@/components/game/xp";
import { Sheet } from "@/components/kit";
import { GOALS, PLACES, PLEDGE_XP, TRIGGERS, URGE_SECONDS, URGE_XP, goalProgress, pattern, type CleanPrefs, type Goal } from "@/lib/challenge";

const A = "#ffb21e";
const spring = { type: "spring", stiffness: 260, damping: 26 } as const;

/** Anel de progresso rumo à meta, desenhado com mola. */
function Ring({ pct, size = 112, children }: { pct: number; size?: number; children: React.ReactNode }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0 grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="7" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#chg)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ ...spring, stiffness: 60 }}
          style={{ filter: `drop-shadow(0 0 8px ${A}88)` }} />
        <defs><linearGradient id="chg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd28a" /><stop offset="1" stopColor="#ff9f0a" /></linearGradient></defs>
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Botão de emergência: respiração guiada enquanto a onda de vontade sobe, chega ao pico e passa. */
function Sos({ open, onClose, why, plan }: { open: boolean; onClose: (won: boolean | null) => void; why?: string; plan?: string }) {
  const [left, setLeft] = useState(URGE_SECONDS);
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(0); // 0 inspira 4s · 1 segura 4s · 2 solta 6s
  useEffect(() => {
    if (!open) return;
    setLeft(URGE_SECONDS); setPhase(0);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setPhase((p) => (p + 1) % 3), [4000, 4000, 6000][phase]);
    return () => clearTimeout(t);
  }, [open, phase]);
  const label = ["Inspire", "Segure", "Solte devagar"][phase];
  const scale = phase === 2 ? 0.62 : 1;
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal aria-label="Botão de emergência" className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto px-6 py-10"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          style={{ background: "radial-gradient(70% 55% at 50% 40%, #2a1800, #050505 70%)" }}>
          <motion.div className="w-full max-w-sm text-center" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring}>
            <p className="label" style={{ color: A }}>A onda passa</p>
            <h2 className="font-display text-3xl mt-2 leading-tight">Você não precisa obedecer.<br />Só observar.</h2>
            <div className="relative mx-auto mt-8 flex items-center justify-center shrink-0" style={{ width: 240, height: 240, minHeight: 240 }}>
              {[0, 1, 2].map((i) => (
                <motion.span key={i} aria-hidden className="absolute inset-0 rounded-full border" style={{ borderColor: `${A}${["55", "33", "1a"][i]}` }}
                  animate={reduce ? undefined : { scale: scale + i * 0.08, opacity: 1 - i * 0.25 }} transition={{ duration: phase === 2 ? 6 : 4, ease: "easeInOut" }} />
              ))}
              <motion.div className="relative flex items-center justify-center rounded-full shrink-0 aspect-square" style={{ width: 170, height: 170, minHeight: 170, background: `radial-gradient(circle at 35% 30%, #ffd28a, ${A} 45%, #7a4300)`, boxShadow: `0 0 60px -6px ${A}` }}
                animate={reduce ? undefined : { scale }} transition={{ duration: phase === 2 ? 6 : 4, ease: "easeInOut" }}>
                <AnimatePresence mode="wait">
                  <motion.span key={label} className="font-semibold text-[#1a0d00] text-lg" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>{label}</motion.span>
                </AnimatePresence>
              </motion.div>
            </div>
            <p className="num text-4xl mt-6" aria-live="off">{mm}:{ss}</p>
            <p className="text-[13px] text-white/55 mt-1">A vontade costuma subir, chegar ao pico e cair em poucos minutos.</p>
            {why && <div className="mt-6 rounded-[12px] border border-white/10 bg-white/[.04] p-4 text-left"><p className="label">Seu porquê</p><p className="mt-1 text-[15px]">{why}</p></div>}
            {plan && <div className="mt-2 rounded-[12px] border border-white/10 bg-white/[.04] p-4 text-left"><p className="label">Seu plano</p><p className="mt-1 text-[15px]">{plan}</p></div>}
            <div className="grid gap-2 mt-6">
              <motion.button whileTap={{ scale: 0.97 }} className="btn btn-accent w-full" onClick={() => onClose(true)}>Venci a onda · +{URGE_XP} XP</motion.button>
              <button className="text-sm text-white/50 min-h-11" onClick={() => onClose(null)}>Fechar</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Recomeço honesto com diagnóstico: três toques para entender o padrão, sem culpa. */
export function RelapseSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [trigger, setTrigger] = useState<string>("");
  const [place, setPlace] = useState<string>("");
  const [pending, start] = useTransition();
  const chip = (on: boolean) => `min-h-10 rounded-full border px-3.5 text-[13px] transition-colors ${on ? "bg-white text-black border-white" : "border-white/15 text-white/75"}`;
  return (
    <Sheet open={open} onClose={onClose} title="Recomeço honesto">
      <p className="text-[14px] text-white/70">Cair não apaga quem você está se tornando. Entender o porquê é o que impede a próxima queda.</p>
      <p className="label mt-5">O que puxou?</p>
      <div className="flex flex-wrap gap-2 mt-2">{TRIGGERS.map((t) => <button key={t} className={chip(trigger === t)} onClick={() => setTrigger(t)} aria-pressed={trigger === t}>{t}</button>)}</div>
      <p className="label mt-5">Onde você estava?</p>
      <div className="flex flex-wrap gap-2 mt-2">{PLACES.map((p) => <button key={p} className={chip(place === p)} onClick={() => setPlace(p)} aria-pressed={place === p}>{p}</button>)}</div>
      <div className="grid gap-2 mt-6">
        <button className="btn btn-accent w-full" disabled={pending || !trigger || !place}
          onClick={() => start(async () => { await relapse({ trigger: trigger as (typeof TRIGGERS)[number], place: place as (typeof PLACES)[number] }); onDone(); })}>Recomeçar agora</button>
        <button className="text-sm text-white/50 min-h-11" disabled={pending} onClick={() => start(async () => { await relapse(); onDone(); })}>Recomeçar sem responder</button>
      </div>
    </Sheet>
  );
}

/** Desafio: meta com prazo, compromisso diário, botão de emergência e o seu padrão de recaídas. */
export function CleanChallenge({ count, today, data, embedded = false }: { count: number; today: string; data: CleanPrefs; embedded?: boolean }) {
  const { gain } = useXp();
  const [c, setC] = useState(data);
  const [setup, setSetup] = useState(false);
  const [sos, setSos] = useState(false);
  const [, start] = useTransition();
  const [f, setF] = useState({ goal: (data.goal ?? 30) as Goal, why: data.why ?? "", plan: data.plan ?? "" });
  const g = goalProgress(count, c.goal);
  const pledged = (c.pledges ?? []).includes(today);
  const won = (c.urges ?? []).filter((u) => u.won).length;
  const pat = pattern(c.log ?? []);

  const pledge = () => { if (pledged) return; setC((x) => ({ ...x, pledges: [...(x.pledges ?? []), today] })); gain(PLEDGE_XP, "Compromisso do dia", A); start(async () => { await pledgeToday(); }); };
  const closeSos = (w: boolean | null) => { setSos(false); if (w) { setC((x) => ({ ...x, urges: [...(x.urges ?? []), { date: today, won: true }] })); gain(URGE_XP, "Onda vencida", A); start(async () => { await logUrge(true); }); } };
  const save = () => { setC((x) => ({ ...x, ...f })); setSetup(false); start(async () => { await saveChallenge(f); }); };

  return (
    <section className={embedded ? "px-5 pb-4 pt-1" : "glass rise mt-4 p-5 overflow-hidden"} aria-label="Desafio de dias limpos">
      <div className="flex items-center justify-between">
        <p className="label" style={{ color: A }}>Desafio · {c.goal ? `${c.goal} dias` : "sem meta"}</p>
        <button className="text-[11px] text-white/45 underline underline-offset-4 min-h-9" onClick={() => setSetup(true)}>{c.goal ? "ajustar" : "definir"}</button>
      </div>

      {!c.goal ? (
        <motion.button whileTap={{ scale: 0.98 }} className="mt-3 w-full rounded-[12px] border border-dashed border-[#ffb21e66] p-5 text-left" onClick={() => setSetup(true)}>
          <p className="font-display text-2xl">Assuma um desafio.</p>
          <p className="text-[13px] text-white/60 mt-1">Escolha 7, 30, 90 ou 365 dias, escreva o seu porquê e um plano para a hora difícil.</p>
        </motion.button>
      ) : (
        <div className="flex items-center gap-5 mt-3">
          <Ring pct={g.pct}><p className="num text-3xl leading-none">{Math.min(count, g.goal)}</p><p className="text-[11px] text-white/50 mt-1">de {g.goal}</p></Ring>
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.p key={g.done ? "d" : "p"} className="font-display text-2xl leading-tight" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {g.done ? "Desafio cumprido." : `Faltam ${g.left} ${g.left === 1 ? "dia" : "dias"}.`}
              </motion.p>
            </AnimatePresence>
            {c.why && <p className="text-[13px] text-white/60 mt-1 line-clamp-2">“{c.why}”</p>}
            {g.done && g.next && <button className="text-[12px] mt-1 underline underline-offset-4" style={{ color: A }} onClick={() => { setF((x) => ({ ...x, goal: g.next as Goal })); setSetup(true); }}>Subir para {g.next} dias</button>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mt-4">
        <motion.button whileTap={{ scale: 0.97 }} disabled={pledged} onClick={pledge} aria-pressed={pledged}
          className="min-h-12 rounded-[12px] border text-[14px] font-semibold transition-colors"
          style={pledged ? { borderColor: "#30d15855", color: "#30d158", background: "#30d1580f" } : { borderColor: "rgba(255,255,255,.15)" }}>
          {pledged ? "✓ Comprometido" : `Me comprometo · +${PLEDGE_XP}`}
        </motion.button>
        <motion.button whileTap={{ scale: 0.97 }} onClick={() => setSos(true)} className="min-h-12 rounded-[12px] text-[14px] font-semibold text-[#1a0d00]"
          style={{ background: "linear-gradient(135deg,#ffd28a,#ff9f0a)", boxShadow: "0 10px 30px -12px #ff9f0a" }}>
          Estou com vontade
        </motion.button>
      </div>

      {(won > 0 || pat) && (
        <div className="mt-4 grid gap-1.5 text-[12.5px] text-white/60 border-t border-white/[.06] pt-3">
          {won > 0 && <p><b className="text-white">{won}</b> {won === 1 ? "onda vencida" : "ondas vencidas"} no botão de emergência.</p>}
          {pat && <p>Seu padrão: <b className="text-white">{pat.trigger.toLowerCase()}</b>, de <b className="text-white">{pat.band}</b>, {pat.place === "Fora de casa" ? "fora de casa" : `${pat.place === "Sala" ? "na" : "no"} ${pat.place.toLowerCase()}`}. Proteja esse momento.</p>}
        </div>
      )}

      <Sos open={sos} onClose={closeSos} why={c.why} plan={c.plan} />

      <Sheet open={setup} onClose={() => setSetup(false)} title="Seu desafio">
        <p className="label">Meta</p>
        <div className="grid grid-cols-4 gap-2 mt-2">
          {GOALS.map((x) => (
            <button key={x} onClick={() => setF({ ...f, goal: x })} aria-pressed={f.goal === x} className="relative min-h-14 rounded-[12px] border border-white/12 text-center">
              {f.goal === x && <motion.span layoutId="goal-pick" className="absolute inset-0 rounded-[12px]" style={{ background: `${A}22`, border: `1.5px solid ${A}` }} transition={spring} />}
              <span className="relative num text-xl">{x}</span><span className="relative block text-[10px] text-white/50 -mt-0.5">dias</span>
            </button>
          ))}
        </div>
        <label className="label block mt-5" htmlFor="why">Por que você quer isso?</label>
        <textarea id="why" className="field mt-2" rows={2} maxLength={300} placeholder="Ex.: quero ser um homem de palavra, presente e com a mente limpa." value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} />
        <label className="label block mt-4" htmlFor="plan">Seu plano para a hora difícil</label>
        <textarea id="plan" className="field mt-2" rows={2} maxLength={300} placeholder="Se der vontade na cama, eu levanto, saio do quarto e faço 20 flexões." value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} />
        <p className="text-[12px] text-white/45 mt-2">Planos no formato “se acontecer X, eu faço Y” funcionam melhor que força de vontade na hora.</p>
        <button className="btn btn-accent w-full mt-5" onClick={save}>Assumir o desafio</button>
      </Sheet>
    </section>
  );
}
