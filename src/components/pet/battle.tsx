"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { finishDungeon } from "@/app/(app)/mascote-actions";
import { CreaturePortrait } from "@/components/body/creature-portrait";
import { PetPortrait } from "./portrait";
import { CHOICES, EVENTS, ROOM_TEXT, BOSS_LINES, BOONS, bjRule, boonOffers, chestCost, xpToNext, available, groundItem, eventsFor, offers, startState, step, type ActKey, type ChoiceKey, type EventAct, type FieldAct, type Ev, type State } from "@/lib/combat";
import { SkillFx } from "./skill-fx";
import { SkillArt } from "./skill-art";
import { TurnDie } from "./turn-die";
import { PixelFire } from "./pixel-fire";
import { PixelBg, PixelImg, PixelSprite } from "./pixel-sprite";
import { BAG } from "@/lib/bag";
import { Art } from "./art";
import { modsFor } from "@/lib/modes";
import { MAP_NAMES, mapKindFor } from "@/lib/explore";
import { applyMapMods, MAP_MODS, mapQuantity, ORBS, type MapItem } from "@/lib/atlas";
import { ArenaAir, RageAura, Shadow, SpeechBubble } from "./arena-fx";
import { DUNGEONS, abyssDepth, getDungeon, heatName, type Stats } from "@/lib/dungeon";
import { STAGES } from "@/lib/pet";
import { TIER } from "@/lib/items";
import { ambientStart, ambientStop, bossMusicRage, bossMusicStart, bossMusicStop, sfx, victoryJingle, sfxOff, setSfxOff } from "@/lib/sfx";
import { DungeonMap } from "./dungeon-map";
import { Dash } from "./dash";
import type { DashApi, DashConfig } from "@/game/dungeon-dash";
import { BigHp, SkillAndCombo } from "./dash-hud";
import { artKey, speciesOf } from "@/lib/pet";
import { PetWithGear, type WornGear } from "./gear-on-pet";

const SKILL_NAME: Record<string, string> = { investida: "investida", nova: "explosão", projeteis: "projéteis", laminas: "lâminas", raio: "raio" };
const A = "#ffb21e", RED = "#ff453a", GREEN = "#30d158", BLUE = "#78aaff";
type Run = { id: number; seed: number; hp: number; stage: number; stats: Stats; ally?: boolean; skills?: string[]; mode?: "normal" | "heroico"; date?: string; helper?: string; bag?: Record<string, number>; meta?: string[]; map?: MapItem; dashSkill?: string };
type Pop = { id: number; side: "pet" | "foe"; text: string; color: string; big?: boolean };
const INTENT_ICON: Record<string, string> = { ataque: "⚔️", pesado: "🪓", rapido: "⚡", defesa: "🛡️", veneno: "☠️", carga: "⏳" };

function RoomChoices({ choices, disabled, onChoose }: { choices: ChoiceKey[]; disabled: boolean; onChoose: (key: ChoiceKey) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {choices.map((key) => {
        const choice = CHOICES.find((item) => item.key === key)!;
        return (
          <motion.button key={key} type="button" whileTap={{ scale: 0.96 }} disabled={disabled} onClick={() => onChoose(key)}
            className="group flex min-w-0 basis-[calc(50%-4px)] flex-col items-center rounded-xl border border-white/15 bg-[#121016] p-2 text-center hover:border-[#ffb21e]/60 focus-visible:outline-2 focus-visible:outline-[#ffb21e] disabled:opacity-40 sm:basis-[calc(25%-6px)]">
            <span aria-hidden="true" className="relative grid size-14 place-items-center overflow-hidden rounded-lg bg-black sm:size-16">
              <Art src={`/cards/caminhos/${key}.webp`} className="absolute inset-0 h-full w-full object-cover transition-transform group-hover:scale-105 motion-reduce:transition-none" fallback={<span className="text-xl">{choice.icon}</span>} />
            </span>
            <span className="mt-1.5 text-[13px] font-semibold">{choice.name}</span>
            <span className="mt-0.5 text-[11px] leading-snug text-white/70">{choice.desc}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function Hp({ v, max, color, label }: { v: number; max: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100));
  return (
    <div aria-label={`${label}: ${v} de ${max}`}>
      <div className="relative h-3 overflow-hidden rounded-full bg-black/60 ring-1 ring-white/15">
        <motion.i className="absolute inset-y-0 left-0 bg-white/70" animate={{ width: `${pct}%` }} transition={{ delay: 0.35, duration: 0.6 }} />
        <motion.i className="absolute inset-y-0 left-0" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ duration: 0.18 }} />
      </div>
      <p className="mt-1 text-[11px] font-mono text-white/80">{v}/{max}</p>
    </div>
  );
}

/** Batalha da masmorra em tela cheia: você escolhe cada ação; o inimigo mostra a intenção antes. */
export function Battle({ run, pet, gear = [], onClose }: { run: Run; pet: { name: string; species: string }; gear?: WornGear[]; onClose: () => void }) {
  const d = getDungeon(run.id)!;
  const isAbyss = run.id > 100 && run.id < 200, isMap = run.id > 200;
  const [s, setS] = useState<State>(() => startState(run.stats, run.hp, d, run.seed, !!run.ally, run.skills ?? [], (() => { const b = { ...modsFor(run.mode ?? "normal", run.date ?? new Date().toISOString().slice(0, 10)), helper: run.helper, bag: run.bag, meta: run.meta ?? [] }; return run.map ? applyMapMods(b, run.map) : b; })()));
  const acts = useRef<(ActKey | ChoiceKey | EventAct | FieldAct | `use:${string}` | `lv:${string}` | "chest" | "greed")[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState(`${d.rooms[0].name} bloqueia a passagem.`);
  const [hitSide, setHitSide] = useState<"pet" | "foe" | null>(null);
  const [lunge, setLunge] = useState<"pet" | "foe" | null>(null);
  const [critFlash, setCritFlash] = useState(0);
  const [bossCard, setBossCard] = useState<string | null>(null);
  const [line, setLine] = useState<{ t: string; id: number } | null>(null);
  const lineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speak = (t: string) => { setLine({ t, id: ++popId.current }); if (lineTimer.current) clearTimeout(lineTimer.current); lineTimer.current = setTimeout(() => setLine(null), 2600); };
  const zoom = useAnimationControls();
  const [result, setResult] = useState<null | { win: boolean; gold: number; essence: number; drop: { id: string; name: string; tier: string } | null; error?: string; missions?: { icon: string; text: string; gold: number }[]; silver?: number; runLv?: number; rare?: { egg?: { species: string; name: string; duplicate: boolean }; relic?: { id: string; name: string } } | null; atlasLoot?: { maps: number; orbs: Record<string, number>; tierUp: boolean } | null }>(null);
  const shake = useAnimationControls(), reduce = useReducedMotion();
  const popId = useRef(0);
  const [mounted, setMounted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  // Exploração: começa andando; a luta abre ao encostar no inimigo.
  const dash = useRef<DashApi | null>(null);
  const t0 = useRef(Date.now()), runStats = useRef({ kills: 0, best: 0, secs: 0 });
  const actRef = useRef<(a: ActKey | ChoiceKey) => void>(() => {});
  const evList = useMemo(() => eventsFor(run.seed, d.id, !!run.ally), [run.seed, d.id, run.ally]);
  const [evOpen, setEvOpen] = useState<number | null>(null);
  const [evOut, setEvOut] = useState<{ title: string; icon: string; lines: string[] } | null>(null);
  // Abismo: cada profundidade tem o seu mapa (3 inimigos, o último é o chefe).
  const depthIdx = isAbyss ? Math.floor(s.room / 3) : 0;
  const dashCfg = useMemo<DashConfig>(() => ({
    density: (run.map?.mods.includes("horda") ? 2 : 1) * (isAbyss ? 1 + Math.min(1.5, depthIdx * 0.1) : 1), spaceSkill: run.dashSkill ?? "investida",
    seed: (run.seed + depthIdx * 7919) >>> 0, floor: d.id, mapKind: mapKindFor(d.id, (run.seed + depthIdx * 7919) >>> 0), petUrl: `/mascotes/${artKey(speciesOf(pet.species).key)}/${STAGES[run.stage].key}.webp`,
    events: depthIdx === 0 ? evList.map((k) => ({ icon: EVENTS[k].icon })) : [], groundItem: depthIdx === 0 && groundItem(run.seed), roomText: ROOM_TEXT[d.id] ?? [],
    foeUrls: (isAbyss ? d.rooms.slice(depthIdx * 3, depthIdx * 3 + 3) : d.rooms).map((r) => `/bestiario/${r.beast}.webp`), bossIdx: isAbyss ? 2 : d.rooms.length - 1, minionUrl: `/bestiario/${d.rooms[0].beast}.webp`, minionUrls: [...new Set(DUNGEONS.filter((x) => x.id <= d.id).flatMap((x) => x.rooms.filter((r) => !r.boss).map((r) => r.beast)))].map((b) => `/bestiario/${b}.webp`),
    bridge: { onEncounter: () => { sfx("charge"); setEngaged(true); }, onPick: (k) => actRef.current(k as ChoiceKey), onSay: (t) => setSay(t), onMinion: () => sfx("hit"), onHurt: () => fieldRef.current("m"), onLoot: (k) => fieldRef.current(k), onObjective: (a, b) => { setObj({ done: a, total: b }); if (a > 0) sfx(a >= b ? "victory" : "heal"); }, onEvent: (i) => { sfx("step"); setEvOpen(i); } },
  }), [run.seed, run.stage, pet.species, d.rooms, d.id, evList, depthIdx, isAbyss, run.dashSkill, run.map?.mods]);
  const [engaged, setEngaged] = useState(false);
  const [rollId, setRollId] = useState(0);
  const [lvFlash, setLvFlash] = useState(0);
  const [obj, setObj] = useState<{ done: number; total: number } | null>(null);
  const [bj, setBj] = useState<{ v: number; pot: number; bust: boolean; id: number } | null>(null);
  const [bjd, setBjd] = useState<{ dealer: number; bust: boolean; result: string; id: number } | null>(null);
  const [fx, setFx] = useState<{ a: ActKey; id: number } | null>(null);
  const sRef = useRef(s); sRef.current = s;
  const resultRef = useRef(result); resultRef.current = result;
  // Exploração: bicho encostou (dano) ou foi derrubado (ouro). Não espera animação: o mapa segue rodando.
  const fieldAct = (a: FieldAct) => {
    const cur = sRef.current; if (resultRef.current || cur.phase === "fim") return;
    const r = step(cur, a, run.stats, run.stage, d); if (r.s === cur || r.ev.length === 0) return;
    acts.current.push(a); sRef.current = r.s; setS(r.s);
    for (const e of r.ev) {
      if (e.k === "say") setSay(e.t);
      if (e.k === "dmg" || e.k === "gold" || e.k === "heal") { sfx(e.k === "dmg" ? "hurt" : e.k === "heal" ? "heal" : "gold"); const p = { id: ++popId.current, side: "pet" as const, text: e.k === "dmg" ? `-${e.v}` : e.k === "heal" ? `+${e.v} ❤` : `+${e.v} ouro`, color: e.k === "dmg" ? RED : e.k === "heal" ? GREEN : A, big: false };
        setPops((x) => [...x, p]); setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 900); }
    }
    if (r.s.phase === "fim") { setSay(`${pet.name} caiu diante das criaturas.`); sfx("defeat"); finish(); }
  };
  const fieldRef = useRef(fieldAct); fieldRef.current = fieldAct;
  const [dashReady, setDashReady] = useState(0);
  // Sala nova (ou fim da luta): volta para o mapa; a próxima luta só abre quando você encontra o inimigo.
  const fighting = s.phase === "luta";
  useEffect(() => { setEngaged(false); }, [s.room, fighting]);
  const exploring = !result && !(engaged && s.phase === "luta");
  useEffect(() => setMuted(sfxOff()), []);
  useEffect(() => { setMounted(true); return () => { bossMusicStop(); ambientStop(); }; }, []);
  // Música calma enquanto explora; some na luta e no resultado.
  useEffect(() => { if (exploring && !muted && !(s.foe.boss && s.phase === "luta")) ambientStart(d.id); else ambientStop(); }, [exploring, muted, s.foe.boss, s.phase, d.id]);
  useEffect(() => { if (result) bossMusicStop(); }, [result]);

  const play = async (evs: Ev[]) => {
    for (const e of evs) {
      if (e.k === "dmg") {
        const big = !!e.crit || e.v >= s.pet.max * 0.18;
        sfx(e.to === "foe" ? (e.crit ? "crit" : "hit") : "hurt");
        // Quem bate avança; o golpe crítico congela a tela por um instante (hit-stop) e dá zoom.
        if (!reduce) { setLunge(e.to === "foe" ? "pet" : "foe"); await new Promise((r) => setTimeout(r, 110)); }
        setHitSide(e.to);
        if (e.crit && !reduce) { setCritFlash((n) => n + 1); zoom.start({ scale: [1, 1.07, 1], transition: { duration: 0.45, times: [0, 0.25, 1] } }); await new Promise((r) => setTimeout(r, 120)); }
        if (big && !reduce) { await new Promise((r) => setTimeout(r, 90)); shake.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.35 } }); }
        const p = { id: ++popId.current, side: e.to, text: `${e.crit ? "CRÍTICO " : ""}-${e.v}${e.blocked ? ` (🛡${e.blocked})` : ""}`, color: e.to === "foe" ? (e.crit ? A : "#fff") : RED, big };
        setPops((x) => [...x, p]); setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 1100);
        await new Promise((r) => setTimeout(r, 260)); setHitSide(null); setLunge(null);
      } else if (e.k === "heal" || e.k === "block" || e.k === "miss" || e.k === "gold" || e.k === "status") {
        if (e.k !== "status") sfx(e.k);
        const side = e.k === "heal" || e.k === "gold" ? "pet" : e.k === "miss" ? "pet" : e.to;
        const text = e.k === "heal" ? `+${e.v} ❤` : e.k === "block" ? `🛡 ${e.v}` : e.k === "miss" ? "ESQUIVA" : e.k === "gold" ? `+${e.v} ouro` : e.s.toUpperCase();
        const p = { id: ++popId.current, side, text, color: e.k === "heal" ? GREEN : e.k === "block" ? BLUE : e.k === "gold" ? A : "#d9c3ff" } as Pop;
        setPops((x) => [...x, p]); setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 1100);
        await new Promise((r) => setTimeout(r, 200));
      } else if (e.k === "xp") { const p = { id: ++popId.current, side: "pet" as const, text: `+${e.v} XP`, color: "#64d2ff", big: false }; setPops((x) => [...x, p]); setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 1100); }
      else if (e.k === "lvup") { sfx("loot"); setLvFlash(e.lv); setTimeout(() => setLvFlash(0), 1600); await new Promise((r) => setTimeout(r, 500)); }
      else if (e.k === "boon") { sfx("heal"); }
      else if (e.k === "bj") { sfx(e.bust ? "hurt" : "click"); setBj({ v: e.v, pot: e.pot, bust: !!e.bust, id: ++popId.current }); await new Promise((r) => setTimeout(r, 250)); }
      else if (e.k === "bjd") { sfx(e.result === "ganhou" ? "loot" : "hurt"); setBjd({ ...e, id: ++popId.current }); setTimeout(() => setBjd(null), 2600); await new Promise((r) => setTimeout(r, 700)); }
      else if (e.k === "ally") { const p = { id: ++popId.current, side: "foe" as const, text: `🐾 ${e.name}`, color: "#7ee787", big: false }; setPops((x) => [...x, p]); setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 1100); await new Promise((r) => setTimeout(r, 200)); }
      else if (e.k === "line") { speak(e.t); await new Promise((r) => setTimeout(r, 700)); }
      else if (e.k === "phase2") { sfx("charge"); bossMusicRage(); if (!reduce) { setCritFlash((n) => n + 1); shake.start({ x: [0, -16, 14, -10, 8, -4, 0], transition: { duration: 0.6 } }); } await new Promise((r) => setTimeout(r, 650)); }
      else if (e.k === "roll") { setRollId((n) => n + 1); }
      else if (e.k === "fx") { setFx({ a: e.a, id: ++popId.current }); await new Promise((r) => setTimeout(r, 220)); }
      else if (e.k === "say") { setSay(e.t); if (/carregando/i.test(e.t)) sfx("charge"); if (/mímico/i.test(e.t)) sfx("hurt"); }
      else if (e.k === "room") { sfx("step"); const f = d.rooms[e.i]; if (f?.boss) bossMusicStart(d.id);
        if (f?.boss && !reduce) { sfx("charge"); setBossCard(f.name); await new Promise((r) => setTimeout(r, 1700)); setBossCard(null); } if (f?.boss) speak(BOSS_LINES[f.beast]?.[0] ?? "Você chegou longe demais."); }
      else if (e.k === "defeat") { if (e.who === "pet" || s.foe.boss) bossMusicStop(); sfx("defeat"); setSay(e.who === "foe" ? "Inimigo derrotado!" : `${pet.name} caiu.`); await new Promise((r) => setTimeout(r, 500)); }
    }
  };

  const act = async (a: ActKey | ChoiceKey | EventAct | "rr" | "bj" | `use:${string}` | `lv:${string}` | "chest" | "greed") => {
    if (busy || result) return;
    sfx("click");
    const r = step(s, a, run.stats, run.stage, d);
    if (r.s === s) return;
    setBusy(true); acts.current.push(a);
    setS(r.s); await play(r.ev); setBusy(false);
    return r.ev;
    if (r.s.phase === "escolha") setEngaged(false);
    if (r.s.phase === "fim") finish();
  };
  actRef.current = (a) => { void act(a); };
  useEffect(() => {
    dash.current?.setStatus({ phase: s.phase, room: s.room - depthIdx * 3, cleared: Math.max(0, s.cleared - depthIdx * 3), choices: s.phase === "escolha" ? offers(run.seed, s.room).map((k) => ({ k, icon: CHOICES.find((c) => c.key === k)!.icon })) : [], used: depthIdx === 0 ? s.used : [] });
  }, [s.phase, s.room, s.cleared, s.used, run.seed, dashReady, depthIdx]);
  const finish = async () => {
    { const h = dash.current?.hud(); runStats.current = { kills: h?.kills ?? 0, best: h?.best ?? 0, secs: Math.round((Date.now() - t0.current) / 1000) }; }
    setBusy(true);
    let r: Awaited<ReturnType<typeof finishDungeon>>;
    try { r = await finishDungeon(acts.current); }
    catch { setBusy(false); setSay("A conexão falhou ao guardar a masmorra. Toque em “Receber recompensa” para tentar de novo."); return; }
    setResult(r.error ? { win: false, gold: 0, essence: 0, drop: null, error: r.error } : { win: !!r.win, gold: r.gold ?? 0, essence: r.essence ?? 0, drop: r.drop ?? null, missions: r.missions ?? [], silver: r.silver ?? 0, runLv: r.runLv ?? 1, atlasLoot: r.atlasLoot ?? null, rare: r.rare ?? null });
    if (r.win) victoryJingle(); else sfx("loss"); if (r.drop) setTimeout(() => sfx("loot"), 600);
    setBusy(false);
  };

  const pops$ = (side: "pet" | "foe") => (
    <AnimatePresence>
      {pops.filter((p) => p.side === side).map((p, i) => (
        <motion.span key={p.id} className={`pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 whitespace-nowrap font-black drop-shadow-[0_2px_6px_#000] ${p.big ? "text-3xl" : "text-xl"}`}
          style={{ color: p.color }} initial={{ y: 10, opacity: 0, scale: 0.6 }} animate={{ y: -40 - i * 18, opacity: 1, scale: p.big ? 1.2 : 1 }} exit={{ opacity: 0, y: -70 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
          {p.text}
        </motion.span>))}
    </AnimatePresence>
  );
  const chips = (side: { bleed: number; weak: number; stun?: number; block: number }) => (
    <div className="mt-1 flex min-h-5 flex-wrap justify-center gap-1 text-[10px]">
      {side.block > 0 && <span className="rounded-full bg-[#78aaff33] px-1.5 text-[#cfe0ff]">🛡 {side.block}</span>}
      {side.bleed > 0 && <span className="rounded-full bg-[#ff453a33] px-1.5 text-[#ffb3ad]">🩸 {side.bleed}</span>}
      {side.weak > 0 && <span className="rounded-full bg-white/10 px-1.5">📉 {side.weak}</span>}
      {!!side.stun && <span className="rounded-full bg-[#ffd60a33] px-1.5 text-[#fff1a8]">💫</span>}
    </div>
  );

  if (!mounted) return null;
  const st = STAGES[run.stage];
  // Mapas sorteados usam a arte do tema (andar) que caiu.
  const artFloor = d.id > 200 ? (Math.floor((d.id - 200) / 20) || 1 + ((d.id - 200) % 12)) : d.id;
  return createPortal(
    <motion.div role="dialog" aria-modal aria-label={`Masmorra: ${d.name}`} className="fixed inset-0 isolate z-[90] flex flex-col overflow-hidden bg-[#09090c] text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {isAbyss
        ? <PixelBg key={heatName(abyssDepth(d.id - 100, s.room))} src={`/masmorra/abismo/${heatName(abyssDepth(d.id - 100, s.room)).toLowerCase()}.webp`} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60"
            fallback={<PixelBg src="/cards/masmorras/8.webp" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />} />
        : <PixelBg src={`/cards/masmorras/${artFloor}.webp`} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" fallback={<Image src={`/cards/masmorras/${artFloor}.webp`} fill alt="" unoptimized className="-z-20 object-cover opacity-60" />} />}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_50%_45%,transparent,#000_85%),linear-gradient(180deg,#000a,#0000_30%,#000e)]" />
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 film-grain opacity-10" />

      {/* Topo: andar e salas */}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/55 px-4 pb-2.5 pt-[calc(env(safe-area-inset-top)+12px)] backdrop-blur-md">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold tracking-[.35em] text-white/60">{s.mods?.label?.length ? `${s.mods.label.join(" · ")} · ` : ""}{isAbyss ? `🔥 ${heatName(abyssDepth(d.id - 100, s.room)).toUpperCase()} · PROFUNDIDADE ${abyssDepth(d.id - 100, s.room)}` : isMap && run.map ? `🗺️ MAPA TIER ${run.map.tier} · ${run.map.rarity.toUpperCase()} · +${mapQuantity(run.map)}% SAQUE` : `ANDAR ${d.id}`} · SALA {isAbyss ? (s.room % 3) + 1 : s.room + 1}/{isAbyss ? 3 : d.rooms.length} · ✦ {s.found}/{evList.length}</p>
          <p className="truncate font-display text-lg leading-tight sm:text-xl">{d.name}</p>
        </div>
        <div className="hidden gap-1.5 sm:flex" aria-label={`Sala ${s.room + 1} de ${d.rooms.length}`}>
          {d.rooms.map((r, i) => isAbyss && Math.floor(i / 3) !== Math.floor(s.room / 3) ? null : <span key={i} className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold" style={{ background: i < s.cleared ? A : i === s.room ? "#fff" : "#ffffff22", color: i <= s.room ? "#000" : "#fff8" }}>{r.boss ? "👑" : i + 1}</span>)}
        </div>
        <div className="flex gap-1.5">
        <button aria-label={muted ? "Ligar som" : "Silenciar"} className="rounded-full bg-black/50 px-2.5 py-2 text-[13px] backdrop-blur" onClick={() => { setSfxOff(!muted); setMuted(!muted); if (!muted) bossMusicStop(); else if (s.foe.boss && s.phase === "luta") bossMusicStart(d.id); }}>{muted ? "🔇" : "🔊"}</button>
        <button aria-label="Ver mapa" className="rounded-full bg-black/50 px-2.5 py-2 text-[13px] backdrop-blur" onClick={() => setMapOpen((v) => !v)}>🗺️</button>
        {!result && <button className="rounded-full bg-black/50 px-3 py-2 text-[12px] text-white/70 backdrop-blur" disabled={busy} onClick={() => { if (confirm("Fugir da masmorra? Você leva só parte do que conquistou.")) finish(); }}>Fugir</button>}
        </div>
      </header>
      {/* Run: nível, XP, ouro da run e bônus escolhidos */}
      <div className="relative z-10 mx-4 mt-2 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="rounded-full bg-[#64d2ff] px-2 py-0.5 font-bold text-black">NV {s.run.lv}</span>
        <span className="h-2 w-28 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full bg-[#64d2ff]" animate={{ width: `${Math.min(100, (s.run.xp / xpToNext(s)) * 100)}%` }} /></span>
        <span className="font-semibold text-[#ffd78d]">◉ {s.gold} na run</span>
        {s.run.greed > 0 && <span className="rounded-full bg-[#ff453a33] px-2 py-0.5 text-[#ffb3ad]">💰 ganância +{s.run.greed * 5}%</span>}
        <span className="flex flex-wrap gap-0.5">{s.run.boons.map((b, i) => <span key={i} title={BOONS.find((x) => x.key === b)?.name}><PixelImg src={`/cards/bonus/${b}.webp`} res={16} className="h-5 w-5 rounded" fallback={BOONS.find((x) => x.key === b)?.icon} /></span>)}</span>
      </div>
      <AnimatePresence>{lvFlash > 0 && <motion.div key={lvFlash} className="pointer-events-none absolute inset-x-0 top-1/3 z-40 text-center font-display text-6xl text-[#64d2ff] drop-shadow-[0_0_30px_#64d2ff]" initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, y: -30 }}>NÍVEL {lvFlash}!</motion.div>}</AnimatePresence>
      {/* Escolha de bônus ao subir de nível ou abrir baú */}
      <AnimatePresence>{s.run.picks > 0 && !result && !busy && lvFlash === 0 && evOpen === null && !evOut && (
        <motion.div key="boons" className="absolute inset-0 z-[35] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="w-full max-w-3xl text-center">
            <p className="text-[11px] font-bold tracking-[.35em] text-[#64d2ff]">ESCOLHA UM BÔNUS{s.run.picks > 1 ? ` (${s.run.picks})` : ""}</p>
            <p className="mt-1 text-[12px] text-white/50">Vale só nesta run. Bônus iguais se multiplicam.</p>
            <div className={`mt-4 grid gap-3 ${boonOffers(s).length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
              {boonOffers(s).map((k, i) => { const b = BOONS.find((x) => x.key === k)!, n = s.run.boons.filter((x) => x === k).length; return (
                <motion.button key={k} initial={{ y: 30, opacity: 0, rotateY: 90 }} animate={{ y: 0, opacity: 1, rotateY: 0 }} transition={{ delay: i * 0.08 }} whileHover={{ y: -4 }} whileTap={{ scale: 0.96 }}
                  onClick={() => act(`lv:${k}`)} className="rounded-2xl border border-[#64d2ff55] bg-[#0d0d10f0] p-4 text-center shadow-[0_0_30px_-10px_#64d2ff]">
                  <PixelImg src={`/cards/bonus/${b.key}.webp`} res={32} className="mx-auto h-24 w-24 rounded-xl" fallback={<span className="text-4xl">{b.icon}</span>} /><span className="mt-2 block font-display text-lg">{b.name}</span><span className="block text-[12.5px] text-white/65">{b.desc}</span>
                  {n > 0 && <span className="mt-1 block text-[11px] font-bold text-[#64d2ff]">Você já tem ×{n}</span>}
                </motion.button>); })}
            </div>
          </div>
        </motion.div>)}</AnimatePresence>
      <AnimatePresence>
        <AnimatePresence>
          {evOpen !== null && !result && evList[evOpen] && (() => {
            const k = evList[evOpen], E = EVENTS[k];
            const text = k === "inscricao" ? "Letras gastas, riscadas na pedra por alguém que passou antes de você." : E.text;
            return (
              <motion.div key="ev" className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.div role="dialog" aria-label={E.title} className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0d0d10f0] p-5 shadow-[0_0_60px_#0008]" initial={{ y: 30, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, opacity: 0 }}>
                  <p className="text-center text-5xl drop-shadow-[0_0_18px_#ffd60a55]">{E.icon}</p>
                  <p className="mt-2 text-center text-[10px] font-bold tracking-[.35em] text-white/50">DESCOBERTA</p>
                  <h3 className="mt-1 text-center font-display text-2xl">{E.title}</h3>
                  <p className="mt-3 text-center text-[14px] leading-relaxed text-white/75">{text}</p>
                  <div className="mt-5 grid gap-2">
                    {E.opts.map((o) => (
                      <button key={o.key} disabled={busy} className="rounded-2xl border border-white/10 bg-white/[.06] px-4 py-3 text-left transition hover:bg-white/[.12] active:scale-[.98]"
                        onClick={async () => { const i = evOpen; setEvOpen(null); const ev = await act(`ev:${i}:${o.key}`); if (ev) setEvOut({ title: E.title, icon: E.icon, lines: ev.map((e) => e.k === "say" ? e.t : e.k === "gold" ? `+${e.v} ouro` : e.k === "heal" ? `+${e.v} de vida` : e.k === "dmg" ? `−${e.v} de vida` : "").filter(Boolean) }); }}>
                        <span className="block font-bold">{o.label}</span>
                        <span className="block text-[12px] text-white/55">{o.hint}</span>
                      </button>))}
                    <button className="mt-1 text-[12px] text-white/45" onClick={() => setEvOpen(null)}>Voltar depois</button>
                  </div>
                </motion.div>
              </motion.div>);
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {evOut && !result && (
            <motion.div key="evout" className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0d0d10f0] p-5 text-center" initial={{ y: 30, scale: 0.95 }} animate={{ y: 0, scale: 1 }}>
                <p className="text-5xl">{evOut.icon}</p>
                <h3 className="mt-2 font-display text-2xl">{evOut.title}</h3>
                {evOut.lines.map((l, i) => <p key={i} className={i === 0 ? "mt-3 text-[15px] italic leading-relaxed text-white/90" : "mt-1 text-[13px] font-bold text-[#ffb21e]"}>{l}</p>)}
                <p className="mt-3 text-[11px] text-white/40">Guardado no 📖 diário de descobertas</p>
                <button className="mt-4 w-full rounded-2xl bg-white/10 py-3 font-bold" onClick={() => setEvOut(null)}>Continuar</button>
              </motion.div>
            </motion.div>)}
        </AnimatePresence>
        {mapOpen && !result && (
          <motion.div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] bottom-[calc(env(safe-area-inset-bottom)+200px)] z-20 overflow-y-auto bg-black/80 px-4 backdrop-blur-md"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="pt-3 text-center text-[11px] font-bold tracking-[.3em] text-white/55">{s.phase === "escolha" ? "ESCOLHA O PRÓXIMO CAMINHO NO MAPA" : "MAPA DA MASMORRA"}</p>
            <DungeonMap d={d} seed={run.seed} room={s.room} cleared={s.cleared} path={s.path} choosing={s.phase === "escolha"} busy={busy} onPick={(k) => { setMapOpen(false); act(k); }} />
          </motion.div>)}
      </AnimatePresence>

      {/* O mapa fica sempre montado (só some na luta): assim o jogo não reinicia do zero ao voltar da batalha. */}
        <div className={exploring ? "relative flex-1 min-h-0 px-2 pt-2" : "pointer-events-none invisible absolute inset-0 -z-10"} aria-hidden={!exploring}>
          {exploring && <SkillAndCombo dash={dash} onCast={() => dash.current?.attack()} />}
          {exploring && <div className="pointer-events-none absolute left-4 top-4 z-10 w-[min(20rem,70vw)] rounded-xl bg-black/60 p-2.5 backdrop-blur">
            <BigHp hp={s.pet.hp} max={s.pet.max} name={pet.name} />
            <p className="mt-1 text-[10px] text-white/50">Ataque automático no bicho mais perto · ⚡ {SKILL_NAME[run.dashSkill ?? "investida"]} no botão · elites vermelhas avisam antes de investir</p>
            <div className="mt-2 border-t border-white/10 pt-2">
              <p className="text-[10px] font-bold tracking-[.2em] text-white/45">🗺️ {MAP_NAMES[mapKindFor(d.id, (run.seed + depthIdx * 7919) >>> 0)].toUpperCase()}</p>
              {run.map?.mods.map((k) => <p key={k} className="text-[10.5px] text-[#d8b4fe]">• {MAP_MODS.find((x) => x.key === k)?.text}</p>)}
              {obj && obj.total > 0 && <p className="mt-0.5 text-[12px]" style={{ color: obj.done >= obj.total ? "#30d158" : "#ffd78d" }}>{obj.done >= obj.total ? "✓ Arena do chefe aberta" : `🗿 Acenda os altares: ${obj.done}/${obj.total}`}</p>}
              <p className="text-[11px] text-white/55">{s.phase === "luta" ? (d.rooms[s.room]?.boss ? "👑 Derrote o chefe" : "⚔️ Encontre o próximo inimigo") : s.phase === "escolha" ? "Escolha o caminho" : ""}</p>
            </div>
          </div>}
          {exploring && <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2">{pops$("pet")}</div>}
          <Dash key={depthIdx} cfg={dashCfg} apiRef={dash} paused={!exploring} onReady={() => setDashReady((n) => n + 1)} />
          <p className="pointer-events-none absolute bottom-3 left-3 z-10 hidden rounded-full bg-black/60 px-3 py-1 text-[11px] text-white/75 md:block">Setas/WASD para andar · Espaço: {SKILL_NAME[run.dashSkill ?? "investida"]} · encoste no inimigo para lutar</p>
          <p className="pointer-events-none absolute bottom-4 left-3 z-10 rounded-full bg-black/60 px-3 py-1 text-[11px] text-white/75 md:hidden">Arraste para andar · ⚡ {SKILL_NAME[run.dashSkill ?? "investida"]}</p>
        </div>
      {!exploring && (<>
      {/* Arena */}
      {/* Abismo: quanto mais fundo, mais fogo */}
      {isAbyss && (() => { const heat = Math.min(1, (abyssDepth(d.id - 100, s.room) - 1) / 12); return heat > 0 && <>
        <span aria-hidden className="pointer-events-none absolute inset-0 z-[4]" style={{ background: `radial-gradient(120% 80% at 50% 110%, rgba(255,60,0,${0.15 + heat * 0.45}), transparent 60%), linear-gradient(180deg, rgba(80,0,0,${heat * 0.35}), transparent 40%)`, mixBlendMode: "screen" }} />
        <motion.span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-1/3" style={{ background: "linear-gradient(0deg, #ff3b0066, transparent)" }} animate={{ opacity: [0.4 + heat * 0.3, 0.8, 0.4 + heat * 0.3] }} transition={{ repeat: Infinity, duration: 1.6 - heat * 0.6 }} />
      </>; })()}
      {/* Pouca vida: a borda da tela pulsa em vermelho */}
      {s.pet.hp > 0 && s.pet.hp < s.pet.max * 0.3 && !result && <motion.span aria-hidden className="pointer-events-none absolute inset-0 z-[5] shadow-[inset_0_0_120px_30px_#ff000066]" animate={{ opacity: [0.35, 1, 0.35] }} transition={{ repeat: Infinity, duration: 1.1 }} />}
      {/* Crítico: clarão */}
      <AnimatePresence>{critFlash > 0 && <motion.span key={critFlash} aria-hidden className="pointer-events-none absolute inset-0 z-[6] bg-white" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />}</AnimatePresence>
      {/* Entrada do chefe */}
      <AnimatePresence>{bossCard && (
        <motion.div key="boss" className="absolute inset-0 z-40 grid place-items-center bg-black/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }}>
          <div className="text-center">
            <motion.p className="text-[11px] font-bold tracking-[.6em] text-[#ff453a]" initial={{ opacity: 0, letterSpacing: "1.2em" }} animate={{ opacity: 1, letterSpacing: "0.6em" }} transition={{ duration: 0.6 }}>CHEFE</motion.p>
            <motion.p className="mt-2 font-display text-5xl uppercase text-white drop-shadow-[0_0_30px_#ff453a99] sm:text-7xl" initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.15 }}>👑 {bossCard}</motion.p>
            <motion.span className="mx-auto mt-4 block h-[2px] bg-[#ff453a]" initial={{ width: 0 }} animate={{ width: 260 }} transition={{ delay: 0.4, duration: 0.5 }} />
          </div>
        </motion.div>)}</AnimatePresence>
      <motion.div animate={zoom} className="relative flex flex-1 items-center justify-center"><ArenaAir floor={d.id} rage={(!!s.foe.enraged && s.foe.hp > 0) || (isAbyss && abyssDepth(d.id - 100, s.room) >= 4)} /><motion.div animate={shake} className="relative flex flex-1 items-center justify-center px-4">
        <SkillFx fx={fx} />
        <div className="grid w-full max-w-3xl grid-cols-2 items-end gap-6">
          <div className="relative text-center">
            <Shadow w={130} />
            {pops$("pet")}
            <motion.div animate={hitSide === "pet" ? { x: [-6, 6, 0], filter: ["brightness(2)", "brightness(1)"] } : lunge === "pet" ? { x: 70, scale: 1.08 } : { x: 0, scale: 1, y: [0, -4, 0] }} transition={lunge === "pet" ? { duration: 0.11 } : hitSide ? { duration: 0.25 } : { y: { repeat: Infinity, duration: 2.4, ease: "easeInOut" }, x: { duration: 0.2 } }}>
              <span className="mx-auto block w-[150px]"><PetWithGear gear={gear} size={150}><PixelSprite src={dashCfg.petUrl} size={150} res={44} className="mx-auto" fallback={<PetPortrait species={pet.species} stage={st} size={150} className="mx-auto" adventure />} /></PetWithGear></span>
            </motion.div>
            <p className="mt-1 text-[13px] font-semibold">{pet.name}</p>
            <Hp v={s.pet.hp} max={s.pet.max} color={s.pet.hp < s.pet.max * 0.3 ? RED : GREEN} label="Vida do mascote" />
            {chips(s.pet)}
          </div>
          <div className="relative text-center">
            {s.phase === "luta" && (
              <motion.div key={`${s.room}-${s.turn}`} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-xl border px-2 py-1 text-left text-[12px] font-semibold backdrop-blur"
                style={{ borderColor: s.intent.kind === "pesado" || s.charged ? RED : "#ffffff33", background: "#000a", color: s.intent.kind === "pesado" ? "#ffb3ad" : "#fff" }}
                title="O que o inimigo vai fazer no próximo turno">
                <SkillArt pixel res={16} skill={`intent-${s.intent.kind}`} icon={INTENT_ICON[s.intent.kind]} className="size-7" />
                <span><small className="block text-[9px] uppercase tracking-wide text-white/65">Próximo golpe</small>{s.intent.label}{s.intent.dmg ? ` · ${s.intent.dmg}${s.intent.hits > 1 ? `×${s.intent.hits}` : ""}` : ""}</span>
              </motion.div>)}
            <Shadow w={s.foe.boss ? 160 : 130} active={!!s.foe.enraged} />
            <SpeechBubble line={line} />
            {pops$("foe")}
            <motion.div key={s.room} initial={{ x: 60, opacity: 0 }} animate={hitSide === "foe" ? { x: [8, -8, 0], opacity: 1, filter: ["brightness(2.2)", "brightness(1)"] } : lunge === "foe" ? { x: -70, scale: 1.1, opacity: 1 } : s.foe.hp <= 0 ? { x: 0, opacity: 0.25, scale: 0.9, rotate: 8 } : { x: 0, opacity: 1, scale: [1, 1.03, 1] }} transition={lunge === "foe" ? { duration: 0.11 } : hitSide ? { duration: 0.3 } : { scale: { repeat: Infinity, duration: 2, ease: "easeInOut" }, default: { duration: 0.4 } }}
              className="relative mx-auto size-[150px]" style={{ filter: s.foe.hp <= 0 ? "grayscale(1)" : s.foe.enraged ? "drop-shadow(0 0 18px #ff453a) saturate(1.4) hue-rotate(-12deg)" : undefined }}>
              {s.foe.enraged && s.foe.hp > 0 && <RageAura />}
              <PixelSprite src={`/bestiario/${s.foe.beast}.webp`} size={150} res={s.foe.boss ? 56 : 44} flip fallback={<CreaturePortrait id={s.foe.beast} className="h-full w-full" />} />
            </motion.div>
            <p className="mt-1 text-[13px] font-semibold">{s.foe.boss ? "👑 " : ""}{s.foe.name}{s.foe.enraged && <span className="ml-1.5 rounded-full bg-[#ff453a] px-1.5 py-0.5 text-[10px] font-bold text-black">FÚRIA · FASE 2</span>}</p>
            <Hp v={s.foe.hp} max={s.foe.max} color={RED} label="Vida do inimigo" />
            {chips(s.foe)}
          </div>
        </div>
      </motion.div></motion.div>

      </>)}
      {/* Narração */}
      <AnimatePresence mode="wait"><motion.p key={say} className="px-4 text-center text-[14px] text-white/85" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{say}</motion.p></AnimatePresence>

      {/* Ações / escolhas / resultado */}
      <footer className="relative mx-auto w-full max-w-4xl shrink-0 overflow-y-auto px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 max-h-[58dvh] sm:px-5">
        {result ? (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rounded-[14px] border border-white/15 bg-black/70 p-5 text-center backdrop-blur-xl">
            <motion.p initial={{ scale: 3, opacity: 0, letterSpacing: "0.5em" }} animate={{ scale: 1, opacity: 1, letterSpacing: "0.05em" }} transition={{ type: "spring", stiffness: 200, damping: 13 }} className="font-display text-5xl uppercase drop-shadow-[0_0_24px_currentColor]" style={{ color: result.win ? A : "#ff8a80" }}>{result.error ? "Erro" : result.win ? "Vitória" : "Derrota"}</motion.p>
            <p className="mt-1 text-[14px] text-white/70">{result.error ?? `+${result.gold} ouro · +${result.essence} essência · ✦ ${s.found}/${evList.length} descobertas`}</p>
            {result.drop && (
              <motion.div initial={{ rotateY: 180, scale: 0.6, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} transition={{ delay: 0.4, type: "spring", stiffness: 120 }}
                className="mx-auto mt-4 w-fit rounded-[12px] border px-4 py-3" style={{ borderColor: TIER[result.drop.tier as keyof typeof TIER].color, boxShadow: `0 0 30px -8px ${TIER[result.drop.tier as keyof typeof TIER].color}` }}>
                <p className="text-[10px] font-bold tracking-[.3em]" style={{ color: TIER[result.drop.tier as keyof typeof TIER].color }}>SAQUE {TIER[result.drop.tier as keyof typeof TIER].label.toUpperCase()}</p>
                <p className="mt-1 text-[16px] font-semibold">{result.drop.name}</p>
              </motion.div>)}
            {!result.error && <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {[["⏱", `${Math.floor(runStats.current.secs / 60)}:${String(runStats.current.secs % 60).padStart(2, "0")}`, "tempo"], ["☠", runStats.current.kills, "abates"], ["🔥", runStats.current.best, "maior combo"], ["⚔️", s.tally.hits, "golpes no duelo"], ["👑", s.tally.bosses, "chefes"], ["⭐", result.runLv, "nível da run"]].map(([i, v, l], k) => (
                <motion.div key={String(l)} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 + k * 0.08 }} className="rounded-xl bg-white/[.06] px-2 py-2">
                  <p className="text-[18px] font-bold leading-none">{i} {v}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-white/50">{l}</p></motion.div>))}
            </div>}
            {!result.error && <p className="mt-2 text-[13px]"><span className="text-[#64d2ff]">Run: nível {result.runLv}</span> · <span className="text-[#d6dce4]">🥈 +{result.silver} de Prata</span></p>}
            {result.rare?.egg && <motion.div initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: .5 }} className="mt-3 rounded-xl border border-[#ffd60a] bg-[#ffd60a22] px-3 py-3 text-center text-[14px] shadow-[0_0_30px_#ffd60a55]">🥚✨ <b>OVO RARO!</b> Nasceu um <b>{result.rare.egg.name}</b>, mascote exclusivo de evento.{result.rare.egg.duplicate ? " (Repetido: virou +300 de essência.)" : " Ative na sua coleção."}</motion.div>}
            {result.rare?.relic && <motion.div initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: .5, delay: .2 }} className="mt-3 rounded-xl border border-[#bf5af2] bg-[#bf5af222] px-3 py-3 text-center text-[14px] shadow-[0_0_30px_#bf5af255]">💎 <b>RELÍQUIA!</b> {result.rare.relic.name}: item lendário que não sai na loja nem no saque comum. Já está no seu arsenal.</motion.div>}
            {result.atlasLoot && <div className="mt-3 rounded-lg bg-[#bf5af218] px-3 py-2 text-[13px]">🗺️ O guardião derrubou <b>{result.atlasLoot.maps}</b> mapa(s){result.atlasLoot.tierUp ? " (um de tier acima!)" : ""}{Object.entries(result.atlasLoot.orbs).map(([k, n]) => ` · ${ORBS[k as keyof typeof ORBS].icon} ${n}`).join("")}</div>}
            {!!result.missions?.length && <div className="mt-4 space-y-1.5 text-left">{result.missions.map((m, i) => (
              <motion.p key={i} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.8 + i * 0.2 }} className="flex items-center gap-2 rounded-lg bg-[#30d15818] px-3 py-2 text-[13px]">
                <span>{m.icon}</span><span className="flex-1">Missão cumprida: {m.text}</span><b style={{ color: A }}>+{m.gold}</b></motion.p>))}</div>}
            <button className="btn btn-accent mt-5 w-full" onClick={onClose}>Voltar ao reino</button>
          </motion.div>
        ) : exploring ? (
          s.phase === "escolha" ? (
            <div>
              <div className="mb-2 flex flex-wrap justify-center gap-2">
                <button disabled={busy || s.gold < chestCost(s, d)} onClick={() => act("chest")} className="rounded-xl border border-[#ffd60a55] bg-[#ffd60a14] px-3 py-2 text-[12.5px] font-bold disabled:opacity-40">🧰 Abrir baú · ◉ {chestCost(s, d)} <span className="font-normal text-white/50">(ganha um bônus)</span></button>
                <button disabled={busy || s.run.greed >= 10} onClick={() => act("greed")} className="rounded-xl border border-[#ff453a55] bg-[#ff453a14] px-3 py-2 text-[12.5px] font-bold disabled:opacity-40">💰 Santuário da Ganância <span className="font-normal text-white/50">(+ouro, inimigos +5%)</span></button>
              </div>
              <p className="mb-2 text-center text-[12px] text-white/60">Inimigo vencido! Escolha como seguir para {d.rooms[s.room + 1]?.boss ? "o chefe 👑" : "a próxima sala"}:</p>
              <RoomChoices choices={offers(run.seed, s.room)} disabled={busy} onChoose={act} />
            </div>
          ) : s.phase === "fim" ? (
            <div className="text-center">
              <p className="mb-2 text-[13px] text-white/70">{s.win ? "O chefe caiu! A masmorra é sua." : "A masmorra acabou."}</p>
              <button className="btn btn-accent w-full" disabled={busy} onClick={() => finish()}>{busy ? "Guardando…" : "Receber recompensa"}</button>
            </div>
          ) : <p className="text-center text-[12px] text-white/50">Siga a seta ➤ até {d.rooms[s.room]?.boss ? "o chefe 👑" : "o próximo inimigo"} e encoste nele para lutar.</p>
        ) : s.phase === "escolha" ? (
          <div>
            <p className="mb-2 text-center text-[12px] tracking-[.2em] text-white/60">ESCOLHA O CAMINHO</p>
            <RoomChoices choices={offers(run.seed, s.room)} disabled={busy} onChoose={act} />
          </div>
        ) : s.phase === "luta" ? (<>
          <TurnDie v={s.die} rollId={rollId + s.room * 1000} rerolls={s.rerolls} disabled={busy} onReroll={() => act("rr")} />
          {Object.values(s.bag ?? {}).some((n) => n > 0) && <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] font-bold text-white/50">🎒</span>
            {BAG.filter((b) => (s.bag?.[b.key] ?? 0) > 0).map((b) => (
              <motion.button key={b.key} whileTap={{ scale: 0.92 }} title={b.desc} disabled={busy} onClick={() => act(`use:${b.key}`)}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-[12px] font-semibold disabled:opacity-40">
                <Art src={`/mochila/${b.key}.webp`} className="h-5 w-5 object-contain" fallback={<span>{b.icon}</span>} />{b.name}<span className="rounded bg-white/10 px-1 text-[10px]">×{s.bag[b.key]}</span></motion.button>))}
          </div>}
          {(() => { const rule = bjRule(s, d), hot = rule.fire || rule.dealer, col = rule.dealer ? "#ff453a" : rule.fire ? "#ff7a1a" : rule.key === "alvo" ? "#bf5af2" : "#ffd60a"; return (
          <div className="relative mb-3 overflow-hidden rounded-xl border px-3 py-2" style={{ borderColor: col + "55", background: col + "10" }}>
            {(hot || rule.key === "alvo") && <PixelFire heat={rule.dealer ? 0.95 : rule.fire ? 0.75 : 0.4} w={96} h={20} className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 w-full opacity-60" />}
            <div className="relative flex flex-wrap items-center justify-center gap-2">
              <span className="text-[12px] font-bold" style={{ color: col }} title={rule.desc}>{rule.dealer ? "🃏" : rule.fire ? "🔥" : rule.key === "alvo" ? "🎯" : "🎰"} {rule.name}</span>
              <motion.span key={bj?.id ?? 0} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className={`min-w-16 rounded-lg px-2 py-1 text-center font-display text-xl ${bj?.bust ? "bg-[#ff453a] text-black" : (s.pot ?? 0) === rule.target ? "bg-[#ffd60a] text-black" : "bg-black/60"}`}>{bj?.bust ? "💥" : s.pot ?? 0}<span className="text-[11px] opacity-60">/{rule.target}</span></motion.span>
              {bj && !bj.bust && <span className="text-[11px] text-white/70">+{bj.v}{rule.fire ? " (d8)" : ""}</span>}
              <button className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-[12px] font-bold disabled:opacity-40" disabled={busy} onClick={() => act("bj")}>Puxar 🎲</button>
              <button className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-bold text-black disabled:opacity-40" style={{ background: col }} disabled={busy || !(s.pot > 0)} onClick={() => act("cobrar")}><SkillArt pixel res={16} skill="cobrar" icon="🎰" className="size-6 text-white" /> Cobrar</button>
            </div>
            <p className="relative mt-1 text-center text-[10.5px] text-white/60">{rule.desc}</p>
            <AnimatePresence>{bjd && <motion.p key={bjd.id} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="relative mt-1 text-center text-[12px] font-bold" style={{ color: bjd.result === "ganhou" ? "#30d158" : bjd.result === "perdeu" ? "#ff453a" : "#fff" }}>
              🃏 Chefe: {bjd.dealer}{bjd.bust ? " (estourou!)" : ""} · você {bjd.result === "ganhou" ? "ganhou a mão" : bjd.result === "perdeu" ? "perdeu a mão" : "empatou"}</motion.p>}</AnimatePresence>
          </div>); })()}
          <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-black/65 p-1.5 backdrop-blur-sm sm:grid-cols-8 lg:grid-cols-7">
            {available(s, run.stage).filter((a) => a.key !== "cobrar").map((a) => (
              <motion.button key={a.key} whileTap={{ scale: 0.96 }} disabled={busy || !a.ready} onClick={() => act(a.key)} title={a.desc}
                aria-label={`${a.name}. ${a.desc}${a.left ? ` Recarga: ${a.left} turnos.` : ""}`}
                className="group relative isolate flex min-h-14 items-end justify-center overflow-hidden rounded-lg border border-white/15 bg-[#101014] px-1 pb-1.5 text-center hover:border-[#ffb21e] focus-visible:outline-2 focus-visible:outline-[#ffb21e] disabled:opacity-60 sm:min-h-[70px]">
                <SkillArt pixel res={32} skill={a.key} icon={a.icon} className="!absolute inset-0 -z-20 rounded-none transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none" />
                <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/35 to-transparent" />
                <span className="text-[10.5px] font-semibold leading-tight drop-shadow-sm">{a.name}</span>
                {a.left > 0 && <span className="absolute right-1 top-1 rounded-md bg-black/90 px-1.5 font-mono text-[12px] font-bold text-[#ffdb85]">{a.left}</span>}
              </motion.button>
            ))}
          </div></>
        ) : <p className="text-center text-white/60">Contando os despojos…</p>}
      </footer>
    </motion.div>,
    document.body,
  );
}
