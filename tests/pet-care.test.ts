import { test } from "node:test";
import assert from "node:assert/strict";
import { hunger, mood } from "../src/lib/pet-care.ts";

const now = Date.parse("2026-12-01T20:00:00Z");
const week = (xs: number[]) => xs.map((xp, i) => ({ date: `2026-11-${25 + i}`, xp }));
test("fome pelas horas", () => {
  assert.equal(hunger(new Date(now - 2 * 36e5).toISOString(), now).key, "saciado");
  assert.equal(hunger(new Date(now - 20 * 36e5).toISOString(), now).key, "normal");
  assert.equal(hunger(null, now).key, "faminto");
});
test("humor sobe com comida e constância, cai com abandono", () => {
  const fed = new Date(now - 36e5).toISOString();
  assert.equal(mood({ fedAt: fed }, week([50, 50, 50, 50, 80, 90, 60]), now).key, "radiante");
  assert.equal(mood({ fedAt: null }, week([50, 0, 0, 0, 0, 0, 0]), now).key, "triste");
  assert.ok(["normal", "cansado"].includes(mood({ fedAt: null }, week([0, 0, 0, 0, 40, 0, 30]), now).key));
});
