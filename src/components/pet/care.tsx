"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { feedPet } from "@/app/(app)/mascote-actions";
import { FOODS, hunger, type Care, type Mood } from "@/lib/pet-care";
import { sfx } from "@/lib/sfx";

const A = "#ffb21e";

/** Cuidar do mascote: humor (fome + sua constância), fome e comida comprada com Ouro. */
export function PetCare({ name, mood, care, gold, hp, maxHp }: { name: string; mood: Mood; care: Care; gold: number; hp: number; maxHp: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [eating, setEating] = useState<string | null>(null);
  const h = hunger(care.fedAt);
  const feed = (k: string, icon: string) => start(async () => {
    setMsg(""); const e = await feedPet(k);
    if (e) { setMsg(e); return; }
    setEating(icon); sfx("heal"); setTimeout(() => setEating(null), 1400); router.refresh();
  });
  return (
    <section className="hunt-card relative mt-6 overflow-hidden p-5" aria-label={`Cuidar de ${name}`}>
      <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full" style={{ background: `radial-gradient(circle, ${mood.color}22, transparent 70%)` }} />
      <div className="relative flex items-center gap-4">
        <motion.span className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full text-5xl" style={{ background: `${mood.color}1a`, boxShadow: `0 0 30px -8px ${mood.color}` }}
          animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.4 }}>
          {mood.emoji}
          <AnimatePresence>{eating && <motion.span className="absolute -top-2 right-0 text-2xl" initial={{ y: 10, opacity: 0, scale: 0.5 }} animate={{ y: -18, opacity: 1, scale: 1.2 }} exit={{ opacity: 0 }}>{eating}</motion.span>}</AnimatePresence>
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="label">Humor de {name}</p>
          <p className="font-display text-2xl" style={{ color: mood.color }}>{mood.label}</p>
          <p className="text-[13px] text-white/65">{mood.line}</p>
          {mood.atk !== 0 && <p className="mt-0.5 text-[11.5px]" style={{ color: mood.atk > 0 ? "#30d158" : "#ff453a" }}>{mood.atk > 0 ? "+" : ""}{Math.round(mood.atk * 100)}% de ataque nas masmorras</p>}
        </div>
      </div>

      <div className="relative mt-4 grid grid-cols-2 gap-3 text-[12px]">
        <div><div className="flex justify-between"><span className="text-white/60">Fome</span><span>{h.label}</span></div>
          <div className="mt-1 h-2 rounded-full bg-white/10"><motion.i className="block h-2 rounded-full" animate={{ width: `${h.pct * 100}%` }} style={{ background: h.pct > 0.5 ? "#30d158" : h.pct > 0.3 ? A : "#ff453a" }} /></div></div>
        <div><div className="flex justify-between"><span className="text-white/60">Vida</span><span className="font-mono">{hp}/{maxHp}</span></div>
          <div className="mt-1 h-2 rounded-full bg-white/10"><motion.i className="block h-2 rounded-full" animate={{ width: `${Math.min(100, (hp / Math.max(1, maxHp)) * 100)}%` }} style={{ background: "#30d158" }} /></div></div>
      </div>
      {care.buff && (care.buff.atk || care.buff.gold) ? <p className="relative mt-2 text-[12px]" style={{ color: A }}>Bônus guardado para a próxima masmorra: {[care.buff.atk ? `+${Math.round(care.buff.atk * 100)}% ataque` : "", care.buff.gold ? `+${Math.round(care.buff.gold * 100)}% Ouro` : ""].filter(Boolean).join(" · ")}</p> : null}

      <div className="relative mt-4 flex items-baseline justify-between"><p className="label">Alimentar</p><p className="text-[12px] text-white/60">Seu Ouro: <b style={{ color: A }}>{gold}</b></p></div>
      <div className="relative mt-2 grid gap-2 sm:grid-cols-3">
        {FOODS.map((f) => (
          <motion.button key={f.key} whileTap={{ scale: 0.96 }} disabled={busy || gold < f.price} onClick={() => feed(f.key, f.icon)}
            className="flex items-center gap-3 rounded-[12px] border border-white/12 bg-white/[.03] p-3 text-left disabled:opacity-40">
            <span className="text-3xl">{f.icon}</span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold">{f.name}</span><span className="block text-[11.5px] text-white/55">{f.desc}</span></span>
            <span className="shrink-0 text-[13px] font-bold" style={{ color: A }}>{f.price}</span>
          </motion.button>))}
      </div>
      {msg && <p role="alert" className="relative mt-2 text-[12.5px] text-[#ff8a80]">{msg}</p>}
      <p className="relative mt-3 text-[11.5px] text-white/40">O humor depende da comida e de você: cumprir o dia (treino, estudo, missões) deixa {name} feliz. Sumir por dias deixa triste.</p>
    </section>
  );
}
