"use client";

import type { ActKey, IntentKind } from "@/lib/combat";
import { Art } from "./art";
import { PixelImg } from "./pixel-sprite";

type SkillImage = ActKey | `intent-${IntentKind}` | "dado" | "critico";

/** Arte da habilidade. Dentro do jogo (`pixel`) vira pixel art; no painel fica a pintura. */
export function SkillArt({ skill, icon, className = "", pixel = false, res = 28 }: { skill: SkillImage; icon: string; className?: string; pixel?: boolean; res?: number }) {
  const src = `/cards/habilidades/${skill}.webp`, fb = <span className="text-sm">{icon}</span>;
  return (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-black ${className}`}>
      {pixel ? <PixelImg key={skill} src={src} res={res} className="absolute inset-0 h-full w-full" fallback={fb} />
        : <Art key={skill} src={src} className="absolute inset-0 h-full w-full object-cover" fallback={fb} />}
    </span>
  );
}
