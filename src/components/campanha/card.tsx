"use client";
import Link from "next/link";
import { PILLARS, PILLAR_ORDER, type CampaignView } from "@/lib/campaign";
import { CampaignRings } from "./rings";

/** Resumo da Campanha para a Home e o Sistema: anéis pequenos, semana e o alvo mais atrasado. */
export function CampanhaCard({ v }: { v: CampaignView | null }) {
  if (!v) return (
    <Link href="/sistema/campanha" className="cp-mini glass group relative flex items-center gap-4 overflow-hidden p-5">
      <span className="cp-mini-orb" aria-hidden />
      <span className="relative min-w-0 flex-1"><span className="block text-[12px] uppercase tracking-[.2em] text-[#a1a1aa]">Objetivo principal</span>
        <span className="mt-1 block text-[19px] font-semibold tracking-[-.02em]">Defina sua Campanha de 16 semanas</span>
        <span className="mt-1 block text-[13px] text-[#a1a1aa]">Corpo, mente, finanças e espírito apontando para o mesmo lugar.</span></span>
      <span className="relative text-xl text-[#a1a1aa] transition group-hover:translate-x-1">›</span>
    </Link>);
  const worst = [...v.goals].sort((a, b) => a.pct - b.pct)[0];
  return (
    <Link href="/sistema/campanha" className="cp-mini glass group relative flex items-center gap-4 overflow-hidden p-4 sm:p-5">
      <CampaignRings pillars={v.pillars} score={v.score} size={84} stroke={6} compact />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11px] uppercase tracking-[.16em] text-[#a1a1aa]">Campanha · sem. {v.week}/{v.weeks}</span>
        <span className="mt-0.5 block truncate text-[19px] font-semibold tracking-[-.02em]">{v.c.name}</span>
        {worst && <span className="mt-1 flex items-center gap-2 text-[13px] text-[#d4d4d8]"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: PILLARS[worst.pillar].color }} /><span className="truncate">{worst.label}: {worst.note}</span></span>}
        <span className="mt-2 flex gap-1">{PILLAR_ORDER.filter((p) => v.pillars[p] != null).map((p) => <i key={p} className="h-1 flex-1 overflow-hidden rounded-full bg-[#27272a]"><i className="block h-full rounded-full" style={{ width: `${(v.pillars[p] ?? 0) * 100}%`, background: PILLARS[p].color }} /></i>)}</span>
      </span>
      <span className="text-xl text-[#a1a1aa] transition group-hover:translate-x-1">›</span>
    </Link>);
}
