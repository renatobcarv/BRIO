"use client";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import { craftMap, getAtlas } from "@/app/(app)/mascote-actions";
import { MAP_MODS, ORBS, mapQuantity, type Atlas, type OrbKey } from "@/lib/atlas";
import { MAP_BASE } from "@/lib/dungeon";
import { Art } from "./art";

const RC = { normal: "#c7c7cc", magico: "#64d2ff", raro: "#ffd60a" } as const;
const RL = { normal: "Normal", magico: "Mágico", raro: "Raro" } as const;

/** Atlas de mapas: o farm. Rode mapas, o chefe derruba mais mapas e orbes; use orbes para deixar o mapa mais perigoso e rico. */
export function AtlasPanel({ best, busy, left, onRun }: { best: number; busy: boolean; left: number; onRun: (id: number, mapId: string) => void }) {
  const [at, setAt] = useState<Atlas | null>(null), [sel, setSel] = useState<string | null>(null), [msg, setMsg] = useState(""), [pending, start] = useTransition();
  const load = () => { getAtlas().then((a) => { setAt(a); setSel((s) => s ?? a.maps[0]?.id ?? null); }).catch(() => {}); };
  useEffect(load, []);
  if (!at) return null;
  const open = best >= 3, maps = [...at.maps].sort((a, b) => b.tier - a.tier || mapQuantity(b) - mapQuantity(a)), m = at.maps.find((x) => x.id === sel) ?? null;
  return (
    <div className="relative isolate mt-4 overflow-hidden rounded-2xl border border-[#bf5af244] bg-[radial-gradient(120%_100%_at_100%_0%,#2a1640,#0c0b0e_60%)] p-4">
      <Art src="/cards/atlas/fundo.webp" className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-bold tracking-[.3em] text-[#d8b4fe]">🗺️ ATLAS DE MAPAS · O FARM</p>
          <p className="mt-1 font-display text-2xl">Rode mapas, ganhe mapas</p>
          <p className="max-w-xl text-[12px] text-white/55">Cada mapa é um item com tier e modificadores. O guardião do mapa derruba mais mapas (às vezes de tier acima) e orbes. Use orbes para deixar o mapa mais perigoso e mais rico. Mapa usado some.</p></div>
        <div className="text-right text-[12px] text-white/60"><p>Maior tier: <b className="text-white">{at.best}</b> · mapas rodados: {at.done}</p>
          <p className="mt-1 flex justify-end gap-2">{(Object.keys(ORBS) as OrbKey[]).map((k) => <span key={k} title={ORBS[k].desc} className="flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5"><Art src={`/cards/atlas/orbe-${k}.webp`} className="h-5 w-5 object-contain" fallback={ORBS[k].icon} /> {at.orbs[k] ?? 0}</span>)}</p></div>
      </div>
      {!open ? <p className="mt-4 text-[13px] text-white/50">O Atlas abre depois que você vence o andar 3.</p> : (
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_320px]">
          <div>
            <p className="text-[10px] font-bold tracking-[.25em] text-white/45">SEUS MAPAS ({at.maps.length}/40)</p>
            {maps.length === 0 ? <p className="mt-2 text-[13px] text-white/50">Sem mapas. Eles caem dos guardiões dos mapas; se acabar, o Abismo e os chefes dos andares também dão Prata para recomeçar.</p> : (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                {maps.map((x) => (
                  <motion.button layout key={x.id} onClick={() => setSel(x.id)} className="relative aspect-[3/4] rounded-xl border p-1.5 text-center transition hover:-translate-y-0.5"
                    style={{ borderColor: sel === x.id ? "#fff" : RC[x.rarity] + "77", background: `linear-gradient(160deg, ${RC[x.rarity]}22, #0c0b0e 70%)`, boxShadow: x.rarity === "raro" ? `0 0 18px -8px ${RC.raro}` : undefined }}>
                    <Art src={`/cards/atlas/mapa-${x.rarity}.webp`} className="mx-auto h-12 w-12 object-contain" fallback={<span className="block text-2xl">🗺️</span>} />
                    <span className="block font-display text-xl leading-none" style={{ color: RC[x.rarity] }}>T{x.tier}</span>
                    <span className="block text-[9.5px] text-white/55">{RL[x.rarity]}</span>
                    {x.mods.length > 0 && <span className="block text-[9.5px] font-bold text-[#d8b4fe]">+{mapQuantity(x)}%</span>}
                  </motion.button>))}
              </div>)}
          </div>
          {m && (
            <div className="rounded-xl border p-3" style={{ borderColor: RC[m.rarity] + "66", background: "#0c0b0ecc" }}>
              <p className="font-display text-xl" style={{ color: RC[m.rarity] }}>Mapa · Tier {m.tier}</p>
              <p className="text-[11px] text-white/50">{RL[m.rarity]} · saque +{mapQuantity(m)}%</p>
              <ul className="mt-2 space-y-1 text-[12.5px]">{m.mods.length ? m.mods.map((k) => <li key={k} className="text-[#d8b4fe]">• {MAP_MODS.find((x) => x.key === k)?.text}</li>) : <li className="text-white/40">Sem modificadores.</li>}</ul>
              <p className="mt-3 text-[10px] font-bold tracking-[.2em] text-white/45">CRAFT</p>
              <div className="mt-1 grid gap-1.5">
                {(Object.keys(ORBS) as OrbKey[]).map((k) => (
                  <button key={k} disabled={pending || !(at.orbs[k] > 0)} onClick={() => start(async () => { const e = await craftMap(m.id, k); setMsg(e ?? `${ORBS[k].name} usado!`); load(); })}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-left text-[12px] disabled:opacity-35">
                    <Art src={`/cards/atlas/orbe-${k}.webp`} className="h-8 w-8 object-contain" fallback={<span>{ORBS[k].icon}</span>} /><span className="flex-1"><b>{ORBS[k].name}</b><span className="block text-[10.5px] text-white/50">{ORBS[k].desc}</span></span><span>×{at.orbs[k] ?? 0}</span></button>))}
              </div>
              {msg && <p className="mt-2 text-[12px] text-[#d8b4fe]">{msg}</p>}
              <button disabled={busy || left <= 0} onClick={() => onRun(MAP_BASE + m.tier, m.id)} className="mt-3 w-full rounded-xl py-2.5 text-[14px] font-bold text-black disabled:opacity-40" style={{ background: RC[m.rarity] }}>Rodar mapa (consome)</button>
            </div>)}
        </div>)}
    </div>);
}
