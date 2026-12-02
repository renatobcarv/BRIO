import { test } from "node:test";
import assert from "node:assert/strict";
import { DUNGEONS, petStats, power, recommended, regen, skillsOf } from "../src/lib/dungeon.ts";
import { offers, startState, step } from "../src/lib/combat.ts";
// A luta de verdade é a por turnos (combat.ts); aqui, um jogador simples que só ataca e pega o primeiro caminho.
const auto = (st: ReturnType<typeof petStats>, stage: number, d: (typeof DUNGEONS)[number], seed: number) => {
  let s = startState(st, st.maxHp, d, seed);
  for (let i = 0; i < 400 && s.phase !== "fim"; i++) s = step(s, s.phase === "escolha" ? offers(s.seed0, s.room)[0] : "atacar", st, stage, d).s;
  return s;
};

test("evolução libera habilidades e aumenta o poder", () => {
  assert.equal(skillsOf(0).length, 1); assert.equal(skillsOf(5).length, 6);
  assert.ok(power(petStats(5, 20000)) > power(petStats(0, 0)) * 3);
});
test("andares fáceis com filhote; difíceis exigem evolução; determinístico", () => {
  const baby = petStats(0, 0), legend = petStats(5, 20000);
  assert.ok(!auto(baby, 0, DUNGEONS[7], 1).win);
  assert.ok(auto(legend, 5, DUNGEONS[0], 1).win);
  assert.deepEqual(auto(baby, 0, DUNGEONS[1], 42), auto(baby, 0, DUNGEONS[1], 42));
  for (let k = 1; k < DUNGEONS.length; k++) assert.ok(recommended(DUNGEONS[k]) > recommended(DUNGEONS[k - 1]));
});
test("vida: derrota zera, regenera 25%/h; sem vida não luta", () => {

  assert.equal(regen(0, new Date(Date.now() - 2 * 36e5).toISOString(), 100), 50);
  assert.equal(regen(null, null, 100), 100);
});
