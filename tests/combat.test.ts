import { test } from "node:test";
import assert from "node:assert/strict";
import { DUNGEONS, petStats } from "../src/lib/dungeon.ts";
import { available, offers, replay, rewards, startState, step, type ActKey, type ChoiceKey } from "../src/lib/combat.ts";

/** Jogador simples: usa a melhor habilidade pronta, defende golpe pesado, bebe poção com pouca vida. */
function play(stage: number, dId: number, seed: number) {
  const st = petStats(stage, 0), d = DUNGEONS.find((x) => x.id === dId)!;
  let s = startState(st, st.maxHp, d, seed); const acts: (ActKey | ChoiceKey)[] = [];
  for (let i = 0; i < 300 && s.phase !== "fim"; i++) {
    let a: ActKey | ChoiceKey;
    if (s.phase === "escolha") { const o = offers(seed, s.room); a = s.pet.hp < s.pet.max * 0.6 && o.includes("descansar") ? "descansar" : o.includes("santuario") ? "santuario" : o.includes("treinar") ? "treinar" : o[0]; }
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

test("encruzilhadas: 2 ou 3 caminhos, sempre os mesmos para a mesma semente, e caminho fora do mapa é recusado", () => {
  const o = offers(99, 0); assert.ok(o.length === 2 || o.length === 3); assert.deepEqual(offers(99, 0), o);
  const st = petStats(5, 0), d = DUNGEONS[1];
  let s = startState(st, st.maxHp, d, 99);
  for (let i = 0; i < 40 && s.phase === "luta"; i++) s = step(s, "atacar", st, 5, d).s;
  assert.equal(s.phase, "escolha");
  const bad = (["descansar", "bau", "treinar", "santuario"] as const).find((k) => !offers(99, s.room).includes(k));
  if (bad) assert.deepEqual(step(s, bad, st, 5, d).s, s);
});
import { EVENTS, eventsFor } from "../src/lib/combat.ts";
test("eventos: sorteio estável, cada um usado uma vez, opção inválida recusada, efeitos aplicados", () => {
  const list = eventsFor(555, 2); assert.ok(list.length >= 4 && list.length <= 6); assert.deepEqual(eventsFor(555, 2), list); assert.equal(list[0], "inscricao");
  const st = petStats(3, 0), d = DUNGEONS[1];
  const s = startState(st, Math.round(st.maxHp / 2), d, 555);
  const i = list.indexOf("fonte"); 
  const r = step(s, "ev:0:ler", st, 3, d).s; assert.equal(r.found, 1); assert.deepEqual(r.used, [0]);
  assert.deepEqual(step(r, "ev:0:ler", st, 3, d).s, r); // não repete
  assert.deepEqual(step(s, "ev:0:inexistente", st, 3, d).s, s);
  if (i >= 0) assert.ok(step(s, `ev:${i}:beber`, st, 3, d).s.pet.hp > s.pet.hp);
  assert.ok(Object.values(EVENTS).every((e) => e.opts.length >= 1 && e.opts.length <= 3));
});

test("explorador ajudado volta mais fundo e entra no diário", async () => {
  const { eventsFor, startState, step, discoveries } = await import("../src/lib/combat.ts");
  const { DUNGEONS } = await import("../src/lib/dungeon.ts");
  const d = DUNGEONS[2], st = { maxHp: 100, atk: 10, def: 5, spd: 5 } as never;
  assert.equal(eventsFor(7, d.id, true)[1], "retorno");
  let s = startState(st, 50, d, 7, true);
  s = step(s, "ev:1:aceitar", st, 0, d).s;
  assert.ok(s.pet.hp > 50 && s.gold > 0);
  s = step(s, "ev:0:ler", st, 0, d).s;
  const f = discoveries(s, d, ["ev:1:aceitar", "ev:0:ler"]);
  assert.ok(f.returned && f.lore.length === 1);
});

test("novas habilidades e ações da exploração", async () => {
  const { startState, step } = await import("../src/lib/combat.ts");
  const d = DUNGEONS[0], st = petStats(1, 0);
  let s = startState(st, st.maxHp, d, 3, false, ["rajada", "toxina", "regenerar"]);
  const hp0 = s.foe.hp; s = step(s, "rajada", st, 0, d).s; assert.ok(s.foe.hp < hp0);
  s = startState(st, st.maxHp, d, 3);
  assert.equal(step(s, "rajada", st, 0, d).s, s, "sem comprar não usa");
  const m = step(s, "m", st, 0, d).s; assert.ok(m.pet.hp < s.pet.hp);
  const k = step(s, "k", st, 0, d).s; assert.ok(k.gold > 0);
  let w = s; for (let i = 0; i < 30 && w.phase !== "fim"; i++) w = step(w, "m", st, 0, d).s;
  assert.equal(w.phase, "fim"); assert.equal(w.win, false);
});

test("vinte-e-um, abismo, missões e classes", async () => {
  const { startState, step } = await import("../src/lib/combat.ts");
  const { abyss, getDungeon } = await import("../src/lib/dungeon.ts");
  const { missionsOf } = await import("../src/lib/missions.ts");
  const { drawClass, applyClass } = await import("../src/lib/classes.ts");
  const d = DUNGEONS[0], st = petStats(2, 0);
  let s = startState(st, st.maxHp, d, 9);
  for (let i = 0; i < 3; i++) s = step(s, "bj", st, 2, d).s;
  assert.ok(s.pot > 0 || s.tally.bust > 0);
  if (s.pot > 0) { const hp = s.foe.hp; s = step(s, "cobrar", st, 2, d).s; assert.ok(s.foe.hp <= hp && s.pot === 0); }
  assert.ok(abyss(5).rooms[2].hp > abyss(1).rooms[2].hp); assert.equal(getDungeon(103)!.name, "Abismo · desde a profundidade 3"); assert.ok(abyss(1).rooms.length >= 30);
  assert.equal(missionsOf("2026-12-02").length, 3); assert.deepEqual(missionsOf("2026-12-02"), missionsOf("2026-12-02"));
  assert.ok(drawClass([], 0.5)); assert.ok(applyClass(st, "cacador").atk > st.atk);
});

test("mochila: usar item não gasta turno e só se tiver", async () => {
  const { startState, step } = await import("../src/lib/combat.ts");
  const { NO_MODS } = await import("../src/lib/modes.ts");
  const d = DUNGEONS[0], st = petStats(2, 0);
  const s = startState(st, 50, d, 5, false, [], { ...NO_MODS, bag: { pocao_g: 1, bomba: 1 } });
  const a = step(s, "use:pocao_g", st, 2, d).s; assert.ok(a.pet.hp > 50 && a.turn === s.turn && a.bag.pocao_g === 0);
  assert.equal(step(a, "use:pocao_g", st, 2, d).s, a);
  const b = step(a, "use:bomba", st, 2, d).s; assert.ok(b.foe.hp < a.foe.hp);
});

test("vinte-e-um muda de regra: clássico, fogo, alvo do chefe e mesa", async () => {
  const { startState, step, bjRule } = await import("../src/lib/combat.ts");
  const st = petStats(5, 20000);
  const s1 = startState(st, st.maxHp, DUNGEONS[0], 3); assert.equal(bjRule(s1, DUNGEONS[0]).key, "classico");
  const s7 = startState(st, st.maxHp, DUNGEONS[6], 3); assert.equal(bjRule(s7, DUNGEONS[6]).key, "fogo");
  let b = startState(st, st.maxHp, DUNGEONS[0], 3); b = step(b, "atacar", st, 5, DUNGEONS[0]).s;
  for (let i = 0; i < 5 && b.phase !== "luta"; i++) b = step(b, "descansar", st, 5, DUNGEONS[0]).s;
  if (b.foe.boss) { const r = bjRule(b, DUNGEONS[0]); assert.equal(r.key, "alvo"); assert.ok(r.target >= 17 && r.target <= 24); b.foe.enraged = true; assert.equal(bjRule(b, DUNGEONS[0]).key, "mesa"); }
});

test("run: XP sobe de nível, bônus multiplicam, baú encarece e ganância endurece", async () => {
  const { startState, step, boonOffers, chestCost, boosted } = await import("../src/lib/combat.ts");
  const d = DUNGEONS[0], st = petStats(5, 20000);
  let s = startState(st, st.maxHp, d, 11);
  for (let i = 0; i < 30 && s.phase === "luta"; i++) s = step(s, "atacar", st, 5, d).s;
  assert.equal(s.phase, "escolha"); assert.ok(s.run.xp > 0 || s.run.lv > 1); assert.ok(s.gold > 0);
  s.run.picks = 1; const k = boonOffers(s)[0]; const a = step(s, `lv:${k}`, st, 5, d).s; assert.deepEqual(a.run.boons, [k]);
  a.run.boons = ["dano", "dano"]; assert.ok(boosted(st, a).atk > st.atk * 1.8);
  a.gold = 10000; const c0 = chestCost(a, d); const b = step(a, "chest", st, 5, d).s; assert.ok(chestCost(b, d) > c0 && b.run.picks === a.run.picks + 1);
  const g = step(b, "greed", st, 5, d).s; assert.equal(g.run.greed, 1); assert.ok(g.gold > b.gold);
});

test("atlas: craft, saque de mapas e mapa como masmorra", async () => {
  const { craft, mapLoot, mapQuantity, applyMapMods, starterMaps } = await import("../src/lib/atlas.ts");
  const { getDungeon, mapDungeon } = await import("../src/lib/dungeon.ts");
  const { NO_MODS } = await import("../src/lib/modes.ts");
  const m = starterMaps()[0]; assert.equal(m.tier, 1);
  const r = craft(m, "alquimia", 7); assert.ok(typeof r !== "string" && r.rarity === "raro" && r.mods.length >= 3);
  assert.equal(typeof craft(m, "caos", 7), "string");
  if (typeof r !== "string") { assert.ok(mapQuantity(r) > 0); const mods = applyMapMods(NO_MODS, r); assert.ok(mods.foe >= 1 || mods.foeAtk >= 1);
    let total = 0; for (let s = 1; s <= 50; s++) total += mapLoot(r, s).maps.length; assert.ok(total >= 50, "sustenta o atlas"); }
  assert.equal(getDungeon(205)!.name, "Mapa · Tier 5"); assert.ok(mapDungeon(10).rooms[3].hp > mapDungeon(1).rooms[3].hp);
  assert.ok(getDungeon(105)!.name.startsWith("Abismo"));
});
