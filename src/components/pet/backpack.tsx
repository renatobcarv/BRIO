"use client";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import { buyBagItem, getBag } from "@/app/(app)/mascote-actions";
import { BAG } from "@/lib/bag";
import { GEAR, TIER, gearVariant } from "@/lib/items";
import { GearArt } from "./gear-ui";
import { Art } from "./art";

const A = "#ffb21e";

/** Mochila: itens de uso (levados para a masmorra) e tudo o que você já tem. */
export function Backpack({ owned, gold, equipped }: { owned: Record<string, string>; gold: number; equipped: Record<string, { id: string } | null | undefined> }) {
  const [inv, setInv] = useState<Record<string, number>>({}), [msg, setMsg] = useState(""), [pending, start] = useTransition();
  useEffect(() => { getBag().then(setInv).catch(() => {}); }, []);
  const mine = GEAR.filter((g) => owned[g.id]), on = new Set(Object.values(equipped).filter(Boolean).map((e) => e!.id));
  return (
    <section className="hunt-card mt-4 p-5">
      <div className="flex items-end justify-between gap-3">
        <div><p className="label">Mochila</p><p className="font-display text-2xl mt-1">O que você carrega</p></div>
        <p className="text-right text-[22px] font-semibold" style={{ color: A }}>◉ {gold.toLocaleString("pt-BR")}</p>
      </div>
      <p className="mt-1 text-[12.5px] text-white/55">Itens de uso vão com você para a masmorra (até o limite de cada um). Usar não gasta o turno. O que sobrar volta para a mochila.</p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {BAG.map((b) => { const n = inv[b.key] ?? 0, can = gold >= b.price; return (
          <motion.div key={b.key} layout className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0c0c0f] p-3">
            <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white/[.05]">
              <Art src={`/mochila/${b.key}.webp`} className="h-12 w-12 object-contain" fallback={<span className="text-3xl">{b.icon}</span>} />
              {n > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-[#ffb21e] px-1 text-[11px] font-bold text-black">{n}</span>}
            </span>
            <span className="min-w-0 flex-1"><b className="block text-[14px]">{b.name}</b><span className="block text-[11.5px] leading-snug text-white/55">{b.desc}</span><span className="text-[10.5px] text-white/35">Leva até {b.max} por entrada</span></span>
            <button disabled={pending || !can} className="btn btn-accent shrink-0 !min-h-9 !px-3 text-[12px] disabled:opacity-40"
              onClick={() => start(async () => { const e = await buyBagItem(b.key); setMsg(e ?? `${b.name} na mochila!`); if (!e) setInv((x) => ({ ...x, [b.key]: (x[b.key] ?? 0) + 1 })); })}>◉ {b.price}</button>
          </motion.div>); })}
      </div>
      {msg && <p className="mt-3 text-sm" style={{ color: A }}>{msg}</p>}

      <p className="mt-6 text-[11px] font-bold tracking-[.25em] text-white/45">EQUIPAMENTOS ({mine.length}/{GEAR.length})</p>
      {mine.length === 0 ? <p className="mt-2 text-[13px] text-white/50">Nada ainda. Vença chefes ou compre na Loja.</p> : (
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
          {mine.map((g) => (
            <div key={g.id} title={`${g.name} · ${TIER[g.tier].label} · ${gearVariant(g).name}`} className="relative grid place-items-center rounded-xl border bg-[#0c0c0f] p-2"
              style={{ borderColor: on.has(g.id) ? A : TIER[g.tier].color + "44" }}>
              <GearArt item={g} size={52} />
              <span className="mt-1 line-clamp-1 text-center text-[10px] text-white/60">{g.name}</span>
              {on.has(g.id) && <span className="absolute right-1 top-1 rounded bg-[#ffb21e] px-1 text-[9px] font-bold text-black">EQUIP.</span>}
            </div>))}
        </div>)}
    </section>);
}
