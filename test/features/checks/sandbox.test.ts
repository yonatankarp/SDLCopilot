import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCheckRunner } from "../../../src/features/checks/sandbox.ts";
import { js, privateDir, READ, sbx, win } from "../../sandbox.ts";

test("checks get a private HOME and none of your other env vars", sbx, async () => {
  const dataDir = privateDir("lab-data-");
  const worktree = path.join(dataDir, "worktrees", "t-1");
  fs.mkdirSync(worktree, { recursive: true });
  process.env.LAB_TEST_SECRET = "s3cret";
  try {
    const runCheck = await createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 20_000 });
    const r = await runCheck(js(worktree, `console.log([process.env.HOME, process.env.LAB_TEST_SECRET ?? "unset", process.env.CI].join("|"))`), worktree, worktree, new AbortController().signal);
    const [home, secret, ci] = r.output.trim().split("|");
    assert.deepEqual([secret, ci], ["unset", "true"]);
    // Windows gives the check the sandbox account's own HOME and profile folders; elsewhere the ticket's own, in check-home.
    if (win) assert.notEqual(home, os.homedir());
    else assert.equal(home, path.join(dataDir, "check-home", "homes", "t-1"));
  } finally {
    delete process.env.LAB_TEST_SECRET;
  }
});

test("checks get ANDROID_HOME and can read the SDK it names", { ...sbx, skip: sbx.skip || (win && "Windows passes only a fixed env to the check") }, async () => {
  const dataDir = privateDir("lab-data-");
  const worktree = path.join(dataDir, "worktrees", "t-1");
  fs.mkdirSync(worktree, { recursive: true });
  const sdk = privateDir("android-sdk-");
  fs.writeFileSync(path.join(sdk, "source.properties"), "sdk");
  const saved = process.env.ANDROID_HOME;
  process.env.ANDROID_HOME = sdk;
  try {
    const runCheck = await createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 20_000 });
    const r = await runCheck(js(worktree, `console.log(process.env.ANDROID_HOME + "|" + require("fs").readFileSync(require("path").join(process.env.ANDROID_HOME, "source.properties"), "utf8"))`), worktree, worktree, new AbortController().signal);
    assert.equal(r.output.trim(), `${sdk}|sdk`);
  } finally {
    if (saved === undefined) delete process.env.ANDROID_HOME;
    else process.env.ANDROID_HOME = saved;
  }
});

test("the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees", sbx, async () => {
  const dataDir = privateDir("lab-data-");
  const repo = path.join(dataDir, "repo");
  for (const d of ["worktrees/t-1", "worktrees/t-2", "repo/.git"]) fs.mkdirSync(path.join(dataDir, d), { recursive: true });
  fs.writeFileSync(path.join(dataDir, "lab.db"), "tickets");
  fs.writeFileSync(path.join(dataDir, "worktrees/t-2/other.txt"), "other ticket");
  fs.writeFileSync(path.join(dataDir, "worktrees/t-1/mine.txt"), "mine");
  const mine = path.join(dataDir, "worktrees/t-1");
  const runCheck = await createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 20_000 });
  const run = (code: string) => runCheck(js(mine, code), mine, repo, new AbortController().signal);
  assert.equal((await run(READ("mine.txt"))).output, "mine");
  const db = await run(READ("../../lab.db"));
  assert.notEqual(db.exitCode, 0);
  assert.doesNotMatch(db.output, /tickets/);
  assert.doesNotMatch((await run(READ("../t-2/other.txt"))).output, /other ticket/);
});

// shortcut (createCheckRunner): on Windows tickets share one check HOME.
test("proof: one ticket's check can't plant files in another ticket's check HOME", process.platform === "win32" ? { skip: "Windows: tickets share one check HOME (createCheckRunner)" } : sbx, async () => {
  const dataDir = privateDir("lab-data-");
  const [t1, t2] = ["worktrees/t-1", "worktrees/t-2"].map((d) => path.join(dataDir, d));
  for (const d of [t1, t2]) fs.mkdirSync(path.join(d, ".git"), { recursive: true });
  const runCheck = await createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 20_000 });
  // Ticket 1 plants an .npmrc in its HOME; ticket 2's check then reads its own HOME.
  const plant = await runCheck(js(t1, `require("fs").writeFileSync(require("path").join(process.env.HOME, ".npmrc"), "PROOF-PLANTED")`), t1, t1, new AbortController().signal);
  assert.equal(plant.exitCode, 0, plant.output);
  const read = await runCheck(js(t2, `try { process.stdout.write(require("fs").readFileSync(require("path").join(process.env.HOME, ".npmrc"), "utf8")) } catch { process.stdout.write("none") }`), t2, t2, new AbortController().signal);
  assert.doesNotMatch(read.output, /PROOF-PLANTED/, "ticket 1's .npmrc runs in ticket 2's npm");
});
