"use client";
import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finishDungeon, pendingDungeon, startAuto, startDungeon } from "@/app/(app)/mascote-actions";
import { AutoEnter } from "./auto-enter";
import { Battle } from "./battle";
import { DiscoveryJournal } from "./journal";
import { Art } from "./art";
import { SkillArt } from "./skill-art";
import { ACTS } from "@/lib/combat";
import { Ranking } from "./ranking";
import { LegacyPanel } from "./legacy";
import { SpaceSkillPicker } from "./space-skill";
import type { WornGear } from "./gear-on-pet";
import { PetPortrait } from "./portrait";
import { DUNGEONS, RUNS_PER_DAY, power, recommended, type Stats } from "@/lib/dungeon";
import { SPECIES, STAGES } from "@/lib/pet";
import { currentEvent, rareChances } from "@/lib/world-events";
import { gearById } from "@/lib/items";
import { MODES, weatherOf } from "@/lib/modes";
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const A = "#ffb21e", RED = "#ff453a", GREEN = "#30d158";
type D = { ready: boolean; stage: number; stats: Stats; hp: number; best: number; runsToday: number; skills?: string[] };

function Bar({ v, max, color }: { v: number; max: number; color: string }) {
  return <div className="h-2.5 rounded-full bg-white/10 overflow-hidden"><i className="block h-full rounded-full transition-all duration-300" style={{ width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%`, background: color }} /></div>;
}

/** Masmorras: o mascote luta com as habilidades da fase; vida regenera com o tempo. */
export function Dungeons({ d, pet, gear = [] }: { d: D; pet: { name: string; species: string }; gear?: WornGear[] }) {
  const router = useRouter();
  const [err, setErr] = useState(""), [busy, start] = useTransition();
  const p = power(d.stats), left = RUNS_PER_DAY - d.runsToday;
  const [run, setRun] = useState<Awaited<ReturnType<typeof startDungeon>>["run"] | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => { pendingDungeon().then((r) => setPending(!!r)).catch(() => {}); }, []);
  const [mode, setMode] = useState<"normal" | "heroico">("normal");
  const wx = weatherOf(todayLocal());
  const go = (id: number) => start(async () => { setErr(""); const r = await startDungeon(id, mode); if (r.error) return setErr(r.error); if (r.run) setRun(r.run); });
  return (
    <section className="hunt-card p-5 mt-6 relative overflow-hidden">
      <div aria-hidden className="absolute -left-16 -top-16 h-56 w-56 rounded-full" style={{ background: `radial-gradient(circle, ${RED}22, transparent 70%)` }} />
      <div className="relative flex items-end justify-between gap-3">
        <div><p className="label">Masmorras</p><p className="font-display text-2xl mt-1">{pet.name} vai à caça</p></div>
        <p className="text-right text-[12px] text-white/55"><span className="text-[22px] font-bold" style={{ color: A }}>{p}</span> de poder<br />{left > 0 ? `${left} entrada(s) hoje` : "Volta amanhã"}</p>
      </div>
      {pending && !run && (
        <div className="relative mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-[#ffb21e55] bg-[#ffb21e14] p-3 text-[13px]">
          <span>Ficou uma masmorra aberta (o app foi fechado no meio).</span>
          <button className="btn !min-h-9 text-xs" disabled={busy} onClick={() => start(async () => { await finishDungeon([]); setPending(false); router.refresh(); })}>Encerrar</button>
        </div>)}
      {run && <Battle run={run} pet={pet} gear={gear} onClose={() => { setRun(null); setPending(false); router.refresh(); }} />}
      <DiscoveryJournal best={d.best} />
      <Ranking />
      {!d.ready && <p className="text-[13px] mt-3" style={{ color: A }}>Rode o SQL <b>20261203000000_masmorras.sql</b> no Supabase para liberar as masmorras.</p>}

      <div className="relative mt-4 grid grid-cols-[88px_1fr] gap-4 items-center">
        <PetPortrait species={pet.species} stage={STAGES[d.stage]} size={88} />
        <div>
          <div className="flex justify-between text-[12px]"><span>Vida</span><span className="font-mono">{d.hp}/{d.stats.maxHp}</span></div>
          <Bar v={d.hp} max={d.stats.maxHp} color={d.hp < d.stats.maxHp * 0.3 ? RED : GREEN} />
          <p className="text-[11px] text-white/45 mt-1">Regenera 25% por hora. Fase {STAGES[d.stage].name}.</p>
          <div className="grid grid-cols-3 gap-1 mt-2 text-center text-[11px]">{([["Ataque", d.stats.atk], ["Defesa", d.stats.def], ["Velocidade", d.stats.spd]] as const).map(([l, v]) => <span key={l} className="rounded-[8px] bg-white/[.05] py-1"><b className="block text-[14px]">{v}</b>{l}</span>)}</div>
        </div>
      </div>

      {(() => { const today = new Date().toISOString().slice(0, 10), ev = currentEvent(today), ch = rareChances(today, false), sp = SPECIES.find((x) => x.key === ev.pet)!;
        return <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#ffd60a55] bg-gradient-to-r from-[#ffd60a1a] via-[#bf5af21a] to-transparent p-3">
          <div className="flex items-center gap-3">
            <PetPortrait species={sp.key} stage={STAGES[0]} size={64} className="shrink-0 drop-shadow-[0_0_12px_#ffd60a]" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[.25em] text-[#ffd60a]">EVENTO DA SEMANA · {ev.daysLeft} DIA{ev.daysLeft > 1 ? "S" : ""}</p>
              <p className="text-[15px] font-bold">{ev.icon} {ev.name}</p>
              <p className="text-[12px] text-white/70">{ev.desc}</p>
              <p className="mt-1 text-[11.5px] text-white/60">Ovo de <b className="text-white">{sp.name}</b> (exclusivo): {ch.egg.toFixed(1).replace(".", ",")}% por vitória · Relíquias: {ev.relics.map((r) => gearById(r)?.name).join(", ")} ({ch.relic.toFixed(1).replace(".", ",")}%). Heroico/Abismo fundo dobram.</p>
            </div>
          </div>
        </div>; })()}
      <AutoEnter busy={busy} left={left} hpOk={d.hp >= d.stats.maxHp * 0.2} refresh={run ? 1 : 0} onGo={() => start(async () => { setErr(""); const r = await startAuto(); if (r.error) return setErr(r.error); if (r.run) setRun(r.run); })} />
      <section className="relative mt-5" aria-labelledby="dungeon-skills">
        <h3 id="dungeon-skills" className="mb-2 text-sm font-semibold">Habilidades na masmorra</h3>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
          {ACTS.filter((a) => a.stage <= 5 || d.skills?.includes(a.key)).map((a) => {
            const unlocked = a.stage <= d.stage || d.skills?.includes(a.key);
            return <div key={a.key} title={a.desc} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-black/40 p-1.5">
              <SkillArt skill={a.key} icon={a.icon} className={`size-9 ${unlocked ? "" : "saturate-50 opacity-75"}`} />
              <span className="min-w-0"><b className="block break-words text-xs leading-tight">{a.name}</b>
                <span className="text-[10px] text-white/65">{unlocked ? "Liberada" : STAGES[a.stage]?.name}</span></span>
            </div>;
          })}
        </div>
      </section>

      <SpaceSkillPicker />
      {/* Clima do dia e modo */}
      <div className="relative mt-5 grid gap-2 sm:grid-cols-[1.3fr_1fr]">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.04] p-3">
          <Art src={`/clima/${wx.key}.webp`} className="h-12 w-12 rounded-lg object-cover" fallback={<span className="text-3xl">{wx.icon}</span>} />
          <div><p className="text-[10px] font-bold tracking-[.25em] text-white/45">CLIMA DE HOJE</p><p className="text-[14px] font-semibold">{wx.name}</p><p className="text-[12px] text-white/60">{wx.desc}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[.05] p-1" role="radiogroup" aria-label="Modo">
          {(Object.keys(MODES) as ("normal" | "heroico")[]).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`rounded-lg p-2 text-left transition ${mode === m ? (m === "heroico" ? "bg-[#ff453a] text-black" : "bg-[#f5f5f7] text-black") : "text-white/70"}`}>
              <span className="block text-[13px] font-bold">{MODES[m].icon} {MODES[m].name}</span><span className="block text-[10.5px] leading-tight opacity-75">{MODES[m].desc}</span>
            </button>))}
        </div>
      </div>
      {(
        <div className="relative mt-3 grid gap-3 sm:grid-cols-2">
          {DUNGEONS.map((x) => {
            const rec = recommended(x);
            const locked = x.id > d.best + 1;
            const done = x.id <= d.best;
            return (
              <article key={x.id} className="relative isolate flex min-h-40 flex-col justify-end overflow-hidden rounded-xl border bg-[#151119] p-3"
                style={{ borderColor: done ? A + "55" : "rgba(255,255,255,.14)" }}>
                <Image src={`/cards/masmorras/${x.id}.webp`} fill alt="" unoptimized
                  className={`-z-20 object-cover ${locked ? "saturate-[.55]" : ""}`} />
                <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0c0a11_5%,#0c0a11bf_46%,#0c0a1110)]" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#ffd78d]">Andar {x.id}{done ? " · Concluído" : locked ? " · Bloqueado" : ""}</p>
                <h3 className="mt-0.5 font-display text-xl leading-tight text-white">{x.name}</h3>
                <p className={`mt-1 text-xs ${p < rec ? "text-[#ffb7af]" : "text-white/80"}`}>Poder recomendado {rec} · {x.rooms.length} salas</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#ffd78d]">{Math.round(x.gold * MODES[mode].gold)} ouro · {Math.round(x.essence * MODES[mode].essence)} essência{mode === "heroico" && done ? " · item garantido" : ""}</p>
                  <button className="btn btn-accent !min-h-10 !px-3 text-xs disabled:opacity-50" disabled={busy || locked || !d.ready || left <= 0 || d.hp <= 0 || (mode === "heroico" && !done)} onClick={() => go(x.id)}>{locked ? "Bloqueado" : mode === "heroico" ? (done ? "💀 Heroico" : "Vença no Normal") : "Entrar"}</button>
                </div>
              </article>
            );
          })}
        </div>)}
      <LegacyPanel />
      {err && <p role="alert" className="relative mt-3 rounded-lg border border-[#ff998c55] bg-[#391a20] p-3 text-sm text-[#ffb7af]">{err}</p>}
    </section>
  );
}
