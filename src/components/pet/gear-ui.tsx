"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { COMBAT_LABEL, TIER, type Combat, type Gear } from "@/lib/items";
import type { Attr } from "@/lib/game";

/** Peças visuais dos itens, usadas no Arsenal e na Loja. */
const GLYPH: Record<Attr, string> = {
  forca: "M6 4l3 8-3 8M12 3v18M18 4l-3 8 3 8", vigor: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  sabedoria: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", servico: "M7 21c-2 0-3-2-2-4l2-5h4l-1 5c0 2-1 4-3 4zM15 15c-2 0-3-2-2-4l2-5h4l-1 5c0 2-1 4-3 4z",
  disciplina: "M4 8c3 3 13 3 16 0M12 11v5m-3 0h6l-3 5z", ordem: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
};
export function Glyph({ slot, color, size = 26 }: { slot: Attr; color: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={GLYPH[slot]} /></svg>;
}

export function GearArt({ item, size = 56 }: { item: Gear; size?: number }) {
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

/** Chips dos atributos de combate de um item. */
export function StatChips({ c, delta = false }: { c: Combat; delta?: boolean }) {
  return <span className="flex flex-wrap gap-1 mt-1">{(Object.keys(c) as (keyof Combat)[]).filter((k) => c[k]).map((k) => (
    <span key={k} className="rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ background: delta ? (c[k] > 0 ? "#30d15822" : "#ff453a22") : "rgba(255,255,255,.07)", color: delta ? (c[k] > 0 ? "#30d158" : "#ff8a80") : "#fff" }}>
      {c[k] > 0 ? "+" : ""}{c[k]}{COMBAT_LABEL[k].unit} {COMBAT_LABEL[k].short}</span>))}</span>;
}
