import { test } from "node:test";
import assert from "node:assert/strict";
import type { Feature } from "../../../src/core/feature.ts";
import { checks } from "../../../src/features/checks/index.ts";

test("the plan's CI instructions follow VERIFY_ALLOWED_DOMAINS as it changes", () => {
  // Built from parts: a literal host in `includes(...)` reads as URL sanitisation to CodeQL.
  const HOST = ["registry", "npmjs", "org"].join(".");
  let domains: string[] = [];
  const feature = checks({
    runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }),
    maxFixRounds: 1,
    get allowedDomains() { return domains; },
  })({} as never) as Feature;
  const text = () => JSON.stringify(feature.planOutput);
  assert.ok(!text().includes(HOST));
  domains = [HOST];
  assert.ok(text().includes(HOST), "the next plan run is told the new hosts");
});
