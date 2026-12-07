"use client";
import { useEffect, useState, useTransition } from "react";
import { getDashSkill, setDashSkill } from "@/app/(app)/mascote-actions";

export const SPACE_SKILLS = [
  { key: "investida", icon: "💨", name: "Investida", desc: "Avança rápido e atropela as criaturas no caminho. Precisa estar andando." },
  { key: "nova", icon: "💥", name: "Explosão", desc: "Onda de choque em volta: derruba tudo perto. Recarga 1,3 s." },
  { key: "projeteis", icon: "✦", name: "Projéteis", desc: "Dispara 10 estrelas em todas as direções. Recarga 0,8 s." },
  { key: "laminas", icon: "🗡️", name: "Lâminas", desc: "3 lâminas giram à sua volta por 3 s. Recarga 5 s." },
  { key: "raio", icon: "⚡", name: "Raio", desc: "Um raio pula entre as 6 criaturas mais próximas. Recarga 1,5 s." },
];

/** Escolha da habilidade do espaço (exploração das masmorras). */
export function SpaceSkillPicker() {
  const [cur, setCur] = useState<string | null>(null), [pending, start] = useTransition();
  useEffect(() => { getDashSkill().then(setCur).catch(() => setCur("investida")); }, []);
  if (!cur) return null;
  return (
    <div className="relative mt-4 rounded-2xl border border-white/10 bg-white/[.03] p-3">
      <p className="text-[10px] font-bold tracking-[.25em] text-white/45">⌨️ HABILIDADE DO ESPAÇO (EXPLORAÇÃO)</p>
      <p className="mt-0.5 text-[12px] text-white/55">Explosão, Projéteis, Lâminas e Raio disparam sozinhos quando há criaturas perto (estilo Vampire Survivors); Espaço ou ⚡ força o disparo. A Investida é manual.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {SPACE_SKILLS.map((k) => (
          <button key={k.key} disabled={pending} onClick={() => start(async () => { const e = await setDashSkill(k.key); if (!e) setCur(k.key); })}
            className="rounded-xl border p-2.5 text-left transition" style={{ borderColor: cur === k.key ? "#ffb21e" : "rgba(255,255,255,.08)", background: cur === k.key ? "#ffb21e18" : "rgba(0,0,0,.3)" }}>
            <span className="text-xl">{k.icon}</span><span className="block text-[13px] font-semibold">{k.name}</span><span className="block text-[10.5px] leading-snug text-white/55">{k.desc}</span>
          </button>))}
      </div>
    </div>);
}
