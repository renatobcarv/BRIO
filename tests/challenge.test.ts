import { test } from "node:test";
import assert from "node:assert/strict";
import { challengeXp, goalProgress, keep, pattern } from "../src/lib/challenge.ts";

test("progresso rumo à meta", () => {
  assert.deepEqual(goalProgress(15, 30).left, 15);
  assert.equal(goalProgress(15, 30).pct, 0.5);
  assert.equal(goalProgress(40, 30).done, true);
  assert.equal(goalProgress(40, 30).next, 90);
  assert.equal(goalProgress(3).goal, 7); // sem meta: próximo degrau
});
test("padrão das recaídas", () => {
  assert.equal(pattern([]), null);
  const p = pattern([{ date: "2026-11-01", hour: 23, trigger: "Tédio", place: "Quarto" }, { date: "2026-11-05", hour: 22, trigger: "Tédio", place: "Sala" }, { date: "2026-11-09", hour: 1, trigger: "Solidão", place: "Quarto" }])!;
  assert.equal(p.trigger, "Tédio"); assert.equal(p.place, "Quarto"); assert.equal(p.band, "noite"); assert.equal(p.total, 3);
});
test("XP do desafio com teto diário", () => {
  const x = challengeXp({ pledges: ["2026-11-01"], urges: Array.from({ length: 6 }, () => ({ date: "2026-11-01", won: true })).concat([{ date: "2026-11-02", won: false }]) });
  assert.deepEqual(x, [{ date: "2026-11-01", xp: 85 }]);
  assert.equal(keep([1, 2, 3], 2).join(), "2,3");
});
