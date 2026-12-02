"use client";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import { buyBagItem, equipItem, getBag } from "@/app/(app)/mascote-actions";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/kit";
import { StatChips } from "./gear-ui";
import { BAG } from "@/lib/bag";
import { DUNGEON_LOOT, GEAR, SETS, SLOTS, TIER, gearById, gearCombat, gearEffect, gearVariant, type Gear } from "@/lib/items";
import { GearArt } from "./gear-ui";
import { Art } from "./art";

const A = "#ffb21e";

/** Mochila: itens de uso (levados para a masmorra) e tudo o que você já tem. */
export function Backpack({ owned, gold, equipped }: { owned: Record<string, string>; gold: number; equipped: Record<string, { id: string } | null | undefined> }) {
  const [inv, setInv] = useState<Record<string, number>>({}), [msg, setMsg] = useState(""), [pending, start] = useTransition();
  const [view, setView] = useState<"meus" | "colecao" | "conjuntos">("meus"), [slot, setSlot] = useState<string>("todos"), [open, setOpen] = useState<Gear | null>(null);
  const router = useRouter();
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

      {/* Inventário */}
      <div className="mt-6 flex gap-1 rounded-xl bg-white/[.05] p-1" role="tablist">
        {([["meus", `Meus itens (${mine.length})`], ["colecao", `Coleção ${Math.round((mine.length / GEAR.length) * 100)}%`], ["conjuntos", "Conjuntos"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`flex-1 rounded-lg py-2 text-[12.5px] font-semibold ${view === k ? "bg-[#f5f5f7] text-black" : "text-white/65"}`}>{l}</button>))}
      </div>
      {view !== "conjuntos" && <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${slot === "todos" ? "border-[#ffb21e] bg-[#ffb21e] text-black" : "border-white/10 text-white/70"}`} onClick={() => setSlot("todos")}>Todos</button>
        {SLOTS.map((sl) => <button key={sl.slot} className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${slot === sl.slot ? "border-[#ffb21e] bg-[#ffb21e] text-black" : "border-white/10 text-white/70"}`} onClick={() => setSlot(sl.slot)}>{sl.label}</button>)}
      </div>}
      {view === "meus" && (mine.length === 0 ? <p className="mt-3 text-[13px] text-white/50">Nada ainda. Vença chefes ou compre na Loja.</p> : (
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {mine.filter((g) => slot === "todos" || g.slot === slot).map((g) => <Tile key={g.id} g={g} on={on.has(g.id)} onClick={() => setOpen(g)} />)}
        </div>))}
      {view === "colecao" && (
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {GEAR.filter((g) => slot === "todos" || g.slot === slot).map((g) => owned[g.id] ? <Tile key={g.id} g={g} on={on.has(g.id)} onClick={() => setOpen(g)} />
            : <div key={g.id} title={g.source === "conquista" ? g.how : "Cai das feras ou na loja"} className="grid place-items-center rounded-xl border border-dashed border-white/10 bg-black/30 p-2 text-center">
                <span className="grid h-[52px] w-[52px] place-items-center rounded-lg bg-white/[.03] text-xl text-white/20">?</span>
                <span className="mt-1 line-clamp-1 text-[10px] text-white/30">{TIER[g.tier].label}</span></div>)}
        </div>)}
      {view === "conjuntos" && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.entries(SETS).map(([f, st]) => { const pool = DUNGEON_LOOT[Number(f)] ?? [], have = pool.filter((id) => owned[id]).length, worn = pool.filter((id) => on.has(id)).length; return (
            <div key={f} className="rounded-xl border p-3" style={{ borderColor: worn >= 2 ? "#30d15866" : "rgba(255,255,255,.08)" }}>
              <div className="flex items-baseline justify-between"><b className="text-[13.5px]">{st.name}</b><span className="text-[11px] text-white/45">Andar {f} · {have}/{pool.length} peças · {worn} equipadas</span></div>
              <div className="mt-2 flex gap-1.5">{pool.map((id) => { const g = gearById(id)!; return owned[id] ? <button key={id} onClick={() => setOpen(g)} className="rounded-lg border" style={{ borderColor: on.has(id) ? A : "transparent" }}><GearArt item={g} size={40} /></button> : <span key={id} className="grid h-10 w-10 place-items-center rounded-lg bg-white/[.04] text-white/20">?</span>; })}</div>
              <p className="mt-2 text-[11.5px] text-white/60">2 peças: <StatChips c={{ hp: 0, atk: 0, def: 0, spd: 0, crit: 0, gold: 0, vamp: 0, thorns: 0, dodge: 0, regen: 0, ...st.two }} /></p>
              <p className="text-[11.5px] text-white/60">3 peças: <StatChips c={{ hp: 0, atk: 0, def: 0, spd: 0, crit: 0, gold: 0, vamp: 0, thorns: 0, dodge: 0, regen: 0, ...st.three }} /></p>
            </div>); })}
        </div>)}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""} accent={open ? TIER[open.tier].color : A}>
        {open && <div>
          <div className="flex items-center gap-4"><GearArt item={open} size={96} />
            <div><p className="text-[11px] font-bold tracking-[.2em]" style={{ color: TIER[open.tier].color }}>{TIER[open.tier].label.toUpperCase()} · {gearVariant(open).name.toUpperCase()}</p>
              <p className="text-[13px] text-white/60">{SLOTS.find((x) => x.slot === open.slot)?.label}</p>
              <p className="mt-1 text-[13.5px]">{gearEffect(open, 1)}</p><StatChips c={gearCombat(open, 1)} /></div></div>
          <p className="mt-4 text-[13px] italic text-white/60">{open.lore}</p>
          <button disabled={pending} className={`btn mt-4 w-full !min-h-11 ${on.has(open.id) ? "" : "btn-accent"}`}
            onClick={() => start(async () => { const e = await equipItem(open.slot, on.has(open.id) ? null : open.id); setMsg(e ?? (on.has(open.id) ? "Item guardado." : `${open.name} equipado!`)); if (!e) { setOpen(null); router.refresh(); } })}>
            {on.has(open.id) ? "Tirar" : "Equipar"}</button>
        </div>}
      </Sheet>
    </section>);
}

function Tile({ g, on, onClick }: { g: Gear; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} title={`${g.name} · ${TIER[g.tier].label} · ${gearVariant(g).name}`} className="relative grid place-items-center rounded-xl border bg-[#0c0c0f] p-2 text-center transition hover:-translate-y-0.5"
      style={{ borderColor: on ? A : TIER[g.tier].color + "44", boxShadow: g.tier === "lendario" ? `0 0 16px -6px ${TIER[g.tier].color}` : undefined }}>
      <GearArt item={g} size={52} />
      <span className="mt-1 line-clamp-1 text-[10.5px] text-white/70">{g.name}</span>
      <span className="text-[9.5px]" style={{ color: TIER[g.tier].color }}>{gearVariant(g).name}</span>
      {on && <span className="absolute right-1 top-1 rounded bg-[#ffb21e] px-1 text-[9px] font-bold text-black">EQUIP.</span>}
    </button>);
}
