import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeSecurity, renderSecurity, securityPrompt, validate, type SecurityFinding } from "../../../src/features/security/prompts.ts";

const F: SecurityFinding = { severity: "blocking", file: "math.js", line: 3, title: "Shell injection", exploit: "a branch name with ; runs a command", fix: "use execFile" };
const exists = (f: string) => f === "math.js";

test("validate keeps a complete blocking finding", () => {
  assert.deepEqual(validate(F, exists), F);
});

test("validate downgrades missing file / line 0 / empty exploit, each with its note", () => {
  const a = validate({ ...F, file: "nope.js" }, exists);
  assert.equal(a.severity, "suggestion");
  assert.match(a.downgraded!, /file isn't in the repository/);
  const b = validate({ ...F, line: 0 }, exists);
  assert.equal(b.severity, "suggestion");
  assert.match(b.downgraded!, /line number/);
  const c = validate({ ...F, exploit: "  " }, exists);
  assert.equal(c.severity, "suggestion");
  assert.match(c.downgraded!, /exploit scenario/);
});

test("judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking", () => {
  const g = { ...F, title: "Other" };
  const out = judgeSecurity(
    { summary: "s", findings: [], followUps: [{ title: "Other", status: "still open", severity: "blocking", reason: "" }] },
    exists,
    [F, g],
  );
  assert.deepEqual(out.findings.map((f) => [f.title, f.severity]), [["Shell injection", "blocking"], ["Other", "blocking"]]);
  assert.equal(out.previous![0].status, "not followed up");
});

test("fixed drops it", () => {
  const out = judgeSecurity({ summary: "s", findings: [], followUps: [{ title: F.title, status: "fixed", severity: "blocking", reason: "" }] }, exists, [F]);
  assert.deepEqual(out.findings, []);
  assert.equal(out.previous![0].status, "fixed");
});

test("renderSecurity shows trigger, downgrade note, file:line", () => {
  const r = judgeSecurity({ summary: "Sum", findings: [F, { ...F, title: "Weak", line: 0 }] }, exists);
  const text = renderSecurity(r, { matches: [{ pattern: "p", where: "math.js: +exec(x)" }], flag: "touches auth" });
  assert.match(text, /### Trigger/);
  assert.match(text, /- math\.js: \+exec\(x\)/);
  assert.match(text, /- reviewer: touches auth/);
  assert.match(text, /`math\.js:3`/);
  assert.match(text, /_\(downgraded: marked blocking without a line number\)_/);
});

test("securityPrompt contains trigger, diff, request, previous-findings in round 2", () => {
  const h = { request: "Add a thing", plan: "p" };
  const t = { matches: [{ pattern: "p", where: "math.js: +exec(x)" }], flag: "" };
  const one = securityPrompt(h, "THE DIFF", t);
  assert.match(one, /<trigger>[\s\S]*math\.js: \+exec\(x\)/);
  assert.match(one, /<request>\nAdd a thing/);
  assert.match(one, /THE DIFF/);
  assert.doesNotMatch(one, /previous-findings/);
  assert.match(securityPrompt(h, "d", t, { findings: [F] }), /<previous-findings>[\s\S]*Shell injection/);
});
