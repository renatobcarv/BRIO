// Exploração da masmorra em grade (vista de cima), gerada pelo rot.js a partir da semente da entrada.
// É só a camada de movimento: o combate e as escolhas continuam no motor validado pelo servidor (combat.ts).
import { Map as RotMap, RNG, FOV } from "rot-js";

export type Cell = 0 | 1; // 0 = chão, 1 = parede
export type Pt = { x: number; y: number };
export type Layout = { w: number; h: number; grid: Cell[][]; start: Pt; foes: Pt[]; decor: { p: Pt; kind: "tocha" | "ossos" | "pilar" }[] };
export const W = 44, H = 28;

/** Gera o mapa: salas ligadas por corredores; inimigos em salas cada vez mais longe do início; o chefe na mais distante. */
export function layout(seed: number, foes: number): Layout {
  RNG.setSeed(seed || 1);
  const grid: Cell[][] = Array.from({ length: H }, () => Array<Cell>(W).fill(1));
  const dig = new RotMap.Digger(W, H, { roomWidth: [4, 8], roomHeight: [3, 6], corridorLength: [2, 6], dugPercentage: 0.32 });
  dig.create((x, y, v) => { grid[y][x] = v ? 1 : 0; });
  const rooms = dig.getRooms().map((r) => ({ c: { x: Math.floor((r.getLeft() + r.getRight()) / 2), y: Math.floor((r.getTop() + r.getBottom()) / 2) }, r }));
  const start = rooms[0].c;
  const dist = (a: Pt, b: Pt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const others = rooms.slice(1).sort((a, b) => dist(a.c, start) - dist(b.c, start));
  // Espalha os inimigos pelas salas, do mais perto ao mais longe; o último (chefe) fica na sala mais distante.
  const picks: Pt[] = [];
  for (let i = 0; i < foes; i++) {
    const idx = others.length ? Math.min(others.length - 1, Math.round(((i + 1) / foes) * (others.length - 1))) : 0;
    const c = (others[idx] ?? rooms[0]).c;
    picks.push(picks.some((p) => p.x === c.x && p.y === c.y) ? { x: c.x + 1, y: c.y } : c);
  }
  const decor: Layout["decor"] = [];
  for (const { r } of rooms) {
    const k = RNG.getUniform();
    const p = { x: r.getLeft(), y: r.getTop() };
    if (grid[p.y]?.[p.x] === 0) decor.push({ p, kind: k < 0.5 ? "tocha" : k < 0.8 ? "ossos" : "pilar" });
  }
  return { w: W, h: H, grid, start, foes: picks, decor };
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
