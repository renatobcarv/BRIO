import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_FACTS, corrections, fullDay, hiddenMission, isDone, rankOf, recalibrate, ruleMissions, sistemaXp, suggestAnchors, targetOf, type Day, type Profile } from "../src/lib/sistema.ts";

const P: Profile = { purpose: "Prover para minha família", identity: "Disciplinado", wake: "06:00", sleep: "23:00", workStart: "08:00", workEnd: "18:00", free: 60,
  levels: { corpo: 2, mente: 3, espirito: 3, financas: 2 }, weak: ["noite"], anchors: ["treino", "biblia", "estudo"], custom: ["Orar ao acordar"], tone: "firme", createdAt: "2026-12-01" };
const sh = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

test("regras geram as âncoras e as missões próprias, com prazos antes de dormir", () => {
  const ms = ruleMissions(P, 1, "2026-12-10");
  assert.deepEqual(ms.map((m) => m.id), ["treino", "biblia", "estudo", "m0"]);
  for (const m of ms) assert.ok(m.deadline <= "23:00");
  assert.equal(ms.find((m) => m.id === "estudo")!.target % 5, 0);
});
test("dificuldade e fim de semana mudam a meta", () => {
  const p = { ...P, weak: ["fds" as const] };
  assert.ok(targetOf("estudo", p, 1.4, "2026-12-10") > targetOf("estudo", p, 1, "2026-12-10"));
  assert.ok(targetOf("estudo", p, 1, "2026-12-12") < targetOf("estudo", p, 1, "2026-12-10"));
});
test("missão confere com os registros", () => {
  const [m] = ruleMissions(P, 1, "2026-12-10");
  assert.equal(isDone(m, NO_FACTS, []), false);
  assert.equal(isDone(m, { ...NO_FACTS, treino: 1 }, []), true);
});
test("correção traz o que falhou ontem, mais pesado", () => {
  const ms = ruleMissions(P, 1, "2026-12-09");
  const prev: Day = { missions: ms, manual: [], done: ["treino"], gen: "regras", briefing: "" };
  const c = corrections(prev, P, 1, "2026-12-10", NO_FACTS);
  assert.equal(c.length, 2);
  assert.equal(c[0].source, "correcao");
  const est = c.find((x) => x.id === "c-estudo"); if (est) assert.ok(est.target > ms.find((m) => m.id === "estudo")!.target);
});
test("rank sobe só com a prova de sequência e total", () => {
  const days: Record<string, Day> = {};
  const full = (d: string) => { days[d] = { missions: [{ ...ruleMissions(P, 1, d)[0] }], manual: [], done: ["treino"], gen: "regras", briefing: "" }; };
  for (let i = 0; i < 6; i++) full(sh("2026-12-01", i));
  assert.equal(rankOf(days, "2026-12-06").rank.id, "E");
  full("2026-12-07");
  assert.equal(rankOf(days, "2026-12-07").rank.id, "D");
  assert.equal(fullDay(days["2026-12-07"]), true);
  assert.ok(sistemaXp({ days }).length >= 14);
});
test("missão oculta de retorno após 3 dias sem treino", () => {
  const hist = [1, 2, 3].map((i) => ({ date: sh("2026-12-10", -i), f: { ...NO_FACTS } }));
  assert.equal(hiddenMission(hist, P, "2026-12-10")?.id, "o-retorno");
});
test("recalibração", () => {
  assert.equal(recalibrate(1, 0.95), 1.1);
  assert.equal(recalibrate(1, 0.3, "pesada"), 0.7);
  assert.equal(recalibrate(0.6, 0.1), 0.6);
});
test("sugestão prioriza áreas mais fracas e respeita módulos", () => {
  const s = suggestAnchors({ corpo: 1, mente: 5, espirito: 2, financas: 4 }, { financas: false });
  assert.equal(s[0], "treino"); assert.ok(!s.includes("financas")); assert.ok(s.length <= 4);
});

test("vigia: dias parados por área e cobrança por regras", async () => {
  const { gaps, ruleNotes, NO_FACTS } = await import("../src/lib/sistema.ts");
  const f = new Map([["2026-12-13", { ...NO_FACTS, agua: 2000 }], ["2026-12-10", { ...NO_FACTS, treino: 1, estudo: 30 }]]);
  const g = gaps(f, "2026-12-13");
  assert.equal(g.find((x) => x.key === "agua")!.idle, 0);
  assert.equal(g.find((x) => x.key === "estudo")!.idle, 3);
  assert.equal(g.find((x) => x.key === "biblia")!.idle, null);
  const n = ruleNotes(g, "duro", 0, 4);
  assert.ok(n.length >= 1 && n.length <= 3);
  assert.equal(n[0].level, "cobranca");
  assert.ok(ruleNotes(g, "firme", 4, 4)[0].level === "elogio");
});
