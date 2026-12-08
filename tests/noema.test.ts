import test from "node:test";
import assert from "node:assert/strict";
import { clockNow, clockPause, clockResume, dueAfter, firstStep, grade, knowledgeScore, nextStep, sanitizePlan, xpFor, type Source } from "../src/lib/noema.ts";

const src: Source[] = [{ id: "s1", kind: "artigo", title: "T", authors: "A", year: 2020, doi: null, url: "https://x.org", venue: null, open: true, excerpt: null }];
const base = { objectives: ["a", "b"], concepts: [{ id: "c1", name: "A", objective: "o", weight: 3 }, { id: "c2", name: "B", objective: "o", weight: 1 }, { id: "c3", name: "C", objective: "o", weight: 1 }] };

test("plano: remove fontes inventadas e blocos de evidência sem fonte real (RB02)", () => {
  const p = sanitizePlan({ ...base, blocks: [
    { type: "hero", title: "x", dek: "y" }, { type: "article", heading: "h", paragraphs: ["p"], sourceIds: ["s1", "s99"] },
    { type: "evidence", claim: "c", finding: "f", sourceIds: ["fake"] }, { type: "research", sourceIds: ["s1"] }, { type: "reflection", prompt: "r" },
    { type: "script", html: "<script>" },
  ] }, src)!;
  assert.ok(p);
  assert.deepEqual(p.blocks.map((b) => b.type), ["hero", "article", "research", "reflection"]);
  assert.deepEqual((p.blocks[1] as { sourceIds: string[] }).sourceIds, ["s1"]);
});
test("plano inválido vira null", () => { assert.equal(sanitizePlan({ blocks: [] }, src), null); assert.equal(sanitizePlan(null, src), null); });

test("nota: calculada no servidor, incerto não pesa contra, peso importa", () => {
  const crit = { precisao: 80, cobertura: 80, compreensao: 80, aplicacao: 80 };
  const all = knowledgeScore(crit, [{ conceptId: "c1", status: "demonstrado" }, { conceptId: "c2", status: "demonstrado" }, { conceptId: "c3", status: "demonstrado" }], base);
  assert.equal(all.score, Math.round(80 * 0.6 + 100 * 0.4));
  const heavyMiss = knowledgeScore(crit, [{ conceptId: "c1", status: "ausente" }, { conceptId: "c2", status: "demonstrado" }, { conceptId: "c3", status: "demonstrado" }], base);
  const lightMiss = knowledgeScore(crit, [{ conceptId: "c1", status: "demonstrado" }, { conceptId: "c2", status: "ausente" }, { conceptId: "c3", status: "demonstrado" }], base);
  assert.ok(heavyMiss.score < lightMiss.score);
  const unsure = knowledgeScore(crit, [{ conceptId: "c1", status: "demonstrado" }, { conceptId: "c2", status: "demonstrado" }, { conceptId: "c3", status: "incerto" }], base);
  assert.equal(unsure.score, all.score); assert.ok(unsure.confidence < 1);
  assert.equal(knowledgeScore({ precisao: 500, cobertura: -3, compreensao: NaN, aplicacao: 0 }, [], base).score, Math.round(35 * 0.6));
});
test("revisão espaçada 1-3-7-14-30", () => {
  assert.equal(firstStep("demonstrado"), 1); assert.equal(firstStep("parcial"), 0);
  assert.equal(nextStep(1, "demonstrado"), 2); assert.equal(nextStep(4, "demonstrado"), 4); assert.equal(nextStep(3, "incorreto"), 0); assert.equal(nextStep(2, "parcial"), 2);
  assert.equal(dueAfter("2026-12-07", 0), "2026-12-08"); assert.equal(dueAfter("2026-12-07", 2), "2026-12-14"); assert.equal(dueAfter("2026-12-07", 4), "2027-01-06");
});
test("timer por timestamps e pausas", () => {
  let c = clockResume({ startedAt: null, elapsedMs: 0 }, 1000); assert.equal(clockNow(c, 4000), 3000);
  c = clockPause(c, 5000); assert.equal(clockNow(c, 99999), 4000); c = clockResume(c, 10000); assert.equal(clockNow(c, 11000), 5000);
});
test("XP premia evidência, não tempo; classificação", () => {
  assert.equal(xpFor([{ status: "demonstrado" }, { status: "parcial" }, { status: "ausente" }], 1), 20 + 8 + 10);
  assert.equal(grade(96), "SS"); assert.equal(grade(73), "A"); assert.equal(grade(10), "D");
});

import { masteryOf, toMarkdown } from "../src/lib/noema.ts";
const blocks = [{ type: "hero", title: "x", dek: "y" }, { type: "article", heading: "h", paragraphs: ["p"], sourceIds: ["s1"] }, { type: "research", sourceIds: ["s1"] }, { type: "reflection", prompt: "r" }];

test("plano: gráfico sem fonte é descartado (dado inventado), código e tema valem", () => {
  const p = sanitizePlan({ ...base, theme: "tecnologia", blocks: [...blocks,
    { type: "data", title: "d", items: [{ label: "a", value: 1 }, { label: "b", value: 2 }], sourceIds: ["fake"] },
    { type: "data", title: "ok", items: [{ label: "a", value: 1 }, { label: "b", value: 2 }], sourceIds: ["s1"] },
    { type: "code", title: "c", language: "js", code: "1+1", explanation: "soma" }] }, src)!;
  assert.deepEqual(p.blocks.filter((b) => b.type === "data").map((b) => (b as { title: string }).title), ["ok"]);
  assert.ok(p.blocks.some((b) => b.type === "code"));
  assert.equal(p.theme, "tecnologia");
  assert.equal(sanitizePlan({ ...base, theme: "inventado", blocks }, src)!.theme, "geral");
});

test("mapa de domínio: erro é frágil; dominado só depois de revisões certas", () => {
  assert.equal(masteryOf(4, "incorreto"), "fragil");
  assert.equal(masteryOf(3, "demonstrado"), "dominado");
  assert.equal(masteryOf(1, "demonstrado"), "consolidando");
  assert.equal(masteryOf(0, "parcial"), "aprendendo");
});

test("exportação em Markdown traz conteúdo e fontes", () => {
  const p = sanitizePlan({ ...base, blocks }, src)!, md = toMarkdown({ topic: "Tema", plan: p, sources: src });
  assert.match(md, /^# Tema/); assert.match(md, /## h \[s1\]/); assert.match(md, /## Fontes\n- \[s1\] A \(2020\)/);
});
