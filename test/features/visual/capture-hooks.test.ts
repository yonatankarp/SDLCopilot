import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCaptureRunner } from "../../../src/features/visual/capture.ts";
import type { Surface } from "../../../src/features/visual/config.ts";
import type { Ticket } from "../../../src/core/store.ts";

test("the base checkout runs none of the repo's git hooks", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "lab-hooks-"));
  const g = (...a: string[]) => execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: repo, encoding: "utf8" }).trim();
  g("init", "-q");
  fs.mkdirSync(path.join(repo, ".hooks"));
  const marker = path.join(repo, "hook-ran");
  fs.writeFileSync(path.join(repo, ".hooks", "post-checkout"), `#!/bin/sh\ntouch "${marker}"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(repo, "a.txt"), "a");
  g("add", "-A");
  g("commit", "-qm", "one");
  g("config", "core.hooksPath", ".hooks");
  const sha = g("rev-parse", "HEAD");
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cap-"));
  const surface: Surface = { kind: "web", start: "run", ready: "x", device: "", size: "", schemes: ["light"], schemeEnv: { light: [], dark: [] }, views: [{ name: "Main", target: "/", steps: [] }] };
  const runCapture = createCaptureRunner({ dataDir, allowedDomains: [], timeoutMs: 60_000 }, {
    platform: "linux", which: () => true, codeDir: "/lab/visual",
    run: async (p) => ({ exitCode: 0, output: String(fs.existsSync(path.join(p.worktree, "a.txt"))), timedOut: false, durationMs: 1 }),
  });
  const ticket = { id: "t-1", repo, worktree: repo } as Ticket;
  await runCapture(ticket, { surface, base: sha, outDir: path.join(dataDir, "out") }, "base", new AbortController().signal);
  assert.ok(!fs.existsSync(marker), "post-checkout didn't run");
});
