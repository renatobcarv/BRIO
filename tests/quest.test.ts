import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_QUEST, penaltyOn, questToday, questXp } from "../src/lib/quest.ts";

const full = Object.fromEntries(DEFAULT_QUEST.map((i) => [i.key, i.target]));
test("sem penalidade no primeiro dia", () => {
  assert.equal(penaltyOn({ since: "2026-11-30" }, "2026-11-30"), false);
});
test("dia falhado gera penalidade de +50% no dia seguinte", () => {
  const q = { since: "2026-11-28", log: { "2026-11-28": full, "2026-11-29": { flexoes: 10 } } };
  const t = questToday(q, "2026-11-30");
  assert.equal(t.penalty, true);
  assert.equal(t.items.find((i) => i.key === "flexoes")!.target, 50); // 45 arredondado para o passo 10
  assert.equal(t.items.find((i) => i.key === "corrida")!.target, 3);
});
test("sequência e XP", () => {
  const q = { since: "2026-11-28", log: { "2026-11-28": full, "2026-11-29": full, "2026-11-30": full } };
  assert.equal(questToday(q, "2026-11-30").streak, 3);
  assert.equal(questXp(q).length, 3);
  const pen = { since: "2026-11-28", log: { "2026-11-28": {}, "2026-11-29": { flexoes: 50, abdominais: 50, agachamentos: 50, corrida: 3 } } };
  assert.deepEqual(questXp(pen).map((x) => x.xp), [60]);
});
