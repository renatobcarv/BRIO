"use client";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import { buyPerk, getLegacy } from "@/app/(app)/mascote-actions";
import { PERKS, type Legacy } from "@/lib/legacy";

const SILVER = "#d6dce4";

/** Legado: o que fica entre as runs. Missões liberam bônus na loja; você compra com Prata. */
export function LegacyPanel() {
  const [l, setL] = useState<Legacy | null>(null), [msg, setMsg] = useState(""), [pending, start] = useTransition();
  const load = () => { getLegacy().then(setL).catch(() => {}); };
  useEffect(load, []);
  if (!l) return null;
  const done = PERKS.filter((p) => p.done(l)).length;
  return (
    <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(120%_100%_at_0%_0%,#1d2230,#0c0b0e_60%)] p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-bold tracking-[.3em] text-white/45">🏛️ LEGADO · ENTRE AS RUNS</p>
          <p className="mt-1 font-display text-2xl">Desbloqueios permanentes</p>
          <p className="text-[12px] text-white/55">Na run você fica forte e perde tudo no fim. Aqui fica o que é seu: complete a missão para liberar e compre com Prata.</p></div>
        <div className="text-right"><p className="font-display text-3xl" style={{ color: SILVER, textShadow: "0 0 14px #ffffff44" }}>🥈 {l.silver}</p><p className="text-[11px] text-white/45">Prata · {done}/{PERKS.length} missões · {l.stats.runs} runs</p></div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {PERKS.map((p) => { const own = l.owned.includes(p.key), ok = p.done(l), [a, b] = p.prog(l), secret = p.hidden && !ok;
          return (
            <motion.div key={p.key} layout className="rounded-xl border p-3" style={{ borderColor: own ? "#30d15866" : ok ? SILVER + "66" : "rgba(255,255,255,.08)", background: own ? "#30d15810" : "#0c0c0f" }}>
              <div className="flex items-center gap-2"><span className="text-2xl" style={{ filter: ok ? undefined : "grayscale(1)", opacity: ok ? 1 : 0.5 }}>{secret ? "❔" : p.icon}</span>
                <span className="min-w-0 flex-1"><b className="block text-[13.5px]">{secret ? "Desbloqueio secreto" : p.name}</b><span className="block text-[11.5px] text-white/60">{secret ? "Algo acontece quando você vence no limite…" : p.desc}</span></span></div>
              <p className="mt-2 text-[11px] text-white/50">📜 {secret ? "???" : p.quest}</p>
              {!ok && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, (a / b) * 100)}%`, background: SILVER }} /></div>}
              <div className="mt-2">
                {own ? <span className="text-[12px] font-bold text-[#30d158]">✓ Ativo em todas as runs</span>
                  : <button disabled={pending || !ok || l.silver < p.price} onClick={() => start(async () => { const e = await buyPerk(p.key); setMsg(e ?? `${p.name} desbloqueado!`); load(); })}
                      className="w-full rounded-lg px-3 py-1.5 text-[12px] font-bold disabled:opacity-40" style={{ background: ok ? SILVER : "#ffffff14", color: ok ? "#000" : "#fff9" }}>
                      {ok ? `Comprar · 🥈 ${p.price}` : `🔒 ${a}/${b}`}</button>}
              </div>
            </motion.div>); })}
      </div>
      {msg && <p className="mt-3 text-[13px]" style={{ color: SILVER }}>{msg}</p>}
      <p className="mt-3 text-[11px] text-white/40">Prata por run: 1 por sala vencida, 3 por chefe e 2 por nível que você subir na run.</p>
    </div>);
}
