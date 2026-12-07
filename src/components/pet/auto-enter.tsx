"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { previewAuto } from "@/app/(app)/mascote-actions";

/** Botão único das masmorras: o BRIO escolhe a próxima entrada (andar ou mapa) pelo seu poder. */
export function AutoEnter({ busy, left, hpOk, onGo, refresh }: { busy: boolean; left: number; hpOk: boolean; onGo: () => void; refresh: number }) {
  const [p, setP] = useState<Awaited<ReturnType<typeof previewAuto>> | null>(null);
  useEffect(() => { previewAuto().then(setP).catch(() => {}); }, [refresh]);
  const ratio = p ? p.rec / Math.max(1, p.power) : 1, tone = ratio > 1.1 ? { t: "Desafiador", c: "#ff9f0a" } : ratio < 0.7 ? { t: "Tranquilo", c: "#30d158" } : { t: "Na medida", c: "#64d2ff" };
  return (
    <div className="relative mt-5 overflow-hidden rounded-2xl border border-[#ffb21e55] bg-[radial-gradient(120%_120%_at_0%_0%,#3a2a10,#0c0b0e_60%)] p-4">
      <p className="text-[10px] font-bold tracking-[.3em] text-[#ffd78d]">PRÓXIMA ENTRADA</p>
      <p className="mt-1 font-display text-2xl">{p ? (p.kind === "mapa" ? "🗺️ " : p.kind === "abismo" ? "" : "⚔️ ") + p.label : "Escolhendo…"}</p>
      {p && <p className="mt-1 text-[12.5px] text-white/65">Seu poder <b className="text-white">{p.power}</b> · recomendado <b className="text-white">{p.rec}</b> · <span style={{ color: tone.c }}>{tone.t}</span>
        <span className="block text-[11px] text-white/45">A dificuldade acompanha seu nível, atributos, itens, treino e classe. Andares e mapas se alternam.</span></p>}
      <motion.button whileTap={{ scale: 0.97 }} disabled={busy || left <= 0 || !hpOk || !p} onClick={onGo}
        className="mt-3 w-full rounded-xl bg-[#ffb21e] py-3.5 text-[16px] font-bold text-black shadow-[0_0_30px_#ffb21e55] disabled:opacity-40">
        {left <= 0 ? "Volta amanhã" : !hpOk ? "Vida baixa: descanse ou alimente o mascote" : busy ? "Entrando…" : "⚔️ Entrar na masmorra"}
      </motion.button>
    </div>);
}
