"use client";
import { useEffect, useState } from "react";
import { getRanking } from "@/app/(app)/mascote-actions";

const A = "#ffb21e", MEDAL = ["🥇", "🥈", "🥉"];

/** Ranking semanal: pontos = profundidade do Abismo ×100 + chefes ×30 + vitórias ×10. Zera toda segunda. */
export function Ranking() {
  const [r, setR] = useState<Awaited<ReturnType<typeof getRanking>> | null>(null), [open, setOpen] = useState(false);
  useEffect(() => { getRanking().then(setR).catch(() => {}); }, []);
  if (!r) return null;
  return (
    <div className="relative mt-4 rounded-[12px] border border-white/10 bg-white/[.03]">
      <button className="flex w-full items-center justify-between gap-3 p-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><span className="block text-[13px] font-semibold">🏆 Ranking da semana</span>
          <span className="text-[11px] text-white/50">{!r.ready ? "Rode o SQL 20261207000000_ranking.sql no Supabase" : r.mine ? `Você está em ${r.mine}º` : "Vença uma masmorra para entrar"}</span></span>
        <span className="text-white/40">{open ? "▴" : "▾"}</span>
      </button>
      {open && r.ready && (
        <div className="border-t border-white/10 p-3">
          {r.top.length === 0 ? <p className="text-[13px] text-white/50">Ninguém pontuou ainda nesta semana. Seja o primeiro.</p> : (
            <ol className="space-y-1">{r.top.map((x, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px]" style={{ background: x.me ? A + "22" : "rgba(255,255,255,.03)", border: x.me ? `1px solid ${A}66` : "1px solid transparent" }}>
                <span className="w-7 text-center">{MEDAL[i] ?? `${i + 1}º`}</span><span className="flex-1 truncate font-semibold">{x.apelido}{x.me ? " (você)" : ""}</span>
                <span className="text-[11px] text-white/50">🕳️{x.abismo} · 👑{x.chefes} · ⚔️{x.vitorias}</span><b className="w-14 text-right" style={{ color: A }}>{x.pontos}</b>
              </li>))}</ol>)}
          <p className="mt-2 text-[11px] text-white/40">Pontos: profundidade do Abismo ×100 + chefes ×30 + vitórias ×10. Zera toda segunda. Aparece só o nome do seu mascote.</p>
        </div>)}
    </div>);
}
