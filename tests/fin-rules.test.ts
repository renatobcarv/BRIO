import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRules, ruleKey, upsertRule } from "../src/lib/fin-rules.ts";

test("regra casa sem acento e a mais específica vence", () => {
  const rules = [{ match: "uber", category: "transporte" }, { match: "uber eats", category: "alimentacao" }];
  assert.equal(applyRules("UBER *EATS 123", rules)?.category, "transporte"); // "uber eats" não aparece contínuo
  assert.equal(applyRules("Uber Eats Pedido", rules)?.category, "alimentacao");
  assert.equal(applyRules("Padaria São João", [{ match: "padaria sao", category: "alimentacao" }])?.category, "alimentacao");
  assert.equal(applyRules("Nada", rules), null);
});
test("trecho sugerido e substituição", () => {
  assert.equal(ruleKey("PIX ENVIADO 12/03 IFOOD*RESTAURANTE"), "ifood restaurante");
  assert.equal(ruleKey("UBER *TRIP 1234"), "uber trip");
  assert.equal(upsertRule([{ match: "ifood", category: "a" }], { match: "IFOOD", category: "b" }).length, 1);
});
