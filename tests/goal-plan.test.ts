import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMonth, planFromSheet, schedule } from "../src/lib/goal-plan.ts";

test("lê meses em vários formatos", () => {
  assert.equal(parseMonth("dez/2026"), "2026-12");
  assert.equal(parseMonth("Jan/2027"), "2027-01");
  assert.equal(parseMonth("2027-03"), "2027-03");
  assert.equal(parseMonth("título"), null);
});
test("planilha vira plano e o cálculo acompanha o rendimento", () => {
  const rows = [["Plano"], ["Rendimento mensal líquido (premissa)", 0.009], ["Meta do fundo (R$)", 72500],
    ["Mês", "Depósito mínimo (R$)", "Depósito real (R$)", "Diferença", "Rendimento", "Saldo", "Falta", "Checkpoint / observação"],
    ["dez/2026", 0, null, null, 0, 0, 72500, "Início"], ["jan/2027", 1500, 1600, null, 0, 0, 72500, "Checkpoint 1"], ["fev/2027", 1500, null]];
  const r = planFromSheet(rows)!;
  assert.equal(r.target, 72500); assert.equal(r.plan.rate, 0.009); assert.equal(r.plan.rows.length, 3);
  assert.equal(r.plan.rows[1].real, 1600); assert.equal(r.plan.rows[0].note, "Início");
  const s = schedule(r.plan, 72500, "2027-01-15");
  assert.equal(s.balance, 1600); assert.equal(s.ahead, 100);
  assert.equal(s.rows[2].planned, Math.round(1500 * 1.009 + 1500));
});
