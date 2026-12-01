import { test } from "node:test";
import assert from "node:assert/strict";
import { around, layout, visible } from "../src/lib/explore.ts";

test("mapa: mesma semente, mesmo mapa; inimigos no chão e o chefe mais longe", () => {
  const a = layout(1234, 3), b = layout(1234, 3);
  assert.deepEqual(a.grid, b.grid); assert.deepEqual(a.foes, b.foes);
  assert.equal(a.foes.length, 3);
  for (const f of a.foes) assert.equal(a.grid[f.y][f.x], 0);
  assert.equal(a.grid[a.start.y][a.start.x], 0);
  const d = (p: { x: number; y: number }) => Math.abs(p.x - a.start.x) + Math.abs(p.y - a.start.y);
  assert.ok(d(a.foes[2]) >= d(a.foes[0]));
  assert.notDeepEqual(layout(999, 3).grid, a.grid);
});
test("visão e vizinhança", () => {
  const a = layout(7, 2);
  assert.ok(visible(a.grid, a.start).has(`${a.start.x},${a.start.y}`));
  assert.ok(around(a.grid, a.foes[0], 3).length >= 2);
});
