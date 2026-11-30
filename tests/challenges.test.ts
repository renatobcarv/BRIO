import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, challengesXp, def, medals, scaled, settle, status, unlocked, type Active } from "../src/lib/challenges.ts";

test("catálogo completo e ids únicos", () => {
  assert.equal(CATALOG.length, 80);
  assert.equal(new Set(CATALOG.map((c) => c.id)).size, 80);
});
test("intensidade por nível", () => {
  const flex = def("c01")!.items[0];
  assert.equal(scaled(flex, 7).target, 30);
  assert.equal(scaled(flex, 90).target, 100);
  assert.equal(scaled(def("c01")!.items[3], 7).target, 3); // 10 km × 0,3
});
test("desbloqueio em escada", () => {
  assert.equal(unlocked({}), 7);
  assert.equal(unlocked({ history: [{ id: "c13", days: 7, start: "x", end: "x", ok: true, log: {} }] }), 14);
  assert.equal(unlocked({ history: [{ id: "c13", days: 14, start: "x", end: "x", ok: true, log: {} }] }), 7); // precisa do 7 antes
});
test("escudos, conclusão e falha", () => {
  const full = { burpee: 30 };
  const log: Active["log"] = {};
  for (let i = 1; i <= 7; i++) log[`2026-11-0${i}`] = full;
  const a: Active = { id: "c13", days: 7, start: "2026-11-01", log };
  assert.equal(status(a, "2026-11-07").finished, true);
  const { p, earned } = settle({ active: [a] }, "2026-11-07");
  assert.equal(earned.length, 1); assert.equal(p.active!.length, 0);
  assert.equal(medals(p).length, 1);
  assert.ok(challengesXp(p).some((x) => x.xp === 150));
  const miss: Active = { id: "c13", days: 7, start: "2026-11-01", log: { "2026-11-01": full } };
  assert.equal(status(miss, "2026-11-03").failed, true); // 7 dias: sem escudo
});
