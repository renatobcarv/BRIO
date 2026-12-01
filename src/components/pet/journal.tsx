"use client";
import { useEffect, useState } from "react";
import { getJournal, type Journal } from "@/app/(app)/mascote-actions";
import { EVENTS, LORE, type EventKind } from "@/lib/combat";
import { DUNGEONS } from "@/lib/dungeon";

const A = "#ffb21e";

/** Diário de descobertas: inscrições lidas por andar, eventos vividos e a história do explorador. */
export function DiscoveryJournal({ best }: { best: number }) {
  const [j, setJ] = useState<Journal | null>(null), [open, setOpen] = useState(false);
  useEffect(() => { getJournal().then(setJ).catch(() => {}); }, []);
  if (!j) return null;
  const total = Object.values(LORE).reduce((n, l) => n + l.length, 0);
  const ex = j.explorador;
  const story = ex.ajudou === null ? "Você ainda não cruzou com ninguém nas profundezas."
    : ex.voltou ? `Você ajudou um explorador ferido no andar ${ex.ajudou}. Mais fundo, ele retribuiu. Algumas dívidas se pagam.`
    : `Você ajudou um explorador ferido no andar ${ex.ajudou}. Ele prometeu não esquecer. Desça mais e talvez o encontre.`;
  return (
    <div className="relative mt-4 rounded-[12px] border border-white/10 bg-white/[.03]">
      <button className="flex w-full items-center justify-between gap-3 p-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><span className="block text-[13px] font-semibold">📖 Diário de descobertas</span><span className="text-[11px] text-white/50">{j.lore.length}/{total} inscrições · {Object.values(j.kinds).reduce((a, b) => a + b, 0)} eventos vividos</span></span>
        <span className="text-white/40">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="space-y-4 border-t border-white/10 p-3">
          <div className="rounded-[10px] bg-[#ffb21e10] p-3">
            <p className="text-[10px] font-bold tracking-[.3em]" style={{ color: A }}>🧭 O EXPLORADOR</p>
            <p className="mt-1 text-[13px] leading-relaxed text-white/80">{story}</p>
          </div>
          <div className="space-y-2">
            {DUNGEONS.map((d) => {
              const lines = LORE[d.id] ?? [], seen = d.id <= best + 1;
              return (
                <div key={d.id}>
                  <p className="text-[11px] font-bold text-white/60">Andar {d.id} · {seen ? d.name : "???"}</p>
                  {lines.map((t, i) => j.lore.includes(`${d.id}:${i}`)
                    ? <p key={i} className="mt-1 border-l-2 pl-2 text-[13px] italic text-white/80" style={{ borderColor: A }}>{t}</p>
                    : <p key={i} className="mt-1 border-l-2 border-white/10 pl-2 text-[12px] text-white/30">Inscrição ainda não encontrada.</p>)}
                </div>);
            })}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(EVENTS) as EventKind[]).map((k) => (
              <span key={k} className={`rounded-full px-2 py-1 text-[11px] ${j.kinds[k] ? "bg-white/10" : "bg-white/[.03] text-white/30"}`}>{j.kinds[k] ? EVENTS[k].icon : "❔"} {j.kinds[k] ? `${EVENTS[k].title} ×${j.kinds[k]}` : "Não descoberto"}</span>))}
          </div>
        </div>)}
    </div>);
}
