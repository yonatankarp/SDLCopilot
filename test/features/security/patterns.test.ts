import { test } from "node:test";
import assert from "node:assert/strict";
import { changedPaths, parsePatterns, SECURITY_PATTERNS, securityMatches } from "../../../src/features/security/patterns.ts";

const hunk = (file: string, ...lines: string[]) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n${lines.join("\n")}\n`;

test("changedPaths reads diff headers", () => {
  const d = hunk("a.ts", "+x") + hunk("b/c.ts", "+y") + hunk("a.ts", "+z");
  assert.deepEqual(changedPaths(d), ["a.ts", "b/c.ts"]);
});

test("a README-only change matches nothing", () => {
  assert.deepEqual(securityMatches(hunk("README.md", "+Some docs"), SECURITY_PATTERNS), []);
});

test("a shell line matches the shell pattern, with file and line", () => {
  const m = securityMatches(hunk("src/x.ts", "+execSync(`git ${b}`)"), SECURITY_PATTERNS);
  assert.equal(m.length, 1);
  assert.match(m[0].pattern, /child_process/, "the shell pattern, wherever it is in the list");
  assert.match(m[0].where, /^src\/x\.ts: \+execSync/);
});

test("a permissions path matches", () => {
  const m = securityMatches(hunk("src/core/permissions.ts", "+// docs"), SECURITY_PATTERNS);
  assert.equal(m[0].where, "path src/core/permissions.ts");
});

test("parsePatterns: undefined → built-in, '' → [], 'a,b' → two", () => {
  assert.equal(parsePatterns(undefined), SECURITY_PATTERNS);
  assert.deepEqual(parsePatterns(""), []);
  assert.equal(parsePatterns("a, b").length, 2);
});

test("at most 10 matches", () => {
  const lines = Array.from({ length: 30 }, (_, i) => `+execSync(${i})`);
  assert.equal(securityMatches(hunk("src/x.ts", ...lines), SECURITY_PATTERNS).length, 10);
});

test("ordinary path code, imports, links and token counts don't trigger; traversal, the path guard, auth and secrets do", () => {
  const hits = (line: string, file = "src/x.ts") => securityMatches(hunk(file, line), SECURITY_PATTERNS).length > 0;
  for (const line of [
    "+  const dir = path.join(root, ticketId);",
    "+  const abs = path.resolve(cwd, file);",
    "+  const wt = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), \"lab-\")));",
    "+import { decisionsBlock } from \"../../core/markdown.ts\";",
    "+const root = path.join(import.meta.dirname, \"../..\");",
    "+See [the guide](../guide/review.md).",
    "+  const tokens = usage.input_tokens + usage.output_tokens;",
    "+  author: commit.author,",
  ]) assert.ok(!hits(line, line.includes("](") ? "docs/a.md" : "src/x.ts"), line);
  for (const line of [
    "+  const file = path.join(root, req.query.name); // name may be ../../etc/passwd",
    "+  fs.readFileSync(`${dir}/..\\\\secret.txt`);",
    "+  if (url.includes(\"%2e%2e\")) return;",
    "+  const rel = relativeInside(p, worktree);",
    "+  headers: { Authorization: `Bearer ${key}` },",
    "+  const apiToken = loadOrCreateTokenHash(dir);",
    "+  env: { GH_TOKEN: process.env.GH_TOKEN },",
    "+  const password = form.get(\"password\");",
    "+  // never log the client secret",
    "+  const apiKey = process.env.ANTHROPIC_API_KEY;",
  ]) assert.ok(hits(line), line);
});

test("what gives an agent more to do matches in the lab's own words too: a tool that never asks, a phase's abilities", () => {
  for (const line of ["+  return { labTools: { x: [deploy] } };", '+  abilities: ["read", "run"],']) assert.equal(securityMatches(hunk("src/features/x/index.ts", line), SECURITY_PATTERNS).length, 1, line);
});
