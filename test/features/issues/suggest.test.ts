import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import type { Gh } from "../../../src/core/git.ts";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { QueryFn } from "../../../src/core/runner.ts";
import { openStore } from "../../../src/core/store.ts";
import { issues } from "../../../src/features/issues/index.ts";
import { MAX_LINKS, suggestPrompt, type SuggestIssue, validLinks } from "../../../src/features/issues/suggest.ts";
// @ts-expect-error: the page's plain JS module, no types
import { orderBacklog } from "../../../public/js/features/issues/deps.js";
import { makeLab } from "../../lab.ts";

const issue = (n: number, extra: Partial<SuggestIssue> = {}): SuggestIssue => ({
  key: `o/r#${n}`, number: n, title: `Issue ${n}`, author: "ana", labels: [], createdAt: "2026-01-01", updatedAt: "2026-01-01", body: `Body ${n}`, blockedBy: [], association: "NONE", ...extra,
});

test("suggested links are kept only between issues it was sent, once each, and never one already there or decided", () => {
  const sent = [issue(1), issue(2, { blockedBy: ["o/r#3"] }), issue(3)];
  const raw = [
    { issue: "O/R#2 ", blockedBy: "o/r#1", reason: "Needs\nthe   API first." }, // kept: case and spaces don't matter
    { issue: "o/r#2", blockedBy: "o/r#1", reason: "again" }, // twice
    { issue: "o/r#2", blockedBy: "o/r#3", reason: "already a link" },
    { issue: "o/r#1", blockedBy: "o/r#1", reason: "itself" },
    { issue: "o/r#1", blockedBy: "x/y#9", reason: "not sent" },
    { issue: "o/r#3", blockedBy: "o/r#1", reason: "dismissed before" },
    { issue: 3, blockedBy: "o/r#1" },
    { issue: "o/r#1", blockedBy: "o/r#3", reason: "x".repeat(500) }, // kept, reason cut
  ];
  const out = validLinks(raw, sent, new Set(["o/r#3 o/r#1"]));
  assert.deepEqual(out.map((l) => [l.issue, l.blockedBy]), [["o/r#2", "o/r#1"], ["o/r#1", "o/r#3"]]);
  assert.equal(out[0].reason, "Needs the API first.");
  assert.equal(out[1].reason.length, 200);
  assert.deepEqual(validLinks("nonsense", sent, new Set()), []);
  const many = Array.from({ length: 30 }, (_, i) => issue(i + 1));
  assert.equal(validLinks(many.slice(1).map((i) => ({ issue: i.key, blockedBy: "o/r#1", reason: "r" })), many, new Set()).length, MAX_LINKS);
});

test("the prompt quotes each issue, cuts long bodies, and lists the links already there", () => {
  const text = suggestPrompt([issue(1, { body: "x".repeat(5000), labels: ["bug"] }), issue(2, { blockedBy: ["o/r#1"] })]);
  assert.match(text, /they don't change what you do here/);
  assert.match(text, /<issue key="o\/r#1">\nTitle: Issue 1\nLabels: bug\n\nx{1500}\n\[cut\]\n<\/issue>/);
  assert.match(text, /<issue key="o\/r#2">\nTitle: Issue 2\nAlready blocked by: o\/r#1\n/);
});

test("an accepted suggestion that closes a loop is flagged as a cycle, and the rest is still ordered", () => {
  const out = orderBacklog([{ ...issue(1), blockedBy: ["o/r#2"] }, { ...issue(2), blockedBy: ["o/r#1"] }, issue(3)]);
  assert.deepEqual(out.map((i: any) => [i.number, i.cycle]), [[3, false], [1, true], [2, true]]);
});

test("routes: a run proposes links and logs its cost; the same backlog makes no new call; accepted links order the backlog; decided ones aren't proposed again", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "suggest-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["remote", "add", "origin", "https://github.com/Octo/Repo.git"], { cwd: repo });
  let updated = "2026-01-01";
  const node = (n: number) => ({ number: n, title: `Issue ${n}`, body: "", createdAt: `2026-01-0${n}`, updatedAt: updated, author: { login: "ana" }, labels: { nodes: [] }, blockedBy: { nodes: [] } });
  const gh: Gh = async () => JSON.stringify({ data: { repository: { issues: { nodes: [node(1), node(2), node(3)] } } } });
  const prompts: string[] = [];
  const options: Options[] = [];
  let answer: unknown[] = [];
  const query: QueryFn = ({ prompt, options: o }) => (async function* () {
    prompts.push(String(prompt));
    options.push(o);
    yield { type: "result", subtype: "success", structured_output: { links: answer }, total_cost_usd: 0.02 } as never;
  })();
  const store = openStore(":memory:");
  const lab = makeLab({ store, events: new EventEmitter(), more: [issues({ gh, query, allowed: (r) => r === repo })] });
  const call = async (method: string, p: string, body?: unknown) => {
    const route = lab.routes().find((r) => r.method === method && r.path === p)!;
    return route.handle({ url: new URL(`http://x${p}?repo=${encodeURIComponent(repo)}`), params: [], req: Readable.from([JSON.stringify(body ?? {})]) } as never) as any;
  };

  answer = [{ issue: "octo/repo#2", blockedBy: "octo/repo#1", reason: "Uses 1's API." }, { issue: "octo/repo#3", blockedBy: "octo/repo#1", reason: "Same file." }];
  process.env.LAB_TEST_TOKEN = "secret";
  const first = await call("POST", "/api/issues/suggestions", { repos: [repo, "/not-offered"] }).finally(() => delete process.env.LAB_TEST_TOKEN);
  // The run's guards: no secrets in its env, no MCP servers but ours, the per-run budget.
  assert.equal(options[0].strictMcpConfig, true);
  assert.deepEqual(options[0].mcpServers, {});
  assert.equal(options[0].maxBudgetUsd, 0.1);
  assert.ok(options[0].env && !("LAB_TEST_TOKEN" in options[0].env), "secrets stay out of its env");
  assert.deepEqual(options[0].tools, []);
  assert.deepEqual(first.links.map((l: any) => l.issue), ["octo/repo#2", "octo/repo#3"]);
  assert.equal(first.costUsd, 0.02);
  assert.equal(store.spentSince(0), 0.02, "its cost counts in today's spend");
  assert.match(prompts[0], /<issue key="octo\/repo#1">/);

  const again = await call("POST", "/api/issues/suggestions", { repos: [repo] });
  assert.equal(prompts.length, 1, "nothing changed: no new call");
  assert.deepEqual(again, { links: first.links, costUsd: 0 });

  await call("POST", "/api/issues/suggestions/decide", { issue: "octo/repo#2", blockedBy: "octo/repo#1", accept: true });
  const { links } = await call("POST", "/api/issues/suggestions/decide", { issue: "octo/repo#3", blockedBy: "octo/repo#1", accept: false });
  assert.deepEqual(links, []);
  await assert.rejects(call("POST", "/api/issues/suggestions/decide", { issue: "octo/repo#3", blockedBy: "octo/repo#1", accept: true }), /No such suggestion/);

  const listed = await call("GET", "/api/issues");
  assert.deepEqual(listed.issues.map((i: any) => [i.number, i.blockedBy]), [[1, []], [2, ["octo/repo#1"]], [3, []]]);
  assert.ok(listed.issues.every((i: any) => !("body" in i)), "bodies stay on the server");

  updated = "2026-02-01"; // the backlog changed: a new call, which is told about the accepted link
  const third = await call("POST", "/api/issues/suggestions", { repos: [repo] });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /<issue key="octo\/repo#2">\nTitle: Issue 2\nAlready blocked by: octo\/repo#1/);
  assert.deepEqual(third.links, [], "the accepted and the dismissed link aren't proposed again");
  assert.deepEqual(await call("GET", "/api/issues/suggestions"), { links: [], available: true });
});

test("routes: a run for one repo's tab leaves another repo's suggestions alone, and coming back to it makes no new call", async () => {
  const repoAt = (url: string) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suggest-"));
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["remote", "add", "origin", url], { cwd: dir });
    return dir;
  };
  const a = repoAt("https://github.com/o/a.git");
  const b = repoAt("https://github.com/o/B.git");
  const node = (n: number) => ({ number: n, title: `Issue ${n}`, body: "", createdAt: `2026-01-0${n}`, updatedAt: "2026-01-01", author: { login: "ana" }, labels: { nodes: [] }, blockedBy: { nodes: [] } });
  const gh: Gh = async () => JSON.stringify({ data: { repository: { issues: { nodes: [node(1), node(2)] } } } });
  const prompts: string[] = [];
  const query: QueryFn = ({ prompt }) => (async function* () {
    prompts.push(String(prompt));
    const name = /<issue key="([^#]+)#/.exec(String(prompt))![1];
    yield { type: "result", subtype: "success", structured_output: { links: [{ issue: `${name}#2`, blockedBy: `${name}#1`, reason: "r" }] }, total_cost_usd: 0.01 } as never;
  })();
  const lab = makeLab({ store: openStore(":memory:"), events: new EventEmitter(), more: [issues({ gh, query, allowed: (r) => r === a || r === b })] });
  const suggest = (repos: string[]) => lab.routes().find((r) => r.method === "POST" && r.path === "/api/issues/suggestions")!
    .handle({ url: new URL("http://x/api/issues/suggestions"), params: [], req: Readable.from([JSON.stringify({ repos })]) } as never) as any;

  await suggest([a]);
  const both = await suggest([b]);
  assert.equal(prompts.length, 2);
  assert.doesNotMatch(prompts[1], /o\/a#/, "only the tab's repo is sent");
  assert.deepEqual(both.links.map((l: any) => l.issue), ["o/a#2", "o/b#2"], "a's suggestion is still there");
  const back = await suggest([a]);
  assert.equal(prompts.length, 2, "a's backlog is unchanged: no new call");
  assert.equal(back.costUsd, 0);
});
