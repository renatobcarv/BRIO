import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignView, dailyNeeds, newCampaign, sanitize, type Campaign } from "../src/lib/campaign.ts";
import { NO_FACTS, type Facts } from "../src/lib/sistema.ts";

const base = (): Campaign => ({ ...newCampaign("2026-12-07", 88), name: "Teste", goals: [
  { id: "peso", pillar: "corpo", kind: "peso", label: "Peso", target: 80, start: 88, per: "total" },
  { id: "treinos", pillar: "corpo", kind: "treinos", label: "Treinos", target: 4, per: "semana" },
  { id: "estudo", pillar: "mente", kind: "estudo", label: "Estudo", target: 300, per: "semana" },
  { id: "gastos", pillar: "financas", kind: "gastos", label: "Gastos", target: 400, per: "semana" },
] });
const facts = (rows: [string, Partial<Facts>][]) => new Map(rows.map(([d, f]) => [d, { ...NO_FACTS, ...f }]));

test("campanha: semana, cotas, recuperação de atraso e placar", () => {
  // Semana 1 (07–13/12): só 2 treinos e 100 min. Hoje = 15/12, semana 2.
  const inp = { facts: facts([["2026-12-08", { treino: 1, estudo: 60 }], ["2026-12-10", { treino: 1, estudo: 40 }], ["2026-12-14", { treino: 1 }]]),
    weights: [{ date: "2026-12-14", kg: 87 }], savedNow: 0, spendByDay: new Map([["2026-12-14", 100]]) };
  const v = campaignView(base(), inp, "2026-12-15");
  assert.equal(v.week, 2); assert.equal(v.weekFrom, "2026-12-14"); assert.equal(v.daysLeftWeek, 6);
  const tr = v.goals.find((g) => g.goal.kind === "treinos")!;
  assert.equal(tr.quota, 5); // 4 + atraso 2 / 15 semanas → teto 5
  assert.equal(tr.done, 1);
  const es = v.goals.find((g) => g.goal.kind === "estudo")!;
  assert.ok(es.quota > 300 && es.quota <= 375);
  const pe = v.goals.find((g) => g.goal.kind === "peso")!;
  assert.equal(pe.total!.current, 87); assert.ok(pe.pct > 0.12 && pe.pct < 0.13);
  const ga = v.goals.find((g) => g.goal.kind === "gastos")!;
  assert.equal(ga.pct, 1); assert.equal(ga.left, 300);
  assert.ok(v.score > 0 && v.score < 1);
  assert.equal(v.history.length, 16); assert.ok(v.history[0].score! < 0.7); assert.equal(v.history[5].score, null);
  const need = dailyNeeds(v);
  assert.equal(need.treino?.target, 1); assert.ok((need.estudo?.target ?? 0) >= 45);
});

test("campanha: sanitize corta lixo e limita 2 alvos por pilar", () => {
  const c = base(); c.goals.push({ id: "x", pillar: "corpo", kind: "manual", label: "Sem doce", target: 5, per: "semana" }, { id: "treinos", pillar: "corpo", kind: "treinos", label: "dup", target: 3, per: "semana" }, { id: "z", pillar: "mente", kind: "leitura", label: "", target: -1, per: "semana" });
  c.weeks = 99;
  const s = sanitize(c);
  assert.equal(s.weeks, 16);
  assert.equal(s.goals.filter((g) => g.pillar === "corpo").length, 2);
  assert.ok(!s.goals.some((g) => g.target <= 0));
});
