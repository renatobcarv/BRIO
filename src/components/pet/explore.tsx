"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { CreaturePortrait } from "@/components/body/creature-portrait";
import { CHOICES, offers, type ChoiceKey, type State } from "@/lib/combat";
import { around, visible, type Layout, type Pt } from "@/lib/explore";
import type { Dungeon } from "@/lib/dungeon";
import { sfx } from "@/lib/sfx";
import { PetPortrait } from "./portrait";
import { STAGES } from "@/lib/pet";

const key = (p: Pt) => `${p.x},${p.y}`;
const ICON = Object.fromEntries(CHOICES.map((c) => [c.key, c.icon])) as Record<ChoiceKey, string>;

/** Masmorra vista de cima: ande pela grade, a névoa some, encoste no inimigo para lutar e pise no caminho que quiser. */
export function Explore({ map, d, s, seed, species, stage, onEngage, onPick, onSay, busy }: {
  map: Layout; d: Dungeon; s: State; seed: number; species: string; stage: number; busy: boolean;
  onEngage: () => void; onPick: (k: ChoiceKey) => void; onSay: (t: string) => void;
}) {
  const [pos, setPos] = useState<Pt>(map.start);
  const [foePos, setFoePos] = useState<Pt[]>(map.foes);
  const [dust, setDust] = useState<{ id: number; p: Pt }[]>([]);
  const dustId = useRef(0);
  const [seen, setSeen] = useState<Set<string>>(() => visible(map.grid, map.start));
  const [box, setBox] = useState({ w: 360, h: 420 });
  const wrap = useRef<HTMLDivElement>(null);
  const vis = useMemo(() => visible(map.grid, pos), [map.grid, pos]);
  useEffect(() => { setSeen((old) => { const n = new Set(old); vis.forEach((k) => n.add(k)); return n; }); }, [vis]);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect();
  }, []);
  const tile = Math.max(24, Math.min(44, Math.floor(Math.min(box.w / 13, box.h / 11))));

  // Caminhos que surgem onde o inimigo caiu (escolha entre salas).
  const choiceTiles = useMemo(() => {
    if (s.phase !== "escolha") return [] as { p: Pt; k: ChoiceKey }[];
    const opts = offers(seed, s.room), spots = around(map.grid, foePos[s.room] ?? map.foes[s.room], opts.length);
    return opts.slice(0, spots.length).map((k, i) => ({ p: spots[i], k }));
  }, [s.phase, s.room, seed, map, foePos]);

  const move = useCallback((dx: number, dy: number) => {
    if (busy) return;
    const n = { x: pos.x + dx, y: pos.y + dy };
    if (map.grid[n.y]?.[n.x] !== 0) return;
    const foeIdx = foePos.findIndex((f) => f.x === n.x && f.y === n.y);
    if (foeIdx >= 0 && foeIdx >= s.cleared) {
      if (foeIdx === s.room && s.phase === "luta") { sfx("charge"); onEngage(); return; }
      if (s.phase === "escolha") { onSay("Escolha um caminho antes de seguir: fogueira, baú, forja ou santuário."); return; }
      onSay(foeIdx === d.rooms.length - 1 ? "A porta do chefe está selada. Vença os outros primeiro." : "Uma presença dorme aqui. Enfrente o inimigo anterior antes."); return;
    }
    const ch = choiceTiles.find((c) => c.p.x === n.x && c.p.y === n.y);
    if (ch) { onPick(ch.k); return; }
    sfx("step"); const id = ++dustId.current; setDust((x) => [...x.slice(-6), { id, p: pos }]); setTimeout(() => setDust((x) => x.filter((y) => y.id !== id)), 500); setPos(n);
  }, [busy, pos, map, s, choiceTiles, onEngage, onPick, onSay, d.rooms.length, foePos]);

  // O inimigo da vez, quando te vê, anda na sua direção (como as gosmas do Dungeon Dash) e a luta começa ao encostar.
  useEffect(() => {
    if (busy || s.phase !== "luta") return;
    const i = s.room, f = foePos[i]; if (!f || !vis.has(key(f))) return;
    const t = setTimeout(() => {
      const dx = Math.sign(pos.x - f.x), dy = Math.sign(pos.y - f.y);
      const tryStep = (q: Pt) => map.grid[q.y]?.[q.x] === 0 && !foePos.some((o, j) => j !== i && o.x === q.x && o.y === q.y);
      const cand = Math.abs(pos.x - f.x) >= Math.abs(pos.y - f.y) ? [{ x: f.x + dx, y: f.y }, { x: f.x, y: f.y + dy }] : [{ x: f.x, y: f.y + dy }, { x: f.x + dx, y: f.y }];
      const q = cand.find((c) => (c.x !== f.x || c.y !== f.y) && tryStep(c));
      if (!q) return;
      if (q.x === pos.x && q.y === pos.y) { sfx("charge"); onEngage(); return; }
      setFoePos((arr) => arr.map((o, j) => (j === i ? q : o)));
    }, 650);
    return () => clearTimeout(t);
  }, [busy, s.phase, s.room, foePos, pos, vis, map.grid, onEngage]);

  // Teclado (setas e WASD) e deslize do dedo.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const m: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }; const v = m[e.key]; if (v) { e.preventDefault(); move(v[0], v[1]); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [move]);
  const touch = useRef<Pt | null>(null);
  const moveRef = useRef(move); moveRef.current = move;

  const cam = { x: box.w / 2 - (pos.x + 0.5) * tile, y: box.h / 2 - (pos.y + 0.5) * tile };
  const foesLeft = d.rooms.length - s.cleared;
  return (
    <div className="flex h-full flex-col">
      <div ref={wrap} className="relative flex-1 overflow-hidden touch-none select-none"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => { const t = touch.current; if (!t) return; const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) { if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0); else move(0, Math.sign(dy)); } touch.current = null; }}>
        <motion.div className="absolute left-0 top-0" animate={{ x: cam.x, y: cam.y }} transition={{ type: "tween", duration: 0.14 }} style={{ width: map.w * tile, height: map.h * tile }}>
          {map.grid.map((row, y) => row.map((c, x) => {
            const k = `${x},${y}`, on = vis.has(k), was = seen.has(k);
            if (!was) return null;
            const dist = Math.hypot(x - pos.x, y - pos.y), light = on ? Math.max(0.45, 1 - dist / 7) : 0.28;
            const wallFace = c === 1 && map.grid[y + 1]?.[x] === 0;
            return <i key={k} className="absolute block" style={{ left: x * tile, top: y * tile, width: tile, height: tile,
              background: c === 0 ? ((x + y) % 2 ? "#2b2420" : "#28211d") : wallFace ? "linear-gradient(180deg,#4a3f36 0%,#2a221d 70%,#1a1512 100%)" : "#0d0b0a",
              boxShadow: c === 0 ? "inset 0 0 0 1px rgba(0,0,0,.25)" : undefined, filter: `brightness(${light}) saturate(${on ? 1 : 0.5})`, transition: "filter .35s ease" }} />;
          }))}
          {map.decor.map((dc, i) => seen.has(key(dc.p)) && (
            <span key={i} className="absolute grid place-items-center" style={{ left: dc.p.x * tile, top: dc.p.y * tile, width: tile, height: tile, fontSize: tile * 0.55, opacity: vis.has(key(dc.p)) ? 1 : 0.35 }}>
              {dc.kind === "tocha" ? <span className="torch">🔥</span> : dc.kind === "ossos" ? "🦴" : "🗿"}
            </span>))}
          {foePos.map((f, i) => i >= s.cleared && seen.has(key(f)) && (
            <motion.span key={i} className="absolute grid place-items-center rounded-full transition-[left,top] duration-300" style={{ left: f.x * tile, top: f.y * tile, width: tile, height: tile, opacity: vis.has(key(f)) ? 1 : 0.4,
              boxShadow: i === s.room ? "0 0 14px #ff453a" : undefined, background: i === s.room ? "#ff453a22" : undefined }}
              animate={i === s.room && vis.has(key(f)) ? { scale: [1, 1.08, 1] } : {}} transition={{ repeat: Infinity, duration: 1.2 }}>
              <span className="block" style={{ width: tile * 0.92, height: tile * 0.92, filter: i > s.room ? "grayscale(.8) brightness(.6)" : undefined }}><CreaturePortrait id={d.rooms[i].beast} className="h-full w-full" /></span>
              {d.rooms[i].boss && <span className="absolute -top-2 text-[12px]">👑</span>}
            </motion.span>))}
          {choiceTiles.map((c) => (
            <motion.span key={c.k} className="absolute grid place-items-center rounded-[6px] border" style={{ left: c.p.x * tile, top: c.p.y * tile, width: tile, height: tile, fontSize: tile * 0.6, borderColor: "#ffb21e", background: "#ffb21e22", boxShadow: "0 0 12px #ffb21e88" }}
              initial={{ scale: 0 }} animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} title={CHOICES.find((x) => x.key === c.k)?.name}>
              {ICON[c.k]}
            </motion.span>))}
          {dust.map((p) => <motion.i key={p.id} className="pointer-events-none absolute rounded-full bg-[#c9b79c]" style={{ left: (p.p.x + 0.5) * tile - 4, top: (p.p.y + 0.8) * tile - 4, width: 8, height: 8 }} initial={{ opacity: 0.6, scale: 0.6 }} animate={{ opacity: 0, scale: 2.2, y: -6 }} transition={{ duration: 0.5 }} />)}
          <motion.span className="absolute z-10 grid place-items-center" animate={{ left: pos.x * tile, top: pos.y * tile }} transition={{ type: "tween", duration: 0.14 }} style={{ width: tile, height: tile }}>
            <span className="absolute inset-[-120%] rounded-full" style={{ background: "radial-gradient(circle, #ffb21e22, transparent 60%)" }} />
            <PetPortrait species={species} stage={STAGES[stage]} size={Math.round(tile * 1.15)} />
          </motion.span>
        </motion.div>
        <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[11px] text-white/80 backdrop-blur">{foesLeft > 0 ? `${foesLeft} inimigo${foesLeft > 1 ? "s" : ""} na masmorra` : "Masmorra limpa"}</div>
      </div>
      {/* Direcional na tela (celular) */}
      <div className="mx-auto mt-2 grid w-[168px] grid-cols-3 gap-1.5 pb-1 md:hidden" aria-label="Direcional">
        <span /><Pad label="Cima" onStep={() => moveRef.current(0, -1)}>▲</Pad><span />
        <Pad label="Esquerda" onStep={() => moveRef.current(-1, 0)}>◀</Pad>
        <Pad label="Baixo" onStep={() => moveRef.current(0, 1)}>▼</Pad>
        <Pad label="Direita" onStep={() => moveRef.current(1, 0)}>▶</Pad>
      </div>
      <p className="hidden pb-1 text-center text-[11px] text-white/45 md:block">Ande com as setas ou WASD. Encoste no inimigo para lutar.</p>
    </div>
  );
}

/** Botão do direcional: toque anda um passo; segurar continua andando. */
function Pad({ label, onStep, children }: { label: string; onStep: () => void; children: React.ReactNode }) {
  const t = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (t.current) clearInterval(t.current); t.current = null; };
  useEffect(() => stop, []);
  return (
    <button aria-label={label} className="h-12 rounded-[10px] bg-white/10 text-lg active:bg-white/25"
      onPointerDown={(e) => { e.preventDefault(); onStep(); stop(); t.current = setInterval(onStep, 170); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>{children}</button>
  );
}
