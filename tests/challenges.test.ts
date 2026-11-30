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
import { KITS, recommend, totals } from "../src/lib/challenges.ts";
test("kits, recomendação e volume", () => {
  assert.ok(KITS.every((k) => k.ids.every((id) => def(id))));
  assert.equal(recommend({})!.id, "c01");
  const r = recommend({ history: [{ id: "c13", days: 7, start: "x", end: "x", ok: true, log: {} }] })!;
  assert.equal(r.cat, "condicionamento"); assert.notEqual(r.id, "c13");
  const t = totals("c13", { active: [{ id: "c13", days: 7, start: "2026-11-01", log: { "2026-11-01": { burpee: 30 }, "2026-11-02": { burpee: 20 } } }] });
  assert.equal(t[0].total, 50);
});
test("desafio próprio usa metas exatas", () => {
  const custom = [{ id: "uabc", n: 0, name: "Meu", cat: "vida" as const, desc: "", items: [{ key: "i0", label: "Ler", target: 7, unit: "págs", step: 1, fixed: true }] }];
  assert.equal(scaled(custom[0].items[0], 7).target, 7);
  assert.equal(def("uabc", custom)!.name, "Meu");
  assert.equal(status({ id: "uabc", days: 7, start: "2026-11-01", log: { "2026-11-01": { i0: 7 } } }, "2026-11-01", custom).todayDone, true);
});
import { GOALS, canToggleRest, isRest, restBudget } from "../src/lib/challenges.ts";
test("objetivos e descanso marcado", () => {
  assert.ok(CATALOG.every((c) => GOALS[c.id]));
  const a = { id: "c13", days: 7 as const, start: "2026-11-01", rest: 3, restDays: ["2026-11-03"], log: { "2026-11-01": { burpee: 30 }, "2026-11-02": { burpee: 30 } } };
  assert.equal(isRest(a, "2026-11-03"), true);
  assert.equal(status(a, "2026-11-03").todayDone, true);
  assert.deepEqual(restBudget(a), { total: 2, used: 1, left: 1 });
  assert.equal(canToggleRest(a, "2026-11-02", "2026-11-03"), false); // sem folga retroativa
  assert.equal(canToggleRest(a, "2026-11-05", "2026-11-03"), true);
  assert.equal(canToggleRest({ ...a, restDays: ["2026-11-03", "2026-11-04"] }, "2026-11-05", "2026-11-03"), false); // cota esgotada
  assert.equal(isRest({ restDow: [0] }, "2026-11-01"), true); // domingo
});
test("dados antigos não quebram", () => {
  const r = settle({ active: [{ id: "u-apagado", days: 7, start: "2026-11-01", log: {} }, { id: "c13", days: 7, start: "2026-11-30" } as never], history: [{ id: "c13", days: 7, start: "x", end: "x", ok: true } as never] }, "2026-11-30");
  assert.equal(r.p.active!.length, 1);
  assert.deepEqual(r.p.active![0].log, {});
  assert.ok(challengesXp(r.p).length >= 1);
});
