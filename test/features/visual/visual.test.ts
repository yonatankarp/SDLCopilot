import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Job } from "../../../src/core/feature.ts";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import type { CaptureOutcome, CaptureRequest, RunCapture } from "../../../src/features/visual/capture.ts";
import type { VisualOutput } from "../../../src/features/visual/config.ts";
import { visual, type VisualMeta } from "../../../src/features/visual/index.ts";
import { createTicket, gitRepo, makeLab } from "../../lab.ts";

const view = (name: string) => ({ name, target: `/${name.toLowerCase()}`, steps: [] });
const config = (o: Partial<VisualOutput["surfaces"][0]> = {}, uiPatterns = ["src/ui/**"]): VisualOutput => ({
  skip: "",
  uiPatterns,
  surfaces: [{ kind: "web", start: "npm run dev", ready: "http://localhost:5173", device: "", size: "", schemes: ["light", "dark"], schemeEnv: { light: [], dark: [] }, views: [view("Inbox"), view("New ticket dialog")], ...o }],
});

interface Call { tree: string; cfg: CaptureRequest }

function setup(opts: { git?: boolean; platform?: NodeJS.Platform; changed?: string[]; fail?: (tree: string, view: string) => string | undefined; outcome?: (tree: string) => Partial<CaptureOutcome> | undefined } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-visual-"));
  const calls: Call[] = [];
  const runCapture: RunCapture = async (_t, cfg, tree) => {
    calls.push({ tree, cfg });
    fs.mkdirSync(cfg.outDir, { recursive: true });
    const shots: CaptureOutcome["shots"] = [];
    for (const v of cfg.views ?? cfg.surface.views) {
      for (const scheme of cfg.surface.schemes) {
        const error = opts.fail?.(tree, v.name);
        if (error) { shots.push({ view: v.name, scheme, error }); continue; }
        const file = path.join(cfg.outDir, `${v.name.replace(/\W+/g, "-")}-${scheme}.png`);
        fs.writeFileSync(file, `${tree}:${v.name}:${scheme}`);
        shots.push({ view: v.name, scheme, file });
      }
    }
    return { shots, log: "", notes: [], ...opts.outcome?.(tree) };
  };
  const store = openStore(":memory:");
  const lab = makeLab({
    store,
    more: [visual({ runCapture, platform: opts.platform ?? "linux", baseOf: () => "abc123def456", changedFiles: () => opts.changed ?? ["src/ui/inbox.tsx"], dataDir })],
  });
  // git: a real checkout with a GitHub origin, for publish().
  const repo = opts.git ? gitRepo("https://github.com/octo/repo.git") : undefined;
  // Fetch and push go to a folder that isn't there, never to GitHub.
  if (repo) execFileSync("git", ["config", `url.${path.join(repo, "no-network")}/.insteadOf`, "https://github.com/"], { cwd: repo });
  createTicket(store, repo ? { repo, worktree: repo } : {});
  const approve = (c: unknown) => {
    lab.core.addItem("t-1", { kind: "plan", text: "plan", meta: { visual: c } });
    lab.core.milestone("t-1", "plan approved");
  };
  const afterBuild = async () => {
    const job: Job = { ticketId: "t-1", prompt: "", counters: {} };
    await lab.core.continueAfter("checks", { ticket: store.getTicket("t-1") as Ticket, job, signal: new AbortController().signal });
  };
  const items = () => store.listItems("t-1").filter((i) => i.kind === "visual");
  return { store, lab, calls, approve, afterBuild, items, dataDir, status: () => store.getTicket("t-1")!.status };
}

test("AC1: a skip in the plan is noted, and no image is ever taken", async () => {
  const s = setup();
  s.approve({ skip: "no way to start the UI", uiPatterns: [], surfaces: [] });
  assert.match(s.items()[0].text, /Visual check skipped: no way to start the UI/);
  await s.afterBuild();
  assert.equal(s.calls.length, 0);
  assert.equal(s.items().length, 1, "no second item");
});

test("AC12, AC26: captures use the command approved with the plan, the latest approval", async () => {
  const s = setup();
  s.approve(config({ start: "npm run dev" }));
  s.approve(config({ start: "npm run dev:revised" }));
  await s.afterBuild();
  assert.ok(s.calls.length > 0);
  assert.ok(s.calls.every((c) => c.cfg.surface.start === "npm run dev:revised"), "base and head both run the approved command");
});

test("AC13: a change that touches no UI file takes no images and adds no item", async () => {
  const s = setup({ changed: ["src/server/db.ts"] });
  s.approve(config());
  const before = s.items().length;
  await s.afterBuild();
  assert.equal(s.calls.length, 0);
  assert.equal(s.items().length, before);
  assert.equal(s.status(), "done", "the ticket goes on");
});

test("AC14: 2 views × 2 schemes × before/after = 8 images", async () => {
  const s = setup();
  s.approve(config());
  await s.afterBuild();
  const m = s.items().at(-1)!.meta as unknown as VisualMeta;
  assert.equal(m.shots.length, 4);
  const files = m.shots.flatMap((x) => [x.before, x.after]);
  assert.equal(files.filter(Boolean).length, 8);
  for (const f of files) assert.ok(fs.existsSync(f!), f);
  assert.deepEqual([...new Set(m.shots.map((x) => x.status))], ["ok"]);
  assert.ok(files[0]!.startsWith(path.join(s.dataDir, "visual", "t-1")), "kept under the data dir");
  assert.ok(files.every((f) => !f!.includes(`${path.sep}work${path.sep}`)));
});

test("the base is captured once for the same commit and config", async () => {
  const s = setup();
  s.approve(config());
  await s.afterBuild();
  await s.afterBuild();
  assert.equal(s.calls.filter((c) => c.tree === "base").length, 1);
  assert.equal(s.calls.filter((c) => c.tree === "head").length, 2);
  const second = s.items().at(-1)!.meta as unknown as VisualMeta;
  assert.ok(second.shots.every((x) => x.before && fs.existsSync(x.before)));
});

test("AC15: a view that only exists on the branch is 'new', and isn't a failure", async () => {
  const s = setup({ fail: (tree, v) => (tree === "base" && v === "New ticket dialog" ? "no such page" : undefined) });
  s.approve(config());
  await s.afterBuild();
  const m = s.items().at(-1)!.meta as unknown as VisualMeta;
  const fresh = m.shots.filter((x) => x.view === "New ticket dialog");
  assert.deepEqual(fresh.map((x) => [x.status, !!x.before, !!x.after]), [["new", false, true], ["new", false, true]]);
  assert.deepEqual(m.notes, [], "a new view has no failure note");
  assert.ok(m.shots.filter((x) => x.view === "Inbox").every((x) => x.status === "ok"));
});

test("a view that is gone from the branch is 'removed' with its before image", async () => {
  const s = setup({ fail: (tree, v) => (tree === "head" && v === "Inbox" ? "no such page" : undefined) });
  s.approve(config());
  await s.afterBuild();
  const m = s.items().at(-1)!.meta as unknown as VisualMeta;
  const gone = m.shots.filter((x) => x.view === "Inbox");
  assert.deepEqual(gone.map((x) => [x.status, !!x.before, !!x.after]), [["removed", true, false], ["removed", true, false]]);
  assert.match(m.notes.join("\n"), /Inbox/);
});

test("AC17: an app that won't start is a note with the end of its output, and the ticket goes on", async () => {
  const s = setup({ outcome: () => ({ shots: [], error: "The app exited with code 1", log: "Error: port in use\nat listen" }) });
  s.approve(config());
  await s.afterBuild();
  const item = s.items().at(-1)!;
  const m = item.meta as unknown as VisualMeta;
  assert.ok(m.shots.every((x) => x.status === "failed"));
  assert.match(item.text, /Could not capture web view "Inbox"/);
  assert.match(item.text, /The app exited with code 1/);
  assert.match(item.text, /Error: port in use/);
  assert.equal(s.status(), "done", "the review goes on");
});

test("AC23: the route serves the latest images as data URLs", async () => {
  const s = setup();
  s.approve(config());
  await s.afterBuild();
  const route = s.lab.routes().find((r) => r.path instanceof RegExp && r.path.test("/api/tickets/t-1/visual"))!;
  const body = (await route.handle({ params: ["t-1"] } as never)) as { shots: { view: string; before: string; after: string }[] };
  assert.equal(body.shots.length, 4);
  assert.match(body.shots[0].before, /^data:image\/png;base64,/);
  assert.equal(Buffer.from(body.shots[0].after.split(",")[1], "base64").toString(), "head:Inbox:light");
  assert.equal(Buffer.from(body.shots[0].before.split(",")[1], "base64").toString(), "base:Inbox:light");
});

test("AC25: on Windows the visual check is skipped with a note, and the ticket goes on", async () => {
  const s = setup({ platform: "win32" });
  s.approve(config());
  await s.afterBuild();
  assert.equal(s.calls.length, 0);
  const item = s.items().at(-1)!;
  assert.match(item.text, /isn't supported on Windows/);
  assert.equal(s.status(), "done", "the ticket goes on");
});

test("the reviewer is told which views were captured, and how to look at them", async () => {
  const s = setup();
  s.approve(config());
  assert.equal(s.lab.feature<{ forReview: (id: string) => string }>("visual")!.forReview("t-1"), "", "nothing captured yet");
  await s.afterBuild();
  const text = s.lab.feature<{ forReview: (id: string) => string }>("visual")!.forReview("t-1");
  assert.match(text, /web · Inbox · light: before and after/);
  assert.match(text, /mcp__visual__screenshots/);
});

test("a round where every surface was skipped shows its notes in the PR section, not older images", async () => {
  let skip = false;
  const s = setup({ git: true, outcome: () => (skip ? { skipped: "Android SDK not found. Install it and set ANDROID_HOME.", shots: [] } : undefined) });
  s.approve(config());
  await s.afterBuild();
  assert.ok((s.items().at(-1)!.meta as unknown as VisualMeta).shots.some((x) => x.after), "the first round has images");
  skip = true;
  await s.afterBuild();
  const section = await s.lab.feature<{ publish: (t: Ticket) => Promise<string> }>("visual")!.publish(s.store.getTicket("t-1") as Ticket);
  assert.match(section, /## Screenshots/);
  assert.match(section, /Android SDK not found/);
  assert.doesNotMatch(section, /Inbox-light\.png|raw\.githubusercontent|!\[/, "no image from the earlier round");
});
