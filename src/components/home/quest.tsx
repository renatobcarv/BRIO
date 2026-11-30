"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { saveQuest, setQuestCount } from "@/app/(app)/home-actions";
import { useXp } from "@/components/game/xp";
import { Sheet } from "@/components/kit";
import { DEFAULT_QUEST, PENALTY_XP, QUEST_XP, questToday, type QuestItem, type QuestPrefs } from "@/lib/quest";

const A = "#ffb21e", RED = "#ff453a";
const spring = { type: "spring", stiffness: 300, damping: 28 } as const;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

/** Janela de aviso que surge por cima: "missão recebida", "penalidade", "missão cumprida". */
function Notice({ show, tone, title, text, onClose }: { show: boolean; tone: "ok" | "warn"; title: string; text: string; onClose: () => void }) {
  const c = tone === "warn" ? RED : A;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  // Portal: fora do cartão (que tem transform), para cobrir a tela inteira.
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 px-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="alertdialog" aria-label={title} className="relative w-full max-w-sm overflow-hidden rounded-[6px] border p-6 text-center"
            style={{ borderColor: c, background: `linear-gradient(180deg, ${c}1f, #070707 55%)`, boxShadow: `0 0 0 1px ${c}33, 0 0 60px -10px ${c}` }}
            initial={{ scaleY: 0.02, scaleX: 0.6, opacity: 0 }} animate={{ scaleY: 1, scaleX: 1, opacity: 1 }} exit={{ scaleY: 0.02, opacity: 0 }}
            transition={{ scaleY: { ...spring, delay: 0.12 }, scaleX: { duration: 0.12 }, opacity: { duration: 0.1 } }}>
            <motion.span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ background: c }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.25, duration: 0.4 }} />
            <p className="text-[11px] font-bold tracking-[.4em]" style={{ color: c }}>AVISO</p>
            <motion.p className="font-display text-3xl mt-3 uppercase" initial={{ opacity: 0, letterSpacing: "0.3em" }} animate={{ opacity: 1, letterSpacing: "0.02em" }} transition={{ delay: 0.3, duration: 0.5 }}>{title}</motion.p>
            <motion.p className="text-[14px] text-white/70 mt-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 }}>{text}</motion.p>
            <button className="btn w-full mt-6" style={{ borderColor: c }} onClick={onClose}>Aceitar</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Missão diária de treino: exercícios fixos; dia não fechado vira penalidade de +50% no dia seguinte. */
export function DailyQuest({ today, data }: { today: string; data: QuestPrefs }) {
  const { gain, celebrate } = useXp();
  const [q, setQ] = useState<QuestPrefs>(data);
  const [edit, setEdit] = useState(false);
  const [, start] = useTransition();
  const t = questToday(q, today);
  const [notice, setNotice] = useState<null | "pen" | "done">(null);
  const shown = useRef(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Ao abrir no dia de penalidade, avisa uma vez por sessão.
  useEffect(() => {
    if (shown.current || !t.penalty || t.done) return;
    shown.current = true;
    try { if (sessionStorage.getItem("quest-pen") === today) return; sessionStorage.setItem("quest-pen", today); } catch { /* sem storage: avisa mesmo assim */ }
    setNotice("pen");
  }, [t.penalty, t.done, today]);

  const set = (it: QuestItem, v: number) => {
    const before = t.done;
    const next: QuestPrefs = { ...q, since: q.since ?? today, log: { ...(q.log ?? {}), [today]: { ...(q.log?.[today] ?? {}), [it.key]: Math.max(0, v) } } };
    setQ(next);
    const after = questToday(next, today).done;
    if (!before && after) { gain(QUEST_XP + (t.penalty ? PENALTY_XP : 0), "Missão diária cumprida", A); setTimeout(() => setNotice("done"), 350); }
    if (before && !after) gain(-(QUEST_XP + (t.penalty ? PENALTY_XP : 0)));
    clearTimeout(timers.current[it.key]);
    timers.current[it.key] = setTimeout(() => start(async () => { await setQuestCount(it.key, Math.max(0, v)); }), 500);
    void celebrate;
  };

  const c = t.penalty ? RED : A;
  return (
    <section className="rise mt-4 overflow-hidden rounded-[8px] border" aria-label="Missão diária de treino"
      style={{ borderColor: `${c}55`, background: `linear-gradient(180deg, ${c}14, #0b0b0d 40%)`, boxShadow: t.done ? `0 0 40px -18px ${c}` : undefined }}>
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <p className="text-[10px] font-bold tracking-[.35em]" style={{ color: c }}>{t.penalty ? "PENALIDADE ATIVA" : "MISSÃO DIÁRIA"}</p>
          <p className="font-display text-2xl mt-1 uppercase">{t.done ? "Missão cumprida." : t.penalty ? "Metas +50% hoje." : "Prepare o corpo."}</p>
          <p className="text-[12px] text-white/55 mt-1">{t.penalty ? "Ontem ficou incompleto. Feche hoje e a penalidade some." : "Não fechou hoje? Amanhã as metas sobem 50%."}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="num text-2xl" style={{ color: c }}>{Math.round(t.pct * 100)}%</p>
          {t.streak > 0 && <p className="text-[11px] text-white/50">{t.streak} {t.streak === 1 ? "dia" : "dias"} seguidos</p>}
        </div>
      </div>

      <ul className="grid gap-px bg-white/[.04]">
        {t.items.map((it) => (
          <li key={it.key} className="relative bg-[#0b0b0d] px-5 py-3 overflow-hidden">
            <motion.span aria-hidden className="absolute inset-y-0 left-0" style={{ background: `${c}14` }} initial={false} animate={{ width: `${it.pct * 100}%` }} transition={spring} />
            <div className="relative flex items-center gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center border" style={{ borderColor: it.done ? c : "rgba(255,255,255,.25)", background: it.done ? c : "transparent" }}>
                <AnimatePresence>{it.done && <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1a0d00" strokeWidth="3.4" aria-hidden><path d="M5 12l5 5L20 7" /></motion.svg>}</AnimatePresence>
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-[15px] ${it.done ? "text-white/55" : ""}`}>{it.label}</p>
                <p className="num text-[12px] text-white/50">{fmt(it.value)} / {fmt(it.target)} {it.unit}</p>
              </div>
              <motion.button whileTap={{ scale: 0.9 }} aria-label={`Menos ${fmt(it.step)} ${it.unit} de ${it.label}`} className="h-10 w-10 border border-white/12 text-lg" onClick={() => set(it, +(it.value - it.step).toFixed(2))}>−</motion.button>
              <motion.button whileTap={{ scale: 0.9 }} aria-label={`Mais ${fmt(it.step)} ${it.unit} de ${it.label}`} className="h-10 min-w-14 px-2 border text-[13px] font-semibold" style={{ borderColor: `${c}88`, color: c }} onClick={() => set(it, +(it.value + it.step).toFixed(2))}>+{fmt(it.step)}</motion.button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between px-5 py-3 text-[12px] text-white/50">
        <span>Recompensa: +{QUEST_XP + (t.penalty ? PENALTY_XP : 0)} XP de Força</span>
        <button className="underline underline-offset-4 min-h-9" onClick={() => setEdit(true)}>ajustar metas</button>
      </div>

      <Notice show={notice === "pen"} tone="warn" title="Penalidade" text="A missão de ontem não foi concluída. As metas de hoje subiram 50%. Cumpra e recupere o ritmo." onClose={() => setNotice(null)} />
      <Notice show={notice === "done"} tone="ok" title="Missão cumprida" text={`+${QUEST_XP + (t.penalty ? PENALTY_XP : 0)} XP de Força. Volte amanhã.`} onClose={() => setNotice(null)} />

      <Sheet open={edit} onClose={() => setEdit(false)} title="Metas da missão">
        <QuestEditor items={q.items ?? DEFAULT_QUEST} onSave={(items) => { setQ((x) => ({ ...x, items })); setEdit(false); start(async () => { await saveQuest(items); }); }} />
      </Sheet>
    </section>
  );
}

function QuestEditor({ items: init, onSave }: { items: QuestItem[]; onSave: (items: QuestItem[]) => void }) {
  const [items, setItems] = useState(init.map((i) => ({ ...i, t: String(i.target).replace(".", ",") })));
  const ok = items.every((i) => i.label.trim() && Number(i.t.replace(",", ".")) > 0);
  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-white/60">Comece possível e suba aos poucos. A meta certa é a que você cumpre todo dia.</p>
      {items.map((it, k) => (
        <div key={it.key} className="grid grid-cols-[1fr_88px_auto] items-center gap-2">
          <input className="field" aria-label="Exercício" value={it.label} maxLength={40} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)))} />
          <input className="field text-right" aria-label={`Meta de ${it.label}`} inputMode="decimal" value={it.t} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, t: e.target.value } : x)))} />
          <span className="w-9 text-[12px] text-white/50">{it.unit}</span>
        </div>
      ))}
      <button className="btn btn-accent w-full mt-2" disabled={!ok} onClick={() => onSave(items.map(({ t, ...i }) => ({ ...i, label: i.label.trim(), target: Number(t.replace(",", ".")) })))}>Salvar metas</button>
    </div>
  );
}
