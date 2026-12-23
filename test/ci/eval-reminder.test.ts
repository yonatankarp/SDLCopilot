import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { type Api, needsEvals, reminder, reminderDescription } from "../../ci/eval-reminder.ts";

const root = path.join(import.meta.dirname, "../..");
const env = { GITHUB_REPOSITORY: "o/r", PR_NUMBER: "7", HEAD_SHA: "abc", IS_FORK: "false", ACTOR: "someone" };

/** A fake GitHub API that records every call. */
function fakeApi(files: string[], statuses: { context: string }[] = [], fail = false) {
  const calls: { method: string; path: string; body?: object }[] = [];
  const api: Api = async (method, p, body) => {
    calls.push({ method, path: p, body });
    if (fail) throw new Error("GET x: 500");
    if (p.includes("/pulls/")) return files.map((filename) => ({ filename }));
    if (method === "GET" && p.includes("/statuses")) return statuses;
    return {};
  };
  return { api, calls };
}

test("needsEvals: prompts, schemas, model defaults and evals/, not README, docs or docs/evals results", () => {
  for (const f of ["src/features/review/prompts.ts", "src/core/models.ts", "src/core/runner.ts", "src/features/spec/index.ts", "evals/evals.ts", "evals/tasks/fix-add/task.json", "src/features/ship/ship.ts", "src/features/visual/config.ts"]) {
    assert.ok(needsEvals([f]), f);
  }
  for (const f of ["README.md", "docs/testing.md", "docs/evals/README.md", "docs/evals/results/x.json", "src/core/store.ts", "test/evals/evals.test.ts"]) {
    assert.ok(!needsEvals([f]), f);
  }
  assert.ok(needsEvals(["README.md", "src/features/review/prompts.ts"]));
});

test("a prompt change gets a pending evals status with the run command", async () => {
  const { api, calls } = fakeApi(["README.md", "src/features/review/prompts.ts"]);
  const logs: string[] = [];
  assert.equal(await reminder({ env, api, log: (l) => logs.push(l) }), 0);
  const post = calls.filter((c) => c.method === "POST");
  assert.equal(post.length, 1);
  assert.equal(post[0].path, "/repos/o/r/statuses/abc");
  const body = post[0].body as { state: string; context: string; description: string };
  assert.equal(body.state, "pending");
  assert.equal(body.context, "evals");
  assert.ok(body.description.includes("npm run eval -- --pr 7"));
  assert.equal(body.description, reminderDescription(7));
});

test("a README-only PR gets no status", async () => {
  const { api, calls } = fakeApi(["README.md"]);
  assert.equal(await reminder({ env, api, log: () => {} }), 0);
  assert.deepEqual(calls.filter((c) => c.method === "POST"), []);
  assert.ok(!calls.some((c) => c.path.includes("/statuses")), "it doesn't even look at the statuses");
});

test("fork and Dependabot PRs: no API call, exit 0", async () => {
  for (const over of [{ IS_FORK: "true" }, { ACTOR: "dependabot[bot]" }]) {
    const { api, calls } = fakeApi(["src/features/review/prompts.ts"]);
    assert.equal(await reminder({ env: { ...env, ...over }, api, log: () => {} }), 0);
    assert.deepEqual(calls, []);
  }
});

test("an evals status already on the commit is left alone", async () => {
  const { api, calls } = fakeApi(["src/features/review/prompts.ts"], [{ context: "test" }, { context: "evals" }]);
  assert.equal(await reminder({ env, api, log: () => {} }), 0);
  assert.deepEqual(calls.filter((c) => c.method === "POST"), []);
});

test("an API error only warns", async () => {
  const { api } = fakeApi(["src/features/review/prompts.ts"], [], true);
  const logs: string[] = [];
  assert.equal(await reminder({ env, api, log: (l) => logs.push(l) }), 0);
  assert.ok(logs.some((l) => l.startsWith("::warning::")));
});

test("the workflow: pull_request, statuses write, runs the script, no secrets", () => {
  const file = path.join(root, ".github/workflows/evals.yml");
  const text = fs.readFileSync(file, "utf8");
  assert.ok(!/secrets\./.test(text));
  const wf = parse(text);
  assert.deepEqual(Object.keys(wf.on), ["pull_request"]);
  assert.equal(wf.permissions.statuses, "write");
  assert.equal(wf.permissions.contents, "read");
  const job = wf.jobs.reminder;
  assert.equal(job.name, "evals reminder");
  assert.ok(job.steps.some((s: { run?: string }) => s.run === "node ci/eval-reminder.ts"));
});
