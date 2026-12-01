import { test } from "node:test";
import assert from "node:assert/strict";
import { DUNGEONS, petStats } from "../src/lib/dungeon.ts";
import { available, replay, rewards, startState, step, type ActKey, type ChoiceKey } from "../src/lib/combat.ts";

/** Jogador simples: usa a melhor habilidade pronta, defende golpe pesado, bebe poção com pouca vida. */
function play(stage: number, dId: number, seed: number) {
  const st = petStats(stage, 0), d = DUNGEONS.find((x) => x.id === dId)!;
  let s = startState(st, st.maxHp, d, seed); const acts: (ActKey | ChoiceKey)[] = [];
  for (let i = 0; i < 300 && s.phase !== "fim"; i++) {
    let a: ActKey | ChoiceKey;
    if (s.phase === "escolha") a = s.pet.hp < s.pet.max * 0.6 ? "descansar" : "treinar";
    else {
      const av = available(s, stage).filter((x) => x.ready).map((x) => x.key);
      a = s.pet.hp < s.pet.max * 0.3 && av.includes("pocao") ? "pocao" : s.intent.kind === "pesado" && av.includes("defender") ? (av.includes("sombra") ? "sombra" : "defender")
        : av.includes("lendario") && s.foe.boss ? "lendario" : av.includes("investida") ? "investida" : av.includes("garras") ? "garras" : "atacar";
    }
    acts.push(a); s = step(s, a, st, stage, d).s;
  }
  return { s, acts, st, d };
}

test("determinístico: refazer com as mesmas ações dá o mesmo resultado", () => {
  const { s, acts, st, d } = play(1, 2, 12345);
  const r = replay(st, 1, st.maxHp, d, 12345, acts);
  assert.deepEqual(r, s);
});
test("andar 1 é vencível na primeira fase e o chefe do 8 exige evolução", () => {
  let wins = 0; for (let k = 1; k <= 20; k++) if (play(0, 1, k * 97).s.win) wins++;
  assert.ok(wins >= 14, `vitórias no andar 1: ${wins}/20`);
  let hard = 0; for (let k = 1; k <= 10; k++) if (play(0, 8, k * 31).s.win) hard++;
  assert.equal(hard, 0);
});
test("ação inválida não muda o estado e recompensa proporcional", () => {
  const st = petStats(0, 0), d = DUNGEONS[0];
  const s = startState(st, st.maxHp, d, 1);
  assert.deepEqual(step(s, "lendario", st, 0, d).s, s);
  const { s: end } = play(2, 1, 7);
  assert.ok(rewards(end, d).gold >= (end.win ? d.gold : 0));
});
