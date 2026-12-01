"use client";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { buyItem, equipItem, upgradeItem } from "@/app/(app)/mascote-actions";
import { CreaturePortrait } from "@/components/body/creature-portrait";
import { COMBAT_LABEL, ZERO, diffCombat, equippedCombat, gearCombat, gearEffect, type Combat, GEAR, ITEM_CAP, MAX_LEVEL, PRICE, SLOTS, TIER, buyable, gearById, gearPct, upgradeCost, type Equipped, type Gear } from "@/lib/items";
import { ATTRS, type Attr } from "@/lib/game";
import { Sheet } from "@/components/kit";
import { PetPortrait } from "./portrait";
import { STAGES } from "@/lib/pet";
import { ALL, type BeastId } from "@/lib/bestiary";

const A = "#ffb21e";
/** Símbolo simples de cada espaço (SVG próprio, preto e âmbar). */
const GLYPH: Record<Attr, string> = {
  forca: "M6 4l3 8-3 8M12 3v18M18 4l-3 8 3 8", vigor: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  sabedoria: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", servico: "M7 21c-2 0-3-2-2-4l2-5h4l-1 5c0 2-1 4-3 4zM15 15c-2 0-3-2-2-4l2-5h4l-1 5c0 2-1 4-3 4z",
  disciplina: "M4 8c3 3 13 3 16 0M12 11v5m-3 0h6l-3 5z", ordem: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
};
function Glyph({ slot, color, size = 26 }: { slot: Attr; color: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={GLYPH[slot]} /></svg>;
}

function GearArt({ item, size = 56 }: { item: Gear; size?: number }) {
  // Ícone ainda não criado: mostra o símbolo da categoria na cor da raridade (o onError do servidor não dispara, então confere no navegador).
  const [missing, setMissing] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { const im = ref.current; if (im && im.complete && im.naturalWidth === 0) setMissing(true); }, []);
  return (
    <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-lg border bg-[#101014]"
      style={{ width: size, height: size, borderColor: TIER[item.tier].color + "55" }}>
      {missing ? <Glyph slot={item.slot} color={TIER[item.tier].color} size={Math.round(size * 0.5)} />
        : <Image ref={ref} src={`/cards/itens/${item.id}.webp`} width={size} height={size} alt="" unoptimized onError={() => setMissing(true)}
          className="h-full w-full object-contain mix-blend-screen" />}
    </span>
  );
}

type Props = { owned: Record<string, string>; levels: Record<string, number>; gold: number; drops: { date: string; beast: BeastId; item: string; dup: boolean }[]; kills: number;
  equipped: Equipped; trophies: { id: BeastId; won: number }[]; ready: boolean; petName: string;
  /** Mascote e atributos para mostrar o efeito real dos itens. */
  pet?: { species: string; stage: number } | null; base?: { maxHp: number; atk: number; def: number; spd: number; crit: number } | null };
type St = { maxHp: number; atk: number; def: number; spd: number; crit: number };
const withGear = (b: St, g: Combat): St => ({ maxHp: b.maxHp + g.hp, atk: b.atk + g.atk, def: b.def + g.def, spd: b.spd + g.spd, crit: Math.min(0.6, b.crit + g.crit / 100) });
const STAT_ROWS: [keyof St, string, (v: number) => string][] = [["maxHp", "Vida", (v) => String(v)], ["atk", "Ataque", (v) => String(v)], ["def", "Defesa", (v) => String(v)], ["spd", "Veloc.", (v) => String(v)], ["crit", "Crít.", (v) => `${Math.round(v * 100)}%`]];
/** Chips dos atributos de combate de um item. */
function StatChips({ c, delta = false }: { c: Combat; delta?: boolean }) {
  return <span className="flex flex-wrap gap-1 mt-1">{(Object.keys(c) as (keyof Combat)[]).filter((k) => c[k]).map((k) => (
    <span key={k} className="rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ background: delta ? (c[k] > 0 ? "#30d15822" : "#ff453a22") : "rgba(255,255,255,.07)", color: delta ? (c[k] > 0 ? "#30d158" : "#ff8a80") : "#fff" }}>
      {c[k] > 0 ? "+" : ""}{c[k]}{COMBAT_LABEL[k].unit} {COMBAT_LABEL[k].short}</span>))}</span>;
}
const Coin = ({ v }: { v: number }) => <span className="font-semibold" style={{ color: A }}>◉ {v.toLocaleString("pt-BR")}</span>;

export function Arsenal({ owned, levels, gold, drops, kills, equipped, trophies, ready, petName, pet, base }: Props) {
  const gearNow = equippedCombat(equipped, levels), now = base ? withGear(base, gearNow) : null;
  const [slot, setSlot] = useState<Attr | null>(null), [tab, setTab] = useState<"equipar" | "loja" | "evoluir">("equipar");
  const [msg, setMsg] = useState(""), [pending, start] = useTransition();
  const [shopSlot, setShopSlot] = useState<Attr | "todos">("todos"), [shopTier, setShopTier] = useState<keyof typeof TIER | "todos">("todos");
  const [onlyAfford, setOnlyAfford] = useState(false), [hideOwned, setHideOwned] = useState(true);
  const has = (id: string) => !!owned[id], lv = (id: string) => levels[id] ?? 1;
  const run = (f: () => Promise<string | null>, ok = "") => start(async () => { const e = await f(); setMsg(e ?? ok); if (!e) setSlot(null); });
  const Row = ({ x, children }: { x: Gear; children?: React.ReactNode }) => { const c = TIER[x.tier].color, mine = has(x.id);
    return (
      <li className="flex items-center gap-2 rounded-[14px] p-2.5 border sm:gap-3 sm:p-3" style={{ borderColor: equipped[x.slot]?.id === x.id ? c : "rgba(255,255,255,.07)", opacity: mine || tab === "loja" ? 1 : 0.7 }}>
        <span className="relative shrink-0"><GearArt item={x} />
          {mine && lv(x.id) > 1 && <b className="absolute -bottom-1 -right-1 text-[9px] rounded-full px-1 bg-black border" style={{ borderColor: A, color: A }}>N{lv(x.id)}</b>}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14px] font-semibold leading-tight">{x.name}</span>
          <span className="block text-[11px]" style={{ color: c }}>{TIER[x.tier].label} · {ATTRS[x.slot].label} · +{gearPct(x, mine ? lv(x.id) : 1)}% XP</span>
          <span className="block text-[12px] text-white/70 leading-snug">{gearEffect(x, mine ? lv(x.id) : 1)}</span>
          <StatChips c={gearCombat(x, mine ? lv(x.id) : 1)} />
          {/* Comparação com o que está equipado neste espaço */}
          {(() => { const curId = equipped[x.slot]?.id; if (curId === x.id) return <span className="block text-[11px] mt-1" style={{ color: A }}>Equipado agora</span>;
            const cur = curId ? gearById(curId) : null, d = diffCombat(gearCombat(x, mine ? lv(x.id) : 1), cur ? gearCombat(cur, lv(cur.id)) : ZERO);
            return <span className="block text-[11px] text-white/45 mt-1">Se equipar{cur ? ` no lugar de ${cur.name}` : ""}: <StatChips c={d} delta /></span>; })()}
          <span className="block text-[11.5px] text-white/40 leading-snug mt-1">{mine ? x.lore : x.source === "conquista" ? `🔒 ${x.how}` : "Cai das feras · ou compre na loja"}</span>
        </span>{children}
      </li>); };
  return (
    <section id="arsenal" className="hunt-card p-5 mt-6 scroll-mt-20">
      <div className="flex items-end justify-between gap-3">
        <div><p className="label">Arsenal de {petName}</p><p className="font-display text-2xl mt-1">Equipamento</p></div>
        <div className="text-right"><p className="text-[22px] leading-none"><Coin v={gold} /></p><p className="text-[11px] text-white/45 mt-1">Ouro · {Object.keys(owned).length}/{GEAR.length} itens</p></div>
      </div>
      <p className="text-[12.5px] text-white/55 mt-1">Cada treino da campanha derrota a fera da semana, rende Ouro e pode deixar um item (chance maior em feras fortes e chefes). Bônus só no atributo do item, a partir do dia em que equipa; extra total limitado a {Math.round(ITEM_CAP * 100)}%.</p>
      {pet && base && now && <div className="mt-4 grid grid-cols-[96px_1fr] gap-4 items-center rounded-[16px] border border-white/10 bg-black/30 p-3">
        <PetPortrait species={pet.species} stage={STAGES[pet.stage]} size={96} />
        <div><p className="text-[12px] text-white/55">{petName} com o equipamento atual</p>
          <div className="grid grid-cols-5 gap-1 mt-1 text-center">{STAT_ROWS.map(([k, l, f]) => { const d = now[k] - base[k]; return (
            <div key={k} className="rounded-[8px] bg-white/[.05] py-1.5"><b className="block text-[14px]">{f(now[k])}</b><span className="block text-[9.5px] text-white/50">{l}</span>{d > 0 && <span className="block text-[9.5px]" style={{ color: "#30d158" }}>+{f(d)}</span>}</div>); })}</div>
          <p className="text-[11px] text-white/45 mt-1">Em verde, o que os itens somam aos atributos da fase.{gearNow.gold ? ` +${gearNow.gold}% de Ouro nas masmorras.` : ""}</p></div>
      </div>}
      {!ready && <p className="text-[13px] mt-3" style={{ color: A }}>Para equipar, comprar e evoluir, rode o SQL <b>20261127000000_itens.sql</b> no Supabase.</p>}

      <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-white/[.05] mt-4" role="tablist">
        {(["equipar", "loja", "evoluir"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setMsg(""); }} className={`rounded-[9px] py-2 text-[13px] font-semibold capitalize ${tab === t ? "bg-[#f5f5f7] text-black" : "text-white/65"}`}>{t}</button>)}
      </div>
      {msg && <p className="text-sm mt-3" style={{ color: A }}>{msg}</p>}

      {tab === "equipar" && <>
        <div className="grid grid-cols-3 gap-2 mt-4">
          {SLOTS.map(({ slot: s, label }) => {
            const it = equipped[s] ? gearById(equipped[s]!.id) : undefined, c = it ? TIER[it.tier].color : "rgba(255,255,255,.25)";
            const avail = GEAR.filter((x) => x.slot === s && has(x.id)).length;
            return (
              <button key={s} onClick={() => setSlot(s)} className="rounded-[14px] p-3 text-center border" style={{ borderColor: it ? c + "66" : "rgba(255,255,255,.07)", background: it ? `radial-gradient(90% 80% at 50% 20%, ${c}22, #0b0b0d 75%)` : "rgba(255,255,255,.03)" }}>
                <span className="mx-auto grid size-14 place-items-center">
                  {it ? <GearArt item={it} /> : <span className="grid size-11 place-items-center rounded-full bg-white/[.04]"><Glyph slot={s} color="rgba(255,255,255,.35)" /></span>}
                </span>
                <span className="block text-[10px] text-white/45 mt-1.5">{label} · {ATTRS[s].label}</span>
                <span className="block text-[12px] font-semibold leading-tight mt-0.5 line-clamp-2">{it ? it.name : avail ? `${avail} disponível` : "Vazio"}</span>
                {it && <span className="block text-[10.5px]" style={{ color: A }}>+{gearPct(it, lv(it.id))}% XP</span>}
              </button>);
          })}
        </div>
        <div className="mt-6"><p className="label">Saques recentes</p>
          {drops.length === 0 ? <p className="text-[13px] text-white/50 mt-2">{kills ? `${kills} abates até agora, nenhum item ainda. Feras mais fortes e chefes deixam mais.` : "Cumpra um treino da campanha para a primeira caçada."}</p> : (
            <ul className="mt-2 divide-y divide-white/[.06]">{drops.map((d, i) => { const it = gearById(d.item)!; return (
              <li key={i} className="flex items-center gap-3 py-2 text-[13px]"><span className="font-mono text-[11px] text-white/40 w-11">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
                <GearArt item={it} size={36} />
                <span className="flex-1 min-w-0 truncate">{ALL(d.beast).name} deixou <b style={{ color: TIER[it.tier].color }}>{it.name}</b></span>
                {d.dup && <span className="text-[11px] text-white/45">repetido → <Coin v={Math.round(PRICE[it.tier] / 3)} /></span>}</li>); })}</ul>)}
        </div>
        <div className="mt-6"><p className="label">Troféus de caça</p>
          {trophies.length === 0 ? <p className="text-[13px] text-white/50 mt-2">Vença a fera da semana no Treino para ganhar o primeiro troféu.</p> : (
            <div className="flex gap-2 overflow-x-auto pb-1 mt-2">{trophies.map((t) => (
              <div key={t.id} className="shrink-0 w-[92px] text-center rounded-[12px] p-2 bg-white/[.03] border border-white/[.06]">
                <div className="mx-auto h-14 w-14"><CreaturePortrait id={t.id} className="w-full h-full" /></div><p className="text-[10.5px] font-semibold mt-1">×{t.won}</p></div>))}</div>)}
        </div>
      </>}

      {tab === "loja" && (() => {
        const list = GEAR.filter(buyable).filter((x) => (shopSlot === "todos" || x.slot === shopSlot) && (shopTier === "todos" || x.tier === shopTier) && (!onlyAfford || gold >= PRICE[x.tier]) && (!hideOwned || !has(x.id)))
          .sort((a, b) => PRICE[a.tier] - PRICE[b.tier] || a.name.localeCompare(b.name));
        const groups = SLOTS.map((sl) => ({ ...sl, items: list.filter((x) => x.slot === sl.slot) })).filter((g) => g.items.length);
        const chip = (on: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${on ? "border-[#ffb21e] bg-[#ffb21e] text-black" : "border-white/10 bg-white/[.04] text-white/70"}`;
        return <div className="mt-4">
          <p className="text-[11px] font-bold tracking-[.2em] text-white/40">EQUIPAMENTO</p>
          <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <button className={chip(shopSlot === "todos")} onClick={() => setShopSlot("todos")}>Todos</button>
            {SLOTS.map((sl) => <button key={sl.slot} className={chip(shopSlot === sl.slot)} onClick={() => setShopSlot(sl.slot)}>{sl.label}</button>)}
          </div>
          <p className="mt-3 text-[11px] font-bold tracking-[.2em] text-white/40">RARIDADE</p>
          <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <button className={chip(shopTier === "todos")} onClick={() => setShopTier("todos")}>Todas</button>
            {(Object.keys(TIER) as (keyof typeof TIER)[]).map((t) => <button key={t} className={chip(shopTier === t)} style={shopTier === t ? undefined : { color: TIER[t].color }} onClick={() => setShopTier(t)}>{TIER[t].label} · ◉{PRICE[t]}</button>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-white/70">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyAfford} onChange={(e) => setOnlyAfford(e.target.checked)} /> Só o que dá pra comprar</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={hideOwned} onChange={(e) => setHideOwned(e.target.checked)} /> Esconder os que já tenho</label>
          </div>
          {groups.length === 0 && <p className="mt-6 text-center text-[13px] text-white/50">Nada com esses filtros.</p>}
          {groups.map((g) => <div key={g.slot} className="mt-5">
            <div className="flex items-center gap-2"><Glyph slot={g.slot} color={A} size={18} /><p className="font-display text-lg">{g.label}</p><span className="text-[11px] text-white/40">{ATTRS[g.slot].label} · {g.items.length}</span>
              {equipped[g.slot] && <span className="ml-auto truncate text-[11px] text-white/45">Usando: {gearById(equipped[g.slot]!.id)?.name}</span>}</div>
            <ul className="grid gap-2 mt-2">{g.items.map((x) => <Row key={x.id} x={x}>
              {has(x.id) ? <span className="text-[12px] text-white/45">Já é seu</span>
                : <button disabled={pending || !ready || gold < PRICE[x.tier]} className="btn btn-accent !min-h-9 !px-3 text-[12px] disabled:opacity-40" onClick={() => run(() => buyItem(x.id), `${x.name} comprado!`)}>◉ {PRICE[x.tier]}</button>}
            </Row>)}</ul>
          </div>)}
          <p className="mt-4 text-[12px] text-white/45">Itens de conquista não se compram: só se ganham.</p>
        </div>; })()}

      {tab === "evoluir" && <ul className="grid gap-2 mt-4">
        {GEAR.filter((x) => has(x.id)).length === 0 && <p className="text-[13px] text-white/50">Ganhe ou compre um item para poder evoluí-lo.</p>}
        {GEAR.filter((x) => has(x.id)).map((x) => { const l = lv(x.id), cost = upgradeCost(x, l); return <Row key={x.id} x={x}>
          {l >= MAX_LEVEL ? <span className="text-[12px]" style={{ color: A }}>Nível máx.</span>
            : <button disabled={pending || !ready || gold < cost} className="btn !min-h-9 !px-3 text-[12px] disabled:opacity-40" onClick={() => run(() => upgradeItem(x.id), `${x.name} subiu para o nível ${l + 1}!`)}>N{l}→{l + 1} · ◉ {cost}</button>}
        </Row>; })}
      </ul>}

      <Sheet accent={A} open={!!slot} onClose={() => setSlot(null)} title={slot ? `${SLOTS.find((x) => x.slot === slot)!.label} · ${ATTRS[slot].label}` : ""}>
        {slot && <ul className="grid gap-2">{GEAR.filter((x) => x.slot === slot).map((x) => { const on = equipped[slot]?.id === x.id; return <Row key={x.id} x={x}>
          {has(x.id) && <button disabled={pending || !ready} className={`btn !min-h-9 !px-3 text-[12px] ${on ? "" : "btn-accent"}`} onClick={() => run(() => equipItem(slot, on ? null : x.id))}>{on ? "Tirar" : "Equipar"}</button>}
        </Row>; })}</ul>}
      </Sheet>
    </section>
  );
}
