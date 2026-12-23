import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { applyPlan, claudeSessions, repoOf, type Task } from "../../../src/features/sessions/index.ts";

const plan = (id: string, input: object) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id, name: "mcp__ccd_turn__update_plan", input }] } }) + "\n";
const items = (...s: [string, string][]) => ({ items: s.map(([content, status]) => ({ content, status })) });

function config() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cc-sessions-"));
  fs.mkdirSync(path.join(dir, "sessions"));
  fs.mkdirSync(path.join(dir, "projects", "-repo"), { recursive: true });
  const session = (file: string, s: unknown) => fs.writeFileSync(path.join(dir, "sessions", file), JSON.stringify(s));
  const transcript = (id: string) => path.join(dir, "projects", "-repo", `${id}.jsonl`);
  return { dir, session, transcript };
}

test("a task list is the last whole list with every later change applied", () => {
  let t: Task[] = applyPlan([], items(["A", "in_progress"], ["B", "pending"], ["C", "pending"]));
  t = applyPlan(t, { advance: true });
  assert.deepEqual(t, [["A", "completed"], ["B", "in_progress"], ["C", "pending"]]);
  t = applyPlan(t, { done: [2], start: 3 });
  assert.deepEqual(t, [["A", "completed"], ["B", "completed"], ["C", "in_progress"]]);
  // start moves the current step: the one it leaves goes back to pending.
  assert.deepEqual(applyPlan(t, { start: 1 }), [["A", "in_progress"], ["B", "completed"], ["C", "pending"]]);
  // advance on the last step finishes it and starts nothing.
  assert.deepEqual(applyPlan(t, { advance: true }).map(([, s]) => s), ["completed", "completed", "completed"]);
  // Out of range steps change nothing; the CLI's TodoWrite replaces the list.
  assert.deepEqual(applyPlan(t, { done: [9], start: 0 }), t);
  assert.deepEqual(applyPlan(t, { todos: [{ content: "X", status: "pending" }] }), [["X", "pending"]]);
});

test("a worktree counts as its repo", () => {
  assert.equal(repoOf("/u/Projects/re-roll/.claude/worktrees/slm-poc-51ffe6"), "re-roll");
  assert.equal(repoOf("/u/Projects/SDLCopilot"), "SDLCopilot");
});

test("lists live sessions with their task lists; dead and SDK sessions are left out; reads only what a transcript adds", async () => {
  const { dir, session, transcript } = config();
  session("1.json", { pid: process.pid, sessionId: "busy-1", cwd: "/u/Projects/app", name: "Busy one", status: "busy", statusUpdatedAt: 2000, entrypoint: "claude-desktop" });
  session("2.json", { pid: process.pid, sessionId: "idle-1", cwd: "/u/Projects/app/.claude/worktrees/x", name: "Idle one", status: "idle", statusUpdatedAt: 1000, entrypoint: "claude-desktop" });
  session("3.json", { pid: process.pid, sessionId: "sdk-1", cwd: "/data/worktrees/t-1", name: "A ticket", status: "waiting", entrypoint: "sdk-ts" });
  session("4.json", { pid: 2 ** 22 + 12345, sessionId: "gone-1", cwd: "/u", name: "Ended", status: "busy", entrypoint: "cli" });
  session("5.json.tmp", { pid: process.pid, sessionId: "tmp", status: "busy" });
  session("6.json", "not a session");
  fs.writeFileSync(path.join(dir, "sessions", "1.abc.key"), "secret"); // never read: not .json
  // The same call twice (as transcripts hold it), and a line still being written at the end.
  fs.writeFileSync(transcript("busy-1"), plan("a", items(["Read", "in_progress"], ["Build", "pending"])) + plan("a", items(["Read", "in_progress"], ["Build", "pending"])) + '{"type":"user","message":{"content":"hi"}}\n' + plan("b", { advance: true }).slice(0, 30));
  fs.writeFileSync(transcript("idle-1"), plan("c", items(["Only", "in_progress"])));

  const list = claudeSessions(dir);
  const first = await list();
  assert.equal(first.hidden, 1);
  assert.deepEqual(first.sessions.map((s) => [s.name, s.repo, s.status]), [["Busy one", "app", "busy"], ["Idle one", "app", "idle"]]);
  assert.deepEqual(first.sessions[0].tasks, [["Read", "in_progress"], ["Build", "pending"]]);
  // An idle session's current step was checked off when its turn ended.
  assert.deepEqual(first.sessions[1].tasks, [["Only", "completed"]]);

  // The half-written line is finished, then a step change follows: only the new bytes are read.
  fs.appendFileSync(transcript("busy-1"), plan("b", { advance: true }).slice(30));
  assert.deepEqual((await list()).sessions[0].tasks, [["Read", "completed"], ["Build", "in_progress"]]);
  fs.appendFileSync(transcript("busy-1"), plan("d", { done: [2] }));
  assert.deepEqual((await list()).sessions[0].tasks, [["Read", "completed"], ["Build", "completed"]]);
  // A transcript that shrank (rewritten) is read again from the start.
  fs.writeFileSync(transcript("busy-1"), plan("e", items(["New", "pending"])));
  assert.deepEqual((await list()).sessions[0].tasks, [["New", "pending"]]);
});

test("two reads at once see the same transcript lines: neither skips what the other read", async () => {
  const { dir, session, transcript } = config();
  session("1.json", { pid: process.pid, sessionId: "busy-1", cwd: "/u/Projects/app", name: "Busy one", status: "busy", entrypoint: "claude-desktop" });
  fs.writeFileSync(transcript("busy-1"), plan("a", items(["Read", "in_progress"], ["Build", "pending"])));
  const list = claudeSessions(dir);
  await list();
  fs.appendFileSync(transcript("busy-1"), plan("b", { advance: true }));
  const [a, b] = await Promise.all([list(), list()]);
  assert.deepEqual(a.sessions[0].tasks, [["Read", "completed"], ["Build", "in_progress"]]);
  assert.deepEqual(b.sessions[0].tasks, a.sessions[0].tasks);
  fs.appendFileSync(transcript("busy-1"), plan("c-longer-than-the-last-line", { done: [2] }));
  assert.deepEqual((await list()).sessions[0].tasks, [["Read", "completed"], ["Build", "completed"]], "the next read starts where the last ended");
});

test("no config folder, or no transcript: an empty list and an empty task list, not an error", async () => {
  assert.deepEqual(await claudeSessions(path.join(os.tmpdir(), "no-such-claude-dir"))(), { sessions: [], hidden: 0 });
  const { dir, session } = config();
  session("1.json", { pid: process.pid, sessionId: "no-transcript", cwd: "/u/a", status: "waiting" });
  const { sessions } = await claudeSessions(dir)();
  assert.deepEqual(sessions.map((s) => [s.name, s.status, s.tasks]), [["Untitled session", "waiting", []]]);
});
