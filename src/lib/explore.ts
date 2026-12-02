// Exploração da masmorra em grade (vista de cima), gerada pelo rot.js a partir da semente da entrada.
// É só a camada de movimento: o combate e as escolhas continuam no motor validado pelo servidor (combat.ts).
import { Map as RotMap, RNG, FOV } from "rot-js";

export type Cell = 0 | 1; // 0 = chão, 1 = parede
export type Pt = { x: number; y: number };
export type Room = { x0: number; y0: number; x1: number; y1: number };
export type MapKind = "labirinto" | "ruinas" | "caverna" | "fortaleza";
export type Layout = { w: number; h: number; grid: Cell[][]; start: Pt; foes: Pt[]; events: Pt[]; rooms: Room[]; decor: { p: Pt; kind: "tocha" | "ossos" | "pilar" }[]; kind: MapKind; altars: Pt[]; bossRoom: Room | null };
export const W = 44, H = 28;
export const MAP_NAMES: Record<MapKind, string> = { labirinto: "Labirinto", ruinas: "Ruínas", caverna: "Caverna", fortaleza: "Fortaleza" };
/** Tipo de mapa de cada andar (o Abismo sorteia). */
export function mapKindFor(floor: number, seed: number): MapKind {
  const byFloor: Record<number, MapKind> = { 1: "caverna", 2: "ruinas", 3: "fortaleza", 4: "labirinto", 5: "caverna", 6: "ruinas", 7: "fortaleza", 8: "labirinto", 9: "caverna", 10: "ruinas", 11: "fortaleza", 12: "labirinto" };
  return byFloor[floor] ?? (["labirinto", "ruinas", "caverna", "fortaleza"] as MapKind[])[(seed >>> 3) % 4];
}

const rect = (x0: number, y0: number, x1: number, y1: number): Room => ({ x0, y0, x1, y1 });
const carve = (g: Cell[][], r: Room) => { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (y > 0 && y < H - 1 && x > 0 && x < W - 1) g[y][x] = 0; };
const center = (r: Room): Pt => ({ x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) });
const areaOf = (r: Room) => (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1);

/** Gera a grade e as salas conforme o tipo de mapa. */
function build(kind: MapKind): { grid: Cell[][]; rooms: Room[] } {
  const grid: Cell[][] = Array.from({ length: H }, () => Array<Cell>(W).fill(1));
  if (kind === "labirinto" || kind === "ruinas") {
    const gen = kind === "labirinto"
      ? new RotMap.Digger(W, H, { roomWidth: [4, 8], roomHeight: [3, 6], corridorLength: [2, 6], dugPercentage: 0.32 })
      : new RotMap.Uniform(W, H, { roomWidth: [5, 10], roomHeight: [4, 7], roomDugPercentage: 0.45 });
    gen.create((x, y, v) => { grid[y][x] = v ? 1 : 0; });
    return { grid, rooms: gen.getRooms().map((r) => rect(r.getLeft(), r.getTop(), r.getRight(), r.getBottom())) };
  }
  if (kind === "fortaleza") {
    // Linha de arenas ligadas por um corredor, câmaras laterais para os altares e a arena do chefe no fim.
    const rooms: Room[] = []; let x = 2;
    const mid = Math.floor(H / 2);
    while (x < W - 12) {
      const w = 5 + Math.floor(RNG.getUniform() * 3), h = 5 + Math.floor(RNG.getUniform() * 4), y0 = mid - Math.floor(h / 2) + Math.floor(RNG.getUniform() * 5) - 2;
      const r = rect(x, Math.max(1, y0), Math.min(W - 2, x + w), Math.min(H - 2, y0 + h)); rooms.push(r); carve(grid, r);
      // Câmara lateral (alternando em cima e embaixo), ligada por um corredor curto.
      const up = rooms.length % 2 === 0, cx = Math.floor((r.x0 + r.x1) / 2), side = up ? rect(cx - 2, 2, cx + 2, 5) : rect(cx - 2, H - 6, cx + 2, H - 3);
      carve(grid, side); carve(grid, up ? rect(cx, 5, cx, r.y0) : rect(cx, r.y1, cx, H - 6)); rooms.push(side);
      x = r.x1 + 3 + Math.floor(RNG.getUniform() * 2);
    }
    const boss = rect(W - 11, mid - 6, W - 3, mid + 6); carve(grid, boss); rooms.push(boss);
    // Corredor principal de 2 de largura.
    carve(grid, rect(3, mid, W - 4, mid + 1));
    return { grid, rooms };
  }
  // Caverna: autômato celular, depois tudo conectado.
  const cav = new RotMap.Cellular(W, H);
  cav.randomize(0.48);
  for (let i = 0; i < 4; i++) cav.create();
  cav.connect((x, y, v) => { grid[y][x] = v ? 0 : 1; }, 1);
  for (let x = 0; x < W; x++) { grid[0][x] = 1; grid[H - 1][x] = 1; } for (let y = 0; y < H; y++) { grid[y][0] = 1; grid[y][W - 1] = 1; }
  return { grid, rooms: [] };
}

/** Distância andando (BFS) a partir de um ponto. */
function walk(g: Cell[][], from: Pt) {
  const d: number[][] = Array.from({ length: H }, () => Array<number>(W).fill(-1)), q: Pt[] = [from]; d[from.y][from.x] = 0;
  for (let i = 0; i < q.length; i++) { const p = q[i]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + dx, y = p.y + dy; if (g[y]?.[x] === 0 && d[y][x] < 0) { d[y][x] = d[p.y][p.x] + 1; q.push({ x, y }); } } }
  return d;
}

/**
 * Gera o mapa com propósito: tipo de mapa por andar, inimigos cada vez mais longe (a pé), o chefe na maior sala distante
 * e 3 altares que precisam ser ativados para abrir a arena do chefe.
 */
export function layout(seed: number, foes: number, nEvents = 0, kind?: MapKind): Layout {
  RNG.setSeed(seed || 1);
  const k = kind ?? "labirinto";
  let { grid, rooms } = build(k);
  // Caverna (sem salas): cria "salas" em pontos bem espalhados do chão alcançável.
  const floor: Pt[] = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (grid[y][x] === 0) floor.push({ x, y });
  if (!floor.length) { grid = build("labirinto").grid; rooms = build("labirinto").rooms; }
  if (!rooms.length) {
    const pts: Pt[] = [floor[Math.floor(RNG.getUniform() * floor.length)]];
    while (pts.length < 9) { let best = floor[0], bd = -1; for (const p of floor) { const m = Math.min(...pts.map((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y))); if (m > bd) { bd = m; best = p; } } pts.push(best); }
    rooms = pts.map((p) => rect(p.x - 1, p.y - 1, p.x + 1, p.y + 1));
  }
  const start = (() => { const c = center(rooms[0]); return grid[c.y]?.[c.x] === 0 ? c : floor[0]; })();
  const dist = walk(grid, start);
  const reach = (p: Pt) => (dist[p.y]?.[p.x] ?? -1) >= 0;
  const cand = rooms.slice(1).map((r) => ({ r, c: center(r) })).filter((o) => reach(o.c) || (o.c = floorNear(grid, o.r, dist)!, !!o.c));
  cand.sort((a, b) => dist[a.c.y][a.c.x] - dist[b.c.y][b.c.x]);
  // Chefe: a sala grande mais distante. Os outros inimigos, em ordem de distância.
  const far = cand.slice(Math.floor(cand.length / 2));
  const bossC = far.length ? far.reduce((m, o) => (areaOf(o.r) > areaOf(m.r) ? o : m), far[far.length - 1]) : cand[cand.length - 1];
  const rest = cand.filter((o) => o !== bossC);
  const picks: Pt[] = [];
  for (let i = 0; i < foes - 1; i++) { const o = rest[Math.min(rest.length - 1, Math.round(((i + 1) / foes) * (rest.length - 1)))] ?? bossC; picks.push(o.c); }
  if (foes > 0) picks.push(bossC?.c ?? start);
  // Altares: nas salas que sobraram, longe do início.
  const used = new Set(picks.map((p) => `${p.x},${p.y}`)); used.add(`${start.x},${start.y}`);
  const free = rest.filter((o) => !used.has(`${o.c.x},${o.c.y}`)).sort((a, b) => dist[b.c.y][b.c.x] - dist[a.c.y][a.c.x]);
  const altars: Pt[] = [];
  for (const o of free) { if (altars.length >= 3) break; const p = floorNear(grid, o.r, dist, used); if (p) { altars.push(p); used.add(`${p.x},${p.y}`); } }
  const decor: Layout["decor"] = [];
  for (const r of rooms) { const p = { x: r.x0, y: r.y0 }; const u = RNG.getUniform(); if (grid[p.y]?.[p.x] === 0) decor.push({ p, kind: u < 0.5 ? "tocha" : u < 0.8 ? "ossos" : "pilar" }); }
  const events: Pt[] = [];
  const pool = [...free.slice(3), ...rest];
  for (let i = 0; i < nEvents && pool.length; i++) { const p = floorNear(grid, pool[i % pool.length].r, dist, used); if (p) { events.push(p); used.add(`${p.x},${p.y}`); } }
  return { w: W, h: H, grid, start, foes: picks, events, rooms, decor, kind: k, altars, bossRoom: bossC?.r ?? null };
}
/** Uma célula de chão alcançável dentro da sala (de preferência num canto), que ainda não foi usada. */
function floorNear(g: Cell[][], r: Room, dist: number[][], used = new Set<string>()): Pt | null {
  const cs: Pt[] = [{ x: r.x1, y: r.y1 }, { x: r.x0 + 1, y: r.y1 }, { x: r.x1, y: r.y0 + 1 }, { x: r.x0 + 1, y: r.y0 + 1 }, center(r)];
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) cs.push({ x, y });
  return cs.find((p) => g[p.y]?.[p.x] === 0 && (dist[p.y]?.[p.x] ?? -1) >= 0 && !used.has(`${p.x},${p.y}`)) ?? null;
}

/** Células visíveis a partir de um ponto (sombra precisa do rot.js). */
export function visible(g: Cell[][], from: Pt, radius = 5) {
  const fov = new FOV.PreciseShadowcasting((x, y) => g[y]?.[x] === 0);
  const out = new Set<string>();
  fov.compute(from.x, from.y, radius, (x, y) => out.add(`${x},${y}`));
  return out;
}

/** Células livres ao redor de um ponto, para os caminhos (fogueira, baú…) surgirem onde o inimigo caiu. */
export function around(g: Cell[][], p: Pt, n: number): Pt[] {
  const out: Pt[] = [];
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1], [-2, 0], [2, 0]]) {
    const q = { x: p.x + dx, y: p.y + dy };
    if (g[q.y]?.[q.x] === 0) out.push(q);
    if (out.length >= n) break;
  }
  return out;
}
