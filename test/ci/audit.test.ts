import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { ALLOW_FILE, AUDIT_ARGS, lockPackages, parseAllowlist, runAudit } from "../../ci/audit.ts";

const root = path.join(import.meta.dirname, "../..");
const TODAY = "2026-12-21";
const EVIL = "GHSA-aaaa-bbbb-cccc";
const OTHER = "GHSA-dddd-eeee-ffff";

const lock = (pkgs: Record<string, string>) => ({
  packages: { "": {}, ...Object.fromEntries(Object.entries(pkgs).map(([p, version]) => [p, { version }])) },
});

type Via = { id: string; severity: string; title?: string };
const audit = (vulns: Array<{ name: string; nodes: string[]; via: Via[] }>) =>
  JSON.stringify({
    vulnerabilities: Object.fromEntries(
      vulns.map(({ name, nodes, via }) => [
        name,
        {
          name,
          nodes,
          range: "*",
          via: via.map((v) => ({
            name,
            source: 1,
            severity: v.severity,
            title: v.title ?? "Bad thing",
            url: `https://github.com/advisories/${v.id}`,
          })),
        },
      ]),
    ),
  });

const allow = (...entries: string[]) => `accepted:\n${entries.join("\n")}\n`;
const entry = (id: string, expires = "2099-01-01", reason = "fine for now") =>
  `  - id: ${id}\n    reason: "${reason}"\n    expires: ${expires}`;

const run = (input: Partial<Parameters<typeof runAudit>[0]> & Pick<Parameters<typeof runAudit>[0], "headLock">) =>
  runAudit({ auditJson: audit([]), baseLock: null, allowText: null, today: TODAY, ...input });

const EVIL_PATH = "node_modules/a/node_modules/evil";
const added = {
  headLock: lock({ "node_modules/a": "1.0.0", [EVIL_PATH]: "1.0.0" }),
  baseLock: lock({ "node_modules/a": "1.0.0" }),
  auditJson: audit([{ name: "evil", nodes: [EVIL_PATH], via: [{ id: EVIL, severity: "high", title: "Remote code execution" }] }]),
};
const present = {
  headLock: lock({ "node_modules/y": "2.0.0" }),
  baseLock: lock({ "node_modules/y": "2.0.0" }),
  auditJson: audit([{ name: "y", nodes: ["node_modules/y"], via: [{ id: OTHER, severity: "high" }] }]),
};

test("AC1: a PR adding a package with a high advisory fails and names it", () => {
  const direct = {
    headLock: lock({ "node_modules/evil": "1.0.0" }),
    baseLock: lock({}),
    auditJson: audit([{ name: "evil", nodes: ["node_modules/evil"], via: [{ id: EVIL, severity: "high" }] }]),
  };
  for (const input of [added, direct]) {
    const result = run(input);
    assert.equal(result.exitCode, 1);
    for (const part of ["evil", "1.0.0", EVIL, "changed by this PR"]) assert.ok(result.report.includes(part), part);
  }
});

test("AC2: a PR bumping a package to a version with a critical advisory fails", () => {
  const result = run({
    headLock: lock({ "node_modules/x": "1.1.0" }),
    baseLock: lock({ "node_modules/x": "1.0.0" }),
    auditJson: audit([{ name: "x", nodes: ["node_modules/x"], via: [{ id: EVIL, severity: "critical" }] }]),
  });
  assert.equal(result.exitCode, 1);
});

test("AC3: an advisory on a package the PR didn't change only warns", () => {
  const result = run(present);
  assert.equal(result.exitCode, 0);
  assert.deepEqual(result.errors, []);
  const warnings = result.report.split("### Warnings")[1];
  assert.match(warnings, /\| y \|.*already on the base branch/);
  assert.ok(!result.report.includes("Fails the check"));
});

test("AC4: without a base lock (push, nightly, manual) any high advisory fails", () => {
  const result = run({ ...present, baseLock: null });
  assert.equal(result.exitCode, 1);
  assert.match(result.report.split("### Fails the check")[1], new RegExp(OTHER));
});

test("AC5: moderate and low advisories are ignored", () => {
  const result = run({
    headLock: lock({ "node_modules/m": "1.0.0", "node_modules/l": "1.0.0" }),
    baseLock: lock({}),
    auditJson: audit([
      { name: "m", nodes: ["node_modules/m"], via: [{ id: EVIL, severity: "moderate" }] },
      { name: "l", nodes: ["node_modules/l"], via: [{ id: OTHER, severity: "low" }] },
    ]),
  });
  assert.equal(result.exitCode, 0);
  assert.match(result.report, /No high or critical advisories\./);
  assert.ok(!result.report.includes(EVIL) && !result.report.includes(OTHER));
  assert.deepEqual([...result.errors, ...result.warnings], []);
});

test("AC6: an accepted advisory with a future expiry neither fails nor warns", () => {
  const result = run({ ...added, allowText: allow(entry(EVIL)) });
  assert.equal(result.exitCode, 0);
  assert.deepEqual([...result.errors, ...result.warnings], []);
  assert.ok(!result.report.includes(EVIL));
});

test("AC7: an expired acceptance fails again on a PR and on nightly", () => {
  assert.equal(run({ ...added, allowText: allow(entry(EVIL, TODAY)) }).exitCode, 1);
  assert.equal(run({ ...present, baseLock: null, allowText: allow(entry(OTHER, "2026-12-20")) }).exitCode, 1);
});

test("AC8: malformed accept-list entries fail on PR and nightly runs", async (t) => {
  const cases: Array<[string, string, string[]]> = [
    ["empty reason", allow(entry(EVIL, "2099-01-01", " ")), ["entry 1", EVIL, "reason"]],
    ["missing expires", allow(`  - id: ${EVIL}\n    reason: ok`), ["entry 1", EVIL, "expires is missing"]],
    ["unparseable expires", allow(entry(EVIL, "2026-13-45")), ["entry 1", EVIL, "2026-13-45"]],
    ["duplicate id", allow(entry(EVIL), entry(EVIL)), ["entry 2", EVIL, "duplicate"]],
  ];
  for (const [name, allowText, parts] of cases) {
    await t.test(name, () => {
      for (const baseLock of [lock({}), null]) {
        const result = run({ headLock: lock({}), baseLock, allowText });
        assert.equal(result.exitCode, 1);
        for (const part of parts) assert.ok(result.errors.join("\n").includes(part), part);
      }
    });
  }
});

test("AC9: an accept-list entry matching nothing is reported stale but passes", () => {
  const result = run({ headLock: lock({}), allowText: allow(entry(EVIL)) });
  assert.equal(result.exitCode, 0);
  assert.ok(result.warnings.join("\n").includes(`Stale accept-list entry ${EVIL}`));
  assert.ok(result.report.includes(`Stale accept-list entry ${EVIL}`));
});

test("AC10: an unreachable registry passes with a warning on PR and nightly", () => {
  const outage = JSON.stringify({ error: { code: "ENOTFOUND", summary: "getaddrinfo ENOTFOUND registry.npmjs.org" } });
  for (const auditJson of [outage, null, "not json"]) {
    for (const baseLock of [lock({}), null]) {
      const result = run({ headLock: lock({}), baseLock, auditJson });
      assert.equal(result.exitCode, 0);
      assert.match(result.warnings.join("\n"), /did not run/);
      assert.match(result.report, /did not run/);
    }
  }
});

test("AC11: the failure report lists every field and how to accept", () => {
  const { report } = run({
    headLock: lock({ ...{ "node_modules/y": "2.0.0" }, "node_modules/evil": "1.0.0" }),
    baseLock: lock({ "node_modules/y": "2.0.0" }),
    auditJson: audit([
      { name: "evil", nodes: ["node_modules/evil"], via: [{ id: EVIL, severity: "high", title: "Remote code execution" }] },
      { name: "y", nodes: ["node_modules/y"], via: [{ id: OTHER, severity: "critical", title: "Old hole" }] },
    ]),
  });
  const [failing, warnings] = report.split("### Warnings");
  const row = (id: string) => `[${id}](https://github.com/advisories/${id})`;
  assert.ok(failing.includes(`| evil | 1.0.0 | ${row(EVIL)} | high | Remote code execution | changed by this PR |`));
  assert.ok(warnings.includes(`| y | 2.0.0 | ${row(OTHER)} | critical | Old hole | already on the base branch |`));
  for (const part of ["### Fails the check", ALLOW_FILE, "`id`", "`reason`", "`expires`"]) {
    assert.ok(report.includes(part), part);
  }
});

test("AC14: a new devDependency with a high advisory fails, and npm audit omits nothing", () => {
  const headLock = { packages: { "": {}, "node_modules/evil": { version: "1.0.0", dev: true } } };
  const result = run({
    headLock,
    baseLock: lock({}),
    auditJson: audit([{ name: "evil", nodes: ["node_modules/evil"], via: [{ id: EVIL, severity: "high" }] }]),
  });
  assert.equal(result.exitCode, 1);
  assert.ok(!AUDIT_ARGS.some((a) => a.startsWith("--omit") || a.startsWith("--only")));
});

test("lockPackages reads scoped and nested package names", () => {
  const found = lockPackages(lock({ "node_modules/@s/p": "1.0.0", "node_modules/a/node_modules/b": "2.0.0" }));
  assert.deepEqual([...found.values()], [{ name: "@s/p", version: "1.0.0" }, { name: "b", version: "2.0.0" }]);
});

test("CLI: exit code, stdout report and step summary", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = (name: string, text: string) => {
    fs.writeFileSync(path.join(dir, name), text);
    return path.join(dir, name);
  };
  const head = file("head.json", JSON.stringify(added.headLock));
  const base = file("base.json", JSON.stringify(added.baseLock));
  const summary = file("summary.md", "");
  const cli = (auditJson: string) =>
    spawnSync(
      process.execPath,
      ["ci/audit.ts", "--lock", head, "--base-lock", base, "--allow", path.join(dir, "none.yml"),
        "--audit-json", file("audit.json", auditJson), "--today", TODAY],
      { cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: summary } },
    );

  const failed = cli(added.auditJson);
  assert.equal(failed.status, 1, failed.stderr);
  assert.match(failed.stdout, /::error title=Dependency audit::evil@1\.0\.0/);
  assert.match(fs.readFileSync(summary, "utf8"), /## Dependency audit/);

  const outage = cli(JSON.stringify({ error: { code: "ENOTFOUND" } }));
  assert.equal(outage.status, 0, outage.stderr);
  assert.match(outage.stdout, /::warning title=Dependency audit::/);
});

test("the committed accept list is valid", () => {
  assert.deepEqual(parseAllowlist(fs.readFileSync(path.join(root, ALLOW_FILE), "utf8")).errors, []);
});

test("AC13: the audit is one non-matrix, required-to-pass job on every trigger", () => {
  const workflow = parse(fs.readFileSync(path.join(root, ".github/workflows/test.yml"), "utf8"));
  for (const trigger of ["pull_request", "push", "schedule", "workflow_dispatch"]) assert.ok(trigger in workflow.on, trigger);
  const job = workflow.jobs.audit;
  assert.equal(job.name, "audit");
  assert.equal(job.if, undefined);
  assert.equal(job.strategy, undefined);
  assert.equal(job["continue-on-error"], undefined);
  assert.equal(typeof job["runs-on"], "string");
  const steps: Array<{ run?: string; if?: string }> = job.steps;
  assert.ok(steps.some((s) => s.run?.includes("node ci/audit.ts") && s.run.includes("--base-lock")));
  assert.ok(steps.some((s) => s.if === "github.event_name == 'pull_request'" && s.run?.includes("base-lock.json")));
  const all = Object.values(workflow.jobs as Record<string, { steps: Array<{ run?: string }> }>);
  assert.equal(all.filter((j) => j.steps.some((s) => s.run?.includes("ci/audit.ts"))).length, 1);
  assert.ok(!all.some((j) => j.steps.some((s) => s.run?.includes("--omit"))));
});
