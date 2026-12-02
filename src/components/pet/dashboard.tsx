"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { getClasses, getDungeonExtras, getRanking } from "@/app/(app)/mascote-actions";
import { missionsOf } from "@/lib/missions";
import { CLASSES } from "@/lib/classes";
import { PetPortrait } from "./portrait";
import { PetWithGear, type WornGear } from "./gear-on-pet";
import { speciesOf, STAGES } from "@/lib/pet";
import { DUNGEONS } from "@/lib/dungeon";
import { weatherOf } from "@/lib/modes";
import { Art } from "./art";
import { SkillArt } from "./skill-art";

const A = "#ffb21e", GREEN = "#30d158", RED = "#ff453a";
export type DashHud = {
  name: string; species: string; stageIdx: number; stageName: string; nextName: string | null; progress: number; essence: number;
  hp: number; maxHp: number; power: number; gold: number; mood: { emoji: string; label: string; color: string; line: string } | null;
  runsLeft: number; runsMax: number; best: number; gear: WornGear[]; stats: { atk: number; def: number; spd: number; crit: number };
};
type Tab = { key: string; label: string; node: React.ReactNode; badge?: string };
const AESTHETICS = [
  { key: "reino", label: "Do mascote" },
  { key: "ambar", label: "Âmbar", color: "#ffb21e" },
  { key: "violeta", label: "Violeta", color: "#c4a7ff" },
  { key: "esmeralda", label: "Esmeralda", color: "#63dfab" },
] as const;
type Aesthetic = typeof AESTHETICS[number]["key"];
const TAB_ART = "/cards/mascote";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Painel do mascote: HUD de jogo fixo à esquerda no PC (em cima no celular) e as áreas em abas. */
export function PetDashboard({ hud, tabs }: { hud: DashHud | null; tabs: Tab[] }) {
  const [tab, setTab] = useState(tabs[0]?.key);
  const [aesthetic, setAesthetic] = useState<Aesthetic>("reino");
  const reduce = useReducedMotion();
  useEffect(() => {
    try {
      const savedTab = localStorage.getItem("brio:pet-tab");
      const savedLook = AESTHETICS.find(({ key }) => key === localStorage.getItem("brio:pet-look"));
      if (savedTab) setTab(savedTab);
      if (savedLook) setAesthetic(savedLook.key);
    } catch { /* sem storage */ }
  }, []);
  const pick = (k: string) => {
    setTab(k);
    try { localStorage.setItem("brio:pet-tab", k); } catch { /* sem storage */ }
    if (window.innerWidth < 1024) document.getElementById("pet-tabs")?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
  };
  const cur = tabs.find((t) => t.key === tab) ?? tabs[0];
  const theme = AESTHETICS.find(({ key }) => key === aesthetic);
  const accent = theme && "color" in theme ? theme.color : (hud && STAGES[hud.stageIdx]?.aura) || A;

  return (
    <div style={{ "--pet-accent": accent } as CSSProperties} className="lg:relative lg:left-1/2 lg:w-[min(1280px,calc(100vw-15rem-4rem))] lg:-translate-x-1/2">
      <div className="grid gap-5 lg:grid-cols-[minmax(250px,320px)_minmax(0,1fr)] lg:items-start">
        {hud && <aside aria-label="Ficha do mascote">
          <Hud h={hud} onGo={pick} accent={accent} />
          <fieldset className="mt-3 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#111117] p-3">
            <legend className="px-1 text-xs text-white/70">Cor do painel</legend>
            {AESTHETICS.map(({ key, label }) => <button key={key} type="button" aria-pressed={aesthetic === key} onClick={() => {
              setAesthetic(key);
              try { localStorage.setItem("brio:pet-look", key); } catch { /* sem storage */ }
            }} className="min-h-9 rounded-lg border border-white/10 px-2.5 text-xs text-white/70 hover:text-white aria-pressed:border-[var(--pet-accent)] aria-pressed:text-[var(--pet-accent)]">{label}</button>)}
          </fieldset>
        </aside>}
        <div className="min-w-0">
          <nav id="pet-tabs" aria-label="Áreas do mascote" className="grid scroll-mt-4 grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#0d0d12] p-1.5 xl:grid-cols-6">
            {tabs.map((t) => (
              <button key={t.key} type="button" onClick={() => pick(t.key)} aria-pressed={t.key === cur?.key}
                className="group relative isolate flex min-h-12 items-end justify-center overflow-hidden rounded-xl border border-white/10 px-1 pb-1.5 text-xs font-semibold text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--pet-accent)] aria-pressed:border-[var(--pet-accent)] aria-pressed:text-white sm:min-h-14">
                <Art src={`${TAB_ART}/${t.key}.webp`} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-70 group-aria-pressed:opacity-100" />
                <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/40 to-black/10" />
                {t.label}
                {t.badge && <span className="absolute right-1 top-1 rounded-full bg-[#ab3329] px-1.5 text-[10px] font-bold text-white">{t.badge}</span>}
              </button>))}
          </nav>
          <AnimatePresence mode="wait">
            <motion.div key={cur?.key} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.18 }} className="pet-tab-body">
              {cur && <TabBanner k={cur.key} label={cur.label} />}
              {cur?.node}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>);
}

function Ring({ pct, size, color, children }: { pct: number; size: number; color: string; children: React.ReactNode }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ffffff14" strokeWidth="6" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, pct))) }} transition={{ duration: 1.2, ease: "easeOut" }} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      {children}
    </span>);
}
const Bar = ({ v, max, color, label }: { v: number; max: number; color: string; label: string }) => (
  <div><div className="flex justify-between text-[11px] text-white/60"><span>{label}</span><span className="font-mono text-white/80">{v}/{max}</span></div>
    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%` }} transition={{ duration: 0.9 }} style={{ background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 10px ${color}66` }} /></div></div>
);

function Hud({ h, onGo, accent }: { h: DashHud; onGo: (k: string) => void; accent: string }) {
  const reduce = useReducedMotion();
  const [ex, setEx] = useState<{ done: string[]; abyssBest: number } | null>(null), [cl, setCl] = useState<{ active: string | null; tickets: number } | null>(null), [rank, setRank] = useState<number | null>(null);
  useEffect(() => { getDungeonExtras().then(setEx).catch(() => {}); getClasses().then(setCl).catch(() => {}); getRanking().then((r) => setRank(r.mine)).catch(() => {}); }, []);
  const ms = missionsOf(today()), done = ex ? ms.filter((m) => ex.done.includes(m.key)).length : 0, wx = weatherOf(today());
  const species = speciesOf(h.species);
  const klass = CLASSES.find((c) => c.key === cl?.active);
  return (
    <div className="space-y-3">
      {/* Cartão do personagem */}
      <div className="relative overflow-hidden isolate rounded-3xl border border-white/15 bg-[#14121a] p-4">
        <Art key={species.key} src={`/mascotes/lares/${species.key}.webp`} className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-80" />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#0c0b0e33,#0c0b0ef2_78%)]" />
        <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full" style={{ background: `radial-gradient(circle, ${accent}33, transparent 70%)` }} />
        <div className="relative flex items-center gap-3 pt-4">
          <Ring pct={h.nextName ? h.progress : 1} size={112} color={accent}>
            <motion.span animate={reduce ? undefined : { y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.6, ease: "easeInOut" }} className="block">
              <PetWithGear gear={h.gear} size={88}><PetPortrait species={h.species} stage={STAGES[h.stageIdx]} size={88} /></PetWithGear>
            </motion.span>
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border bg-black px-2 text-[11px] font-bold" style={{ color: accent, borderColor: accent }}>NV {h.stageIdx + 1}</span>
          </Ring>
          <div className="min-w-0">
            <h1 className="break-words font-display text-3xl leading-tight">{h.name}</h1>
            <p className="text-[12px] text-white/60">{h.stageName}{klass ? ` · ${klass.icon} ${klass.name}` : ""}</p>
            {h.mood && <p className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: h.mood.color + "22", color: h.mood.color }}>{h.mood.emoji} {h.mood.label}</p>}
            <p className="mt-1 text-[11px] text-white/45">{h.nextName ? `${Math.round(h.progress * 100)}% até ${h.nextName}` : "Fase máxima"}</p>
          </div>
        </div>
        <div className="relative mt-4 space-y-2">
          <Bar v={h.hp} max={h.maxHp} color={h.hp < h.maxHp * 0.3 ? RED : GREEN} label="❤ Vida" />
        </div>
        <div className="relative mt-3 grid grid-cols-4 gap-1.5 text-center">
          {([["atacar", "⚔️", h.stats.atk, "ATQ"], ["defender", "🛡️", h.stats.def, "DEF"], ["intent-rapido", "💨", h.stats.spd, "VEL"], ["critico", "🎯", `${Math.round(h.stats.crit * 100)}%`, "CRÍT"]] as const).map(([skill, i, v, l]) => (
            <div key={l} className="rounded-xl bg-black/40 py-1.5 backdrop-blur"><SkillArt skill={skill} icon={i} className="mx-auto mb-1 size-8" /><p className="font-display text-lg leading-none">{v}</p><p className="text-[9px] tracking-wider text-white/45">{l}</p></div>))}
        </div>
        <div className="relative mt-3 flex items-center justify-between rounded-xl bg-black/40 px-3 py-2">
          <span className="text-[12px] text-white/60">Poder</span><span className="font-display text-2xl" style={{ color: accent, textShadow: `0 0 14px ${accent}66` }}>{h.power}</span>
        </div>
      </div>

      {/* Recursos */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {([["◉", h.gold.toLocaleString("pt-BR"), "Ouro", A, "/cards/itens/moeda-toca.webp"], ["✨", Math.round(h.essence).toLocaleString("pt-BR"), "Essência", "#b9a8ff", "/cards/itens/cristal-nevasca.webp"], ["🎟️", cl ? String(cl.tickets) : "—", "Bilhetes", "#64d2ff", "/mochila/ficha.webp"]] as const).map(([i, v, l, c, f]) => (
          <div key={l} className="rounded-2xl border border-white/10 bg-white/[.03] p-2"><Art src={f} className="mx-auto h-8 w-8 object-contain" fallback={<p className="text-[12px]" style={{ color: c }}>{i}</p>} /><p className="font-display text-lg leading-tight">{v}</p><p className="text-[10px] text-white/45">{l}</p></div>))}
      </div>

      {/* Celular: resumo do dia em uma linha */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
        {[`⚔️ ${h.runsLeft}/${h.runsMax} entradas`, `📋 ${done}/3 missões`, `${wx.icon} ${wx.name}`, `🕳️ Abismo ${ex?.abyssBest ?? 0}`, `🏆 ${rank ? `${rank}º` : "—"}`].map((t) => (
          <button key={t} onClick={() => onGo("masmorras")} className="shrink-0 rounded-full border border-white/10 bg-white/[.04] px-3 py-1.5 text-[12px] font-semibold">{t}</button>))}
      </div>
      {/* Hoje */}
      <div className="hidden rounded-2xl border border-white/10 bg-white/[.03] p-3 lg:block">
        <p className="text-[10px] font-bold tracking-[.25em] text-white/45">HOJE</p>
        <div className="mt-2 space-y-2 text-[12.5px]">
          <button onClick={() => onGo("masmorras")} className="flex w-full items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-left hover:bg-black/50">
            <span>⚔️</span><span className="flex-1">Entradas na masmorra</span><b>{h.runsLeft}/{h.runsMax}</b></button>
          <button onClick={() => onGo("masmorras")} className="flex w-full items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-left hover:bg-black/50">
            <span>📋</span><span className="flex-1">Missões</span>
            <span className="flex gap-1">{ms.map((m) => <i key={m.key} className="h-2 w-5 rounded-full" style={{ background: ex?.done.includes(m.key) ? GREEN : "#ffffff22" }} />)}</span><b className="w-8 text-right">{done}/3</b></button>
          <div className="flex items-center gap-2 rounded-xl bg-black/30 px-3 py-2"><Art src={`/clima/${wx.key}.webp`} className="h-6 w-6 rounded object-cover" fallback={<span>{wx.icon}</span>} /><span className="flex-1">{wx.name}</span><span className="max-w-[55%] truncate text-[11px] text-white/45">{wx.desc}</span></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-black/30 px-3 py-2"><p className="text-[10px] text-white/45">🕳️ Abismo</p><p className="font-display text-lg">{ex?.abyssBest ?? 0}</p></div>
            <div className="rounded-xl bg-black/30 px-3 py-2"><p className="text-[10px] text-white/45">🏆 Ranking</p><p className="font-display text-lg">{rank ? `${rank}º` : "—"}</p></div>
          </div>
          <div className="rounded-xl bg-black/30 px-3 py-2"><p className="text-[10px] text-white/45">🗺️ Andar mais alto vencido</p>
            <div className="mt-1 flex gap-1">{Array.from({ length: DUNGEONS.length }, (_, i) => <i key={i} className="h-2 flex-1 rounded-full" style={{ background: i < h.best ? accent : "#ffffff1a" }} />)}</div></div>
        </div>
        <motion.button whileTap={{ scale: 0.97 }} onClick={() => onGo("masmorras")} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--pet-accent)] py-2 text-[14px] font-bold text-black"><SkillArt skill="atacar" icon="⚔️" className="size-7 text-white" /> Caçar agora</motion.button>
      </div>
    </div>);
}

function TabBanner({ k, label }: { k: string; label: string }) {
  return (
    <header className="relative isolate mt-3 flex min-h-28 items-end overflow-hidden rounded-2xl border border-white/10 bg-[#14121a] px-4 py-3 sm:min-h-44 sm:px-6 sm:py-5">
      <Art src={`${TAB_ART}/${k}.webp`} className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/30 to-transparent" />
      <h2 className="font-display text-3xl drop-shadow-[0_2px_8px_#000] sm:text-4xl">{label}</h2>
    </header>
  );
}
