"use client";
import { useMemo, useState, useTransition } from "react";
import { buyItem, equipItem } from "@/app/(app)/mascote-actions";
import { ZERO, diffCombat, gearById, gearVariant, gearCombat, gearEffect, GEAR, PRICE, SLOTS, TIER, buyable, type Equipped, type Gear, type Tier } from "@/lib/items";
import { ATTRS, type Attr } from "@/lib/game";
import { Sheet } from "@/components/kit";
import { GearArt, Glyph, StatChips } from "./gear-ui";

const A = "#ffb21e";
const RANK: Record<Tier, number> = { comum: 0, raro: 1, epico: 2, lendario: 3 };
type Sort = "preco" | "preco-desc" | "raridade" | "nome";

/** Loja do arsenal: vitrine em cards, filtros por espaço e raridade, busca, destaque do dia e detalhe com comparação. */
export function Shop({ owned, levels, gold, equipped, ready, onMsg }: { owned: Record<string, string>; levels: Record<string, number>; gold: number; equipped: Equipped; ready: boolean; onMsg: (m: string) => void }) {
  const [slot, setSlot] = useState<Attr | "todos">("todos"), [tier, setTier] = useState<Tier | "todos">("todos");
  const [q, setQ] = useState(""), [sort, setSort] = useState<Sort>("preco"), [afford, setAfford] = useState(false), [hide, setHide] = useState(true);
  const [open, setOpen] = useState<Gear | null>(null), [pending, start] = useTransition();
  const has = (id: string) => !!owned[id], lv = (id: string) => levels[id] ?? 1;
  const forSale = useMemo(() => GEAR.filter(buyable), []);
  const left = forSale.filter((x) => !has(x.id));
  // Destaque do dia: muda todo dia, sempre um item que você ainda não tem.
  const featured = useMemo(() => { if (!left.length) return null; const d = new Date(), k = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); return left[(k * 2654435761 >>> 0) % left.length]; }, [left]);
  const cheapest = left.reduce<Gear | null>((m, x) => (!m || PRICE[x.tier] < PRICE[m.tier] ? x : m), null);

  const list = forSale.filter((x) => (slot === "todos" || x.slot === slot) && (tier === "todos" || x.tier === tier) && (!afford || gold >= PRICE[x.tier]) && (!hide || !has(x.id))
    && (!q.trim() || (x.name + " " + x.lore + " " + gearEffect(x, 1)).toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => sort === "nome" ? a.name.localeCompare(b.name) : sort === "raridade" ? RANK[b.tier] - RANK[a.tier] || PRICE[a.tier] - PRICE[b.tier] : (sort === "preco-desc" ? -1 : 1) * (PRICE[a.tier] - PRICE[b.tier]) || a.name.localeCompare(b.name));

  const buy = (x: Gear, equip = false) => start(async () => {
    const e = await buyItem(x.id); if (e) return onMsg(e);
    if (equip) { const e2 = await equipItem(x.slot, x.id); if (e2) return onMsg(e2); }
    onMsg(`${x.name} ${equip ? "comprado e equipado" : "comprado"}!`); setOpen(null);
  });
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${on ? "border-[#ffb21e] bg-[#ffb21e] text-black" : "border-white/10 bg-white/[.04] text-white/70 hover:bg-white/[.08]"}`;

  const Card = ({ x }: { x: Gear }) => {
    const c = TIER[x.tier].color, mine = has(x.id), can = gold >= PRICE[x.tier], on = equipped[x.slot]?.id === x.id;
    return (
      <button onClick={() => setOpen(x)} className="group relative flex flex-col overflow-hidden rounded-[16px] border bg-[#0c0c0f] p-3 text-left transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2"
        style={{ borderColor: c + (x.tier === "lendario" ? "88" : "33"), boxShadow: x.tier === "lendario" ? `0 0 24px -10px ${c}` : undefined }}>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28" style={{ background: `radial-gradient(60% 80% at 50% 0%, ${c}26, transparent 70%)` }} />
        <span className="relative mx-auto"><GearArt item={x} size={84} /></span>
        <span className="relative mt-2 text-[10px] font-bold tracking-[.18em]" style={{ color: c }}>{TIER[x.tier].label.toUpperCase()} <span className="text-white/40">· {gearVariant(x).name.toUpperCase()}</span></span>
        <span className="relative text-[14px] font-semibold leading-tight">{x.name}</span>
        <span className="relative mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-white/55">{gearEffect(x, 1)}</span>
        <span className="relative mt-auto pt-2.5">
          {mine ? <span className="block rounded-full bg-white/[.06] py-1.5 text-center text-[12px] text-white/60">{on ? "✓ Equipado" : "✓ No arsenal"}</span>
            : <span className={`block rounded-full py-1.5 text-center text-[12.5px] font-bold ${can ? "bg-[#ffb21e] text-black" : "bg-white/[.05] text-white/45"}`}>◉ {PRICE[x.tier]}{!can && <span className="font-normal"> · faltam {PRICE[x.tier] - gold}</span>}</span>}
        </span>
      </button>);
  };

  const cur = open ? (equipped[open.slot]?.id ? gearById(equipped[open.slot]!.id) : null) : null;
  return (
    <div className="mt-4">
      {/* Carteira */}
      <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[#ffb21e33] bg-[linear-gradient(135deg,#ffb21e14,transparent)] p-3">
        <div><p className="text-[11px] text-white/50">Seu ouro</p><p className="text-2xl font-bold" style={{ color: A }}>◉ {gold.toLocaleString("pt-BR")}</p></div>
        <p className="max-w-[55%] text-right text-[11.5px] leading-snug text-white/55">{left.length === 0 ? "Você tem todos os itens da loja." : cheapest && gold < PRICE[cheapest.tier] ? `Faltam ◉ ${PRICE[cheapest.tier] - gold} para o próximo item. Masmorras e treinos rendem ouro.` : `${left.length} itens que você ainda não tem.`}</p>
      </div>

      {/* Destaque do dia */}
      {featured && (
        <button onClick={() => setOpen(featured)} className="mt-3 flex w-full items-center gap-3 overflow-hidden rounded-[16px] border p-3 text-left" style={{ borderColor: TIER[featured.tier].color + "55", background: `linear-gradient(100deg, ${TIER[featured.tier].color}1f, transparent 60%)` }}>
          <GearArt item={featured} size={64} />
          <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold tracking-[.25em]" style={{ color: TIER[featured.tier].color }}>DESTAQUE DO DIA</span>
            <span className="block truncate text-[15px] font-semibold">{featured.name}</span><span className="block truncate text-[12px] text-white/55">{gearEffect(featured, 1)}</span></span>
          <span className="shrink-0 rounded-full bg-[#ffb21e] px-3 py-1.5 text-[12px] font-bold text-black">◉ {PRICE[featured.tier]}</span>
        </button>)}

      {/* Busca e filtros */}
      <div className="mt-4 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar item ou efeito…" aria-label="Buscar na loja" className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/[.04] px-4 py-2 text-[13px] outline-none focus:border-[#ffb21e88]" />
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar" className="rounded-full border border-white/10 bg-[#141418] px-3 text-[12px]">
          <option value="preco">Mais barato</option><option value="preco-desc">Mais caro</option><option value="raridade">Raridade</option><option value="nome">Nome</option>
        </select>
      </div>
      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button className={chip(slot === "todos")} onClick={() => setSlot("todos")}>Todos</button>
        {SLOTS.map((s) => <button key={s.slot} className={`${chip(slot === s.slot)} flex items-center gap-1.5`} onClick={() => setSlot(s.slot)}><Glyph slot={s.slot} color={slot === s.slot ? "#000" : A} size={14} />{s.label}</button>)}
      </div>
      <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button className={chip(tier === "todos")} onClick={() => setTier("todos")}>Todas</button>
        {(Object.keys(TIER) as Tier[]).map((t) => <button key={t} className={chip(tier === t)} style={tier === t ? undefined : { color: TIER[t].color }} onClick={() => setTier(t)}>{TIER[t].label} · ◉{PRICE[t]}</button>)}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-white/65">
        <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#ffb21e]" checked={afford} onChange={(e) => setAfford(e.target.checked)} /> Só o que dá pra comprar</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#ffb21e]" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Esconder os que já tenho</label>
        <span className="ml-auto text-white/40">{list.length} {list.length === 1 ? "item" : "itens"}</span>
      </div>

      {/* Vitrine */}
      {list.length === 0 ? <div className="mt-6 rounded-[16px] border border-dashed border-white/10 p-6 text-center text-[13px] text-white/50">Nada com esses filtros.<button className="ml-1 underline" onClick={() => { setSlot("todos"); setTier("todos"); setQ(""); setAfford(false); }}>Limpar filtros</button></div>
        : <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">{list.map((x) => <Card key={x.id} x={x} />)}</div>}
      <p className="mt-4 text-[12px] text-white/40">Itens de conquista não se compram: só se ganham. Os da loja também podem cair das feras.</p>

      {/* Detalhe */}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""} accent={open ? TIER[open.tier].color : A}>
        {open && (() => { const c = TIER[open.tier].color, mine = has(open.id), can = gold >= PRICE[open.tier], l = mine ? lv(open.id) : 1;
          const d = diffCombat(gearCombat(open, l), cur ? gearCombat(cur, lv(cur.id)) : ZERO);
          return <div>
            <div className="flex items-center gap-4"><GearArt item={open} size={104} />
              <div><p className="text-[11px] font-bold tracking-[.2em]" style={{ color: c }}>{TIER[open.tier].label.toUpperCase()}</p>
                <p className="text-[13px] text-white/60">{SLOTS.find((s) => s.slot === open.slot)?.label} · {ATTRS[open.slot].label}</p>
                <p className="mt-1 text-[14px]">{gearEffect(open, l)}</p><StatChips c={gearCombat(open, l)} /></div></div>
            <p className="mt-4 text-[13px] italic leading-relaxed text-white/60">{open.lore}</p>
            <div className="mt-4 rounded-[12px] bg-white/[.04] p-3 text-[12.5px]">
              {equipped[open.slot]?.id === open.id ? <span style={{ color: A }}>Equipado agora.</span>
                : <>Comparado {cur ? <>com <b>{cur.name}</b> (usando agora)</> : "a nada equipado neste espaço"}: <StatChips c={d} delta /></>}
            </div>
            {mine ? <p className="mt-4 text-center text-[13px] text-white/55">Já está no seu arsenal. Equipe na aba Equipar.</p>
              : <div className="mt-4 grid grid-cols-2 gap-2">
                  <button disabled={pending || !ready || !can} className="btn !min-h-11 disabled:opacity-40" onClick={() => buy(open)}>Comprar · ◉ {PRICE[open.tier]}</button>
                  <button disabled={pending || !ready || !can} className="btn btn-accent !min-h-11 disabled:opacity-40" onClick={() => buy(open, true)}>Comprar e equipar</button>
                  {!can && <p className="col-span-2 text-center text-[12px] text-white/50">Faltam ◉ {PRICE[open.tier] - gold}.</p>}
                </div>}
          </div>; })()}
      </Sheet>
    </div>);
}
