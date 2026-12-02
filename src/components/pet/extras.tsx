"use client";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { getClasses, getDungeonExtras, setClass, spinClass } from "@/app/(app)/mascote-actions";
import { missionsOf } from "@/lib/missions";
import { CLASSES, SPIN_GOLD } from "@/lib/classes";
import { ABYSS_BASE, abyss } from "@/lib/dungeon";
import { Art } from "./art";

const A = "#ffb21e";
const RC = { comum: "#9ea3aa", raro: "#64d2ff", epico: "#ff9f0a" } as const;

/** Missões do dia, Abismo infinito e sorteio de classes. */
export function DungeonExtras({ best, busy, left, onEnter }: { best: number; busy: boolean; left: number; onEnter: (id: number) => void }) {
  const [x, setX] = useState<{ date: string; done: string[]; abyssBest: number } | null>(null);
  const [cl, setCl] = useState<{ owned: string[]; active: string | null; tickets: number } | null>(null);
  const [startAt, setStartAt] = useState(1);
  const [spin, setSpin] = useState<{ show: string; got: string | null } | null>(null), [msg, setMsg] = useState(""), [pending, start] = useTransition();
  const reduce = useReducedMotion();
  const load = () => { getDungeonExtras().then(setX).catch(() => {}); getClasses().then(setCl).catch(() => {}); };
  useEffect(load, []);
  if (!x) return null;
  const ms = missionsOf(x.date), abyssOpen = best >= 3;

  const roll = (pay: "ticket" | "gold") => start(async () => {
    setMsg(""); const r = await spinClass(pay); if (r.error) { setMsg(r.error); return; }
    // Roleta: passa pelas classes e para na sorteada.
    if (!reduce) for (let i = 0; i < 18; i++) { setSpin({ show: CLASSES[i % CLASSES.length].key, got: null }); await new Promise((t) => setTimeout(t, 60 + i * 12)); }
    setSpin({ show: r.got!, got: r.got! }); load();
  });

  return (
    <div className="relative mt-5 grid gap-3 lg:grid-cols-3">
      {/* Missões */}
      <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
        <p className="text-[10px] font-bold tracking-[.25em] text-white/45">MISSÕES DE HOJE</p>
        <ul className="mt-2 space-y-1.5">{ms.map((m) => { const ok = x.done.includes(m.key); return (
          <li key={m.key} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] ${ok ? "bg-[#30d15818] text-white/60 line-through" : "bg-black/30"}`}>
            <span>{ok ? "✅" : m.icon}</span><span className="flex-1">{m.text}</span><b className="shrink-0" style={{ color: A }}>+{m.gold}</b></li>); })}</ul>
        <p className="mt-2 text-[11px] text-white/40">Cada missão dá ouro e 1 🎟️ bilhete de sorteio de classe.</p>
      </div>

      {/* Abismo */}
      <div className="relative isolate overflow-hidden rounded-xl border border-[#8e7bff44] bg-[radial-gradient(120%_100%_at_50%_0%,#2a1d4a,#0c0a11)] p-3">
        <Art src="/masmorra/abismo.webp" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50" />
        <p className="text-[10px] font-bold tracking-[.25em] text-[#b9a8ff]">🕳️ ABISMO INFINITO</p>
        <p className="mt-1 font-display text-2xl">Recorde: profundidade {x.abyssBest}</p>
        <p className="text-[12px] text-white/60">Uma descida sem volta: você desce até cair e a cada nível o Abismo pega mais fogo. Cada descida recomeça, mas o recorde fica e libera checkpoints.</p>
        <p className="mt-2 text-[10px] font-bold tracking-[.2em] text-white/45">COMEÇAR EM</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {[1, ...Array.from({ length: Math.floor(x.abyssBest / 5) }, (_, i) => (i + 1) * 5)].map((c) => (
            <button key={c} onClick={() => setStartAt(c)} className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-bold ${startAt === c ? "border-[#8e7bff] bg-[#8e7bff] text-black" : "border-white/15 text-white/75"}`}>{c === 1 ? "1 · início" : `🚩 ${c}`}</button>))}
          {x.abyssBest < 5 && <span className="self-center text-[11px] text-white/40">Chegue à 5 para liberar o 1º checkpoint</span>}
        </div>
        <p className="mt-2 text-[12px] text-[#ffd78d]">Cada profundidade vencida paga ~{abyss(startAt).gold}+ ouro (você leva tudo, mesmo caindo)</p>
        <button className="btn mt-3 w-full !min-h-10 text-[13px] disabled:opacity-40" style={{ background: "#8e7bff", color: "#000" }} disabled={busy || !abyssOpen || left <= 0} onClick={() => onEnter(ABYSS_BASE + startAt)}>
          {abyssOpen ? `Descer a partir da profundidade ${startAt}` : "Abre depois do andar 3"}</button>
      </div>

      {/* Classes */}
      <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
        <div className="flex items-baseline justify-between"><p className="text-[10px] font-bold tracking-[.25em] text-white/45">CLASSES</p><span className="text-[12px]">🎟️ {cl?.tickets ?? 0}</span></div>
        <AnimatePresence mode="wait">
          {spin ? (() => { const c = CLASSES.find((k) => k.key === spin.show)!; return (
            <motion.div key={spin.show + (spin.got ? "!" : "")} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: spin.got ? [1.3, 1] : 1, opacity: 1 }} className="mt-2 rounded-lg p-3 text-center" style={{ background: RC[c.rarity] + "22", boxShadow: spin.got ? `0 0 30px ${RC[c.rarity]}66` : undefined }}>
              <Art src={`/classes/${c.key}.webp`} className="mx-auto h-24 w-24 rounded-xl object-cover" fallback={<p className="text-4xl">{c.icon}</p>} /><p className="font-display text-lg">{c.name}</p>
              {spin.got && <><p className="text-[11px] font-bold" style={{ color: RC[c.rarity] }}>{c.rarity.toUpperCase()} · NOVA CLASSE!</p><p className="text-[12px] text-white/65">{c.desc}</p></>}
            </motion.div>); })() : null}
        </AnimatePresence>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button className="btn btn-accent !min-h-10 text-[12px] disabled:opacity-40" disabled={pending || !cl?.tickets} onClick={() => roll("ticket")}>Sortear · 🎟️ 1</button>
          <button className="btn !min-h-10 text-[12px] disabled:opacity-40" disabled={pending} onClick={() => roll("gold")}>Sortear · ◉ {SPIN_GOLD}</button>
        </div>
        {msg && <p className="mt-2 text-[12px] text-[#ffb7af]">{msg}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CLASSES.map((c) => { const has = cl?.owned.includes(c.key), on = cl?.active === c.key; return (
            <button key={c.key} title={has ? c.desc : "Ainda não sorteada"} disabled={!has || pending} onClick={() => start(async () => { setMsg((await setClass(on ? null : c.key)) ?? ""); load(); })}
              className="rounded-full border px-2 py-1 text-[11.5px] disabled:opacity-35" style={{ borderColor: on ? A : RC[c.rarity] + "55", background: on ? A : "transparent", color: on ? "#000" : undefined }}>
              {has ? <Art src={`/classes/${c.key}.webp`} className="mr-1 inline h-5 w-5 rounded-full object-cover align-[-5px]" fallback={c.icon} /> : "❔"} {has ? c.name : "???"}</button>); })}
        </div>
        <p className="mt-2 text-[11px] text-white/40">Toque numa classe que você tem para usá-la. Novas classes chegam em futuras atualizações.</p>
      </div>
    </div>);
}
