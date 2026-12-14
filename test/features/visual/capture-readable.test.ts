import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCaptureRunner, playwrightCoreDir } from "../../../src/features/visual/capture.ts";
import type { Surface } from "../../../src/features/visual/config.ts";
import type { Ticket } from "../../../src/core/store.ts";

test("the sandbox can read the folder playwright-core loads from", async () => {
  const dir = playwrightCoreDir();
  assert.ok(dir && fs.existsSync(path.join(dir, "package.json")), "playwright-core resolves from the lab's code");
  const readables: string[][] = [];
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cap-"));
  const surface: Surface = {
    kind: "web", start: "run", ready: "x", device: "", size: "", schemes: ["light"], schemeEnv: { light: [], dark: [] },
    views: [{ name: "Main", target: "/", steps: [] }],
  };
  const runCapture = createCaptureRunner({ dataDir, allowedDomains: [], timeoutMs: 60_000 }, {
    platform: "linux", which: () => true, codeDir: "/lab/visual", git: () => {},
    run: async (p) => (readables.push(p.readable), { exitCode: 0, output: "", timedOut: false, durationMs: 1 }),
  });
  const ticket = { id: "t-1", repo: "/repo", worktree: "/repo-wt" } as Ticket;
  await runCapture(ticket, { surface, base: "abcdef1234567890", outDir: path.join(dataDir, "out") }, "head", new AbortController().signal);
  assert.ok(readables[0]?.includes(dir!), JSON.stringify(readables));
});
