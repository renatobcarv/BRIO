"use client";

import type { ActKey, IntentKind } from "@/lib/combat";
import { Art } from "./art";

type SkillImage = ActKey | `intent-${IntentKind}` | "dado" | "critico";

export function SkillArt({ skill, icon, className = "" }: { skill: SkillImage; icon: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-black ${className}`}>
      <Art key={skill} src={`/cards/habilidades/${skill}.webp`} className="absolute inset-0 h-full w-full object-cover" fallback={<span className="text-sm">{icon}</span>} />
    </span>
  );
}
