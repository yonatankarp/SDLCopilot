import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetSettings } from "../../src/core/budget.ts";

test("defaults: $5 per run (an Opus review fits), build follows MAX_BUDGET_USD, $20 per ticket (above the worst real one, $11.95)", () => {
  assert.deepEqual(budgetSettings({}), { maxBudgetUsd: 5, maxBuildBudgetUsd: 5, maxTicketUsd: 20 });
  assert.equal(budgetSettings({ MAX_BUDGET_USD: "2" }).maxBuildBudgetUsd, 2);
});

test("MAX_BUILD_BUDGET_USD overrides the build's", () => {
  const b = budgetSettings({ MAX_BUDGET_USD: "1", MAX_BUILD_BUDGET_USD: "3", MAX_TICKET_USD: "10" });
  assert.deepEqual(b, { maxBudgetUsd: 1, maxBuildBudgetUsd: 3, maxTicketUsd: 10 });
});

test("a bad value names the setting", () => {
  assert.throws(() => budgetSettings({ MAX_TICKET_USD: "abc" }), /MAX_TICKET_USD.*"abc"/);
  assert.throws(() => budgetSettings({ MAX_TICKET_USD: "0" }), /MAX_TICKET_USD.*"0"/);
  assert.throws(() => budgetSettings({ MAX_BUILD_BUDGET_USD: "-1" }), /MAX_BUILD_BUDGET_USD.*"-1"/);
  assert.throws(() => budgetSettings({ MAX_BUDGET_USD: "abc" }), /MAX_BUDGET_USD.*"abc"/);
  assert.throws(() => budgetSettings({ MAX_BUDGET_USD: "0" }), /MAX_BUDGET_USD.*"0"/);
});
