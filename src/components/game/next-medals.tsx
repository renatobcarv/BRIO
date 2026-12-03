"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Medal } from "./medal";
import { ATTRS, RARITY, type Achievement } from "@/lib/game";

const KEY = "brio:meta-medalha", A = "#ffb21e";
const RANK = { comum: 0, rara: 1, epica: 2, lendaria: 3 } as const;

/**
 * "Sua próxima medalha": uma meta clara para perseguir. Você fixa a que quiser; sem escolha, o BRIO sugere a mais perto.
 * Quando a meta fixada é conquistada, comemora e sugere a próxima.
 */
export function NextMedals({ list }: { list: Achievement[] }) {
  const [pin, setPin] = useState<string | null>(null), [won, setWon] = useState<Achievement | null>(null), [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      const p = localStorage.getItem(KEY); if (!p) return;
      const a = list.find((x) => x.id === p);
      if (a?.done) { setWon(a); localStorage.removeItem(KEY); } else setPin(p);
    } catch { /* sem armazenamento */ }
  }, [list]);
  const todo = useMemo(() => list.filter((a) => !a.done), [list]);
  // Sugestões: a mais perto de sair, a melhor raridade em andamento e uma de outro atributo.
  const picks = useMemo(() => {
    const byProg = [...todo].sort((a, b) => b.progress - a.progress || RANK[a.rarity] - RANK[b.rarity]);
    const out: Achievement[] = [];
    const add = (a?: Achievement) => { if (a && !out.some((x) => x.id === a.id)) out.push(a); };
    add(todo.find((a) => a.id === pin)); add(byProg[0]);
    add([...todo].filter((a) => a.progress > 0).sort((a, b) => RANK[b.rarity] - RANK[a.rarity] || b.progress - a.progress)[0]);
    add(byProg.find((a) => !out.some((x) => x.attr === a.attr)));
    for (const a of byProg) { if (out.length >= 3) break; add(a); }
    return out.slice(0, 3);
  }, [todo, pin]);
  if (!list.length) return null;
  const main = picks[0], doneN = list.length - todo.length;
  const fix = (id: string | null) => { setPin(id); try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* sem armazenamento */ } };
  const Bar = ({ a, h = 8 }: { a: Achievement; h?: number }) => (
    <div className="overflow-hidden rounded-full bg-white/10" style={{ height: h }}>
      <motion.i className="block h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.max(3, a.progress * 100)}%` }} transition={{ duration: 1 }} style={{ background: `linear-gradient(90deg, ${RARITY[a.rarity].color}99, ${RARITY[a.rarity].color})` }} />
    </div>);
  const left = (a: Achievement) => Math.max(0, a.target - a.value);
  return (
    <section className="relative mt-4 overflow-hidden rounded-[20px] border border-white/10 bg-[radial-gradient(120%_100%_at_0%_0%,#2a2214,#0c0b0e_65%)] p-4 sm:p-5">
      <AnimatePresence>{won && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-4 flex items-center gap-3 rounded-2xl border p-3" style={{ borderColor: RARITY[won.rarity].color, background: RARITY[won.rarity].color + "18" }}>
          <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200 }}><Medal color={RARITY[won.rarity].color} earned art={`status/${won.id}`} size={64} /></motion.span>
          <div className="flex-1"><p className="text-[10px] font-bold tracking-[.3em]" style={{ color: RARITY[won.rarity].color }}>META CONQUISTADA!</p><p className="font-display text-xl">{won.title}</p><p className="text-[12px] text-white/60">Escolha a próxima medalha abaixo.</p></div>
          <button onClick={() => setWon(null)} className="text-white/40" aria-label="Fechar">✕</button>
        </motion.div>)}</AnimatePresence>

      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[10px] font-bold tracking-[.3em] text-white/50">🎯 SUA PRÓXIMA MEDALHA</p>
        <p className="text-[11px] text-white/45">{doneN}/{list.length} conquistadas</p>
      </div>
      {main ? (
        <div className="mt-3 flex items-center gap-4">
          <motion.span animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.6 }}><Medal color={RARITY[main.rarity].color} earned={false} art={`status/${main.id}`} size={84} /></motion.span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl leading-tight">{main.title}</p>
            <p className="text-[11px] font-semibold" style={{ color: RARITY[main.rarity].color }}>{RARITY[main.rarity].label} · {ATTRS[main.attr]?.label}{pin === main.id ? " · 📌 sua meta" : " · sugestão"}</p>
            <p className="mt-1 text-[13px] text-white/70">{main.desc}</p>
            <div className="mt-2"><Bar a={main} h={10} /></div>
            <p className="mt-1 text-[12px] text-white/60"><b className="text-white">{main.value}/{main.target}</b> · {left(main) > 0 ? `faltam ${left(main)}` : "quase lá"} · {Math.round(main.progress * 100)}%</p>
          </div>
        </div>) : <p className="mt-3 text-[14px]">Você conquistou todas as medalhas. Lendário. 🏆</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {main && pin !== main.id && <button onClick={() => fix(main.id)} className="rounded-full bg-[#ffb21e] px-3 py-1.5 text-[12px] font-bold text-black">📌 Fixar como minha meta</button>}
        {pin && <button onClick={() => fix(null)} className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/70">Tirar meta fixada</button>}
        <button onClick={() => setOpen(!open)} className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/70">{open ? "Fechar" : "Escolher outra medalha"}</button>
      </div>
      {picks.length > 1 && <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {picks.slice(1).map((a) => (
          <button key={a.id} onClick={() => fix(a.id)} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-2.5 text-left transition hover:bg-black/50">
            <Medal color={RARITY[a.rarity].color} earned={false} art={`status/${a.id}`} size={44} />
            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{a.title}</span><span className="block text-[10.5px]" style={{ color: RARITY[a.rarity].color }}>{RARITY[a.rarity].label} · {a.value}/{a.target}</span><span className="mt-1 block"><Bar a={a} h={5} /></span></span>
          </button>))}
      </div>}
      {open && (
        <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-black/40 p-2">
          {[...todo].sort((a, b) => b.progress - a.progress).map((a) => (
            <button key={a.id} onClick={() => { fix(a.id); setOpen(false); }} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/5" style={{ background: pin === a.id ? A + "18" : undefined }}>
              <Medal color={RARITY[a.rarity].color} earned={false} art={`status/${a.id}`} size={36} />
              <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold">{a.title}</span><span className="block truncate text-[11px] text-white/50">{a.desc}</span></span>
              <span className="text-[11px] text-white/60">{Math.round(a.progress * 100)}%</span>
            </button>))}
        </div>)}
    </section>);
}
