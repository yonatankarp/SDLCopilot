import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import type { RunCapture } from "../../../src/features/visual/capture.ts";
import { visual } from "../../../src/features/visual/index.ts";
import { createTicket, makeLab, MODELS } from "../../lab.ts";

test("a round where every surface was skipped shows its notes in the PR section, not older images", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-visual-"));
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "lab-repo-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["remote", "add", "origin", "https://github.com/octo/repo.git"], { cwd: repo });
  let skip = false;
  const runCapture: RunCapture = async (_t, cfg) => {
    if (skip) return { skipped: "Android SDK not found. Install it and set ANDROID_HOME.", shots: [], log: "", notes: [] };
    fs.mkdirSync(cfg.outDir, { recursive: true });
    const file = path.join(cfg.outDir, "main-light.png");
    fs.writeFileSync(file, "png");
    return { shots: [{ view: "Main", scheme: "light", file }], log: "", notes: [] };
  };
  const store = openStore(":memory:");
  const lab = makeLab({ store, more: [visual({ runCapture, platform: "linux", baseOf: () => "abc123def456", changedFiles: () => ["src/ui/a.tsx"], dataDir })] });
  createTicket(store, { id: "t-1", repo, baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", branch: "agent/t-1", worktree: repo, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0, statusSince: 0 });
  lab.core.addItem("t-1", { kind: "plan", text: "plan", meta: { visual: { skip: "", uiPatterns: ["src/ui/**"], surfaces: [{ kind: "android", start: "gradle", ready: "app", device: "Pixel", size: "", schemes: ["light"], schemeEnv: { light: [], dark: [] }, views: [{ name: "Main", target: "main", steps: [] }] }] } } });
  lab.core.milestone("t-1", "plan approved");
  const round = () => lab.core.continueAfter("checks", { ticket: store.getTicket("t-1") as Ticket, job: { ticketId: "t-1", prompt: "", counters: {} }, signal: new AbortController().signal });
  skip = true;
  await round();
  const api = lab.core.feature<{ publish: (t: Ticket) => Promise<string> }>("visual")!;
  const section = await api.publish(store.getTicket("t-1") as Ticket);
  assert.match(section, /## Screenshots/);
  assert.match(section, /Android SDK not found/);
});
