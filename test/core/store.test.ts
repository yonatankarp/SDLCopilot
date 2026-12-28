import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openStore } from "../../src/core/store.ts";
import { shipping } from "../../src/features/ship/index.ts";
import { makeLab } from "../lab.ts";

test("a step-01 database is migrated in place: old tickets become build phase", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lab-store-")), "lab.db");
  // The schema exactly as step 01 created it, with no user_version.
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE tickets (id TEXT PRIMARY KEY, title TEXT NOT NULL, prompt TEXT NOT NULL, model TEXT NOT NULL,
              status TEXT NOT NULL, branch TEXT NOT NULL, worktree TEXT NOT NULL, session_id TEXT,
              cost_usd REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
            CREATE TABLE items (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, ticket_id TEXT NOT NULL,
              kind TEXT NOT NULL, text TEXT NOT NULL, meta TEXT NOT NULL DEFAULT '{}', ts INTEGER NOT NULL);
            INSERT INTO tickets VALUES ('old', 't', 'p', 'haiku', 'done', 'b', 'w', NULL, 0.5, 0), ('ran', 't', 'p', 'haiku', 'done', 'b', 'w2', 's-1', 0.5, 0);`);
  old.close();

  const store = openStore(file);
  const lab = makeLab({ store, review: { maxRounds: 1, diff: () => "" }, more: [shipping({ gh: async () => "", diff: () => "", pollMin: 0 })] }); // phases and fields
  const view = () => lab.view(store.getTicket("old")!);
  assert.equal(store.getTicket("old")!.phase, "build");
  assert.equal(store.getTicket("ran")!.sessionAgent, "claude", "every session from before other agents is Claude's");
  assert.equal(store.getTicket("old")!.sessionAgent, null, "no session, no owner");
  assert.equal(store.getTicket("old")!.costUsd, 0.5, "existing data is kept");
  assert.equal(view().checkCommand, null, "no checks were ever agreed for it");
  assert.deepEqual(store.getTicket("old")!.models.build, { tier: "fast", effort: "high", model: "haiku" }, "its one model, for every phase");
  assert.equal(store.getTicket("old")!.priorCostUsd, 0);
  assert.equal(store.getTicket("old")!.repo, "", "its repo isn't known until the server fills it in");
  store.fillRepos((worktree) => (worktree === "w" ? "/repos/r" : null));
  assert.equal(store.getTicket("old")!.repo, "/repos/r", "found from its worktree");
  assert.equal(view().baseBranch, null, "unknown: its PR targets GitHub's default branch");
  assert.equal(view().prUrl, null);
  assert.equal(store.getTicket("old")!.autoApprove, false, "older tickets never ran on auto-approve");
  assert.equal(store.getTicket("old")!.plannerAsks, false, "older tickets count as Planner decides on");
  store.updateTicket("old", { status: "running" });
  store.updateTicket("old", { status: "running" }); // no change: not logged twice
  store.markInterrupted(lab.statuses);
  assert.deepEqual(store.listStatusLog("old").map((s) => s.status), ["running", "interrupted"], "logged from step 06 on, restarts included");
  openStore(file); // opening again runs nothing twice
  const v = new DatabaseSync(file).prepare("PRAGMA user_version").get() as { user_version: number };
  assert.equal(v.user_version, 11);
});

test("a feature's own tables: its migrations run once each, in order, tracked per feature", () => {
  const store = openStore(":memory:");
  const steps = ["CREATE TABLE notes (id TEXT)", "ALTER TABLE notes ADD COLUMN text TEXT"];
  store.migrateFeature("notes", steps.slice(0, 1));
  store.migrateFeature("notes", steps); // the second runs; the first doesn't again (it would fail: the table exists)
  store.migrateFeature("notes", steps);
  store.db.prepare("INSERT INTO notes VALUES ('n', 'kept')").run();
  assert.throws(() => store.migrateFeature("broken", ["CREATE TABLE ok (id TEXT)", "NOT SQL"]), /syntax error/);
  assert.ok(store.db.prepare("SELECT name FROM sqlite_master WHERE name = 'ok'").get(), "a step that ran stays");
  assert.deepEqual(store.db.prepare("SELECT feature, version FROM feature_migrations ORDER BY feature").all().map((r) => ({ ...r })), [
    { feature: "broken", version: 1 },
    { feature: "notes", version: 2 },
  ]);
});

const sample = (id: string, createdAt = 0) => ({
  id, repo: "/r", title: "t", prompt: "p", models: {}, status: "queued", phase: "build", branch: "b", worktree: "w", sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt,
});

test("statusSince is when the current status began, and survives reopening the store", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lab-since-")), "lab.db");
  const store = openStore(file);
  store.createTicket(sample("a", 1000));
  assert.equal(store.getTicket("a")!.statusSince, 1000);
  const before = Date.now();
  store.updateTicket("a", { status: "running" });
  const since = store.getTicket("a")!.statusSince;
  assert.ok(since >= before);
  store.updateTicket("a", { costUsd: 1 }); // not a status change
  assert.equal(store.getTicket("a")!.statusSince, since);
  assert.equal(openStore(file).listTickets()[0].statusSince, since);
});

test("statusSince falls back to createdAt when the status log has no rows", () => {
  const store = openStore(":memory:");
  store.createTicket(sample("a", 1234));
  store.db.prepare("DELETE FROM status_log").run();
  assert.equal(store.getTicket("a")!.statusSince, 1234);
  assert.equal(store.listTickets()[0].statusSince, 1234);
});

test("spentSince sums only cost increases at or after ts", () => {
  const store = openStore(":memory:");
  store.createTicket(sample("a"));
  store.updateTicket("a", { costUsd: 0.5 });
  store.updateTicket("a", { costUsd: 0.5 }); // no increase
  store.db.prepare("UPDATE cost_log SET ts = 10").run(); // yesterday's
  store.updateTicket("a", { costUsd: 0.75 });
  store.updateTicket("a", { costUsd: 0.2 }); // a decrease is not spend
  assert.equal(store.spentSince(1000), 0.25);
  assert.equal(store.spentSince(0), 0.75);
});
