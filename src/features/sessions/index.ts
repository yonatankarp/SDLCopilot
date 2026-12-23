import fs from "node:fs";
import path from "node:path";
import type { FeatureFactory } from "../../core/feature.ts";

export type TaskState = "pending" | "in_progress" | "completed";
export type Task = [title: string, state: TaskState];
export interface Session { id: string; name: string; repo: string; status: string; since: number; tasks: Task[] }

/** The plan tools a session's task list comes from: the desktop app's (whole list or a step change) and the CLI's. */
const PLAN_TOOL = /update_plan"|"TodoWrite"/;

/**
 * One update of a session's task list, onto the list so far. The desktop app sends the whole list (`items`) or a
 * change to it: `advance` (current step done, next pending one starts), `done` and `start` (1-based). The CLI's
 * TodoWrite always sends the whole list.
 */
export function applyPlan(tasks: Task[], input: any): Task[] {
  if (Array.isArray(input?.items)) return input.items.map((i: any) => [String(i.content), i.status]);
  if (Array.isArray(input?.todos)) return input.todos.map((i: any) => [String(i.content), i.status]);
  const next = tasks.map(([t, s]) => [t, s] as Task);
  if (input?.advance) {
    const cur = next.findIndex(([, s]) => s === "in_progress");
    if (cur >= 0) {
      next[cur][1] = "completed";
      const p = next.findIndex(([, s]) => s === "pending");
      if (p >= 0) next[p][1] = "in_progress";
    }
  }
  for (const n of input?.done ?? []) if (next[n - 1]) next[n - 1][1] = "completed";
  if (next[input?.start - 1]) {
    for (const t of next) if (t[1] === "in_progress") t[1] = "pending";
    next[input.start - 1][1] = "in_progress";
  }
  return next;
}

/** The repo a session works in: a Claude Code worktree counts as the repo it was cut from. */
// Either separator: on Windows a session's cwd can come with / or \.
export const repoOf = (cwd: string) => path.basename(cwd.split(/[\\/]\.claude[\\/]worktrees[\\/]/)[0]);

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

/**
 * The Claude Code sessions running on this machine, read-only: each writes `sessions/<pid>.json` (name, folder,
 * busy/idle/waiting) in its config folder, and its task list lives in its transcript, `projects/<folder>/<id>.jsonl`.
 * Neither format is documented, so anything unexpected is skipped, never thrown. Sessions started through the Agent
 * SDK (this lab's own agents, which are tickets already, and background helpers) are counted as hidden.
 */
export function claudeSessions(dir: string) {
  // A transcript is read once, then only what was added since: they run to tens of megabytes.
  const reads = new Map<string, { offset: number; tasks: Task[]; seen: Set<string> }>();
  const transcripts = new Map<string, string>();

  function transcriptOf(id: string): string | undefined {
    const known = transcripts.get(id);
    if (known && fs.existsSync(known)) return known;
    let projects: string[] = [];
    try { projects = fs.readdirSync(path.join(dir, "projects")); } catch { return undefined; }
    for (const p of projects) {
      const f = path.join(dir, "projects", p, `${id}.jsonl`);
      if (fs.existsSync(f)) return transcripts.set(id, f), f;
    }
    return undefined;
  }

  async function tasksOf(id: string): Promise<Task[]> {
    const file = transcriptOf(id);
    if (!file) return [];
    const r = reads.get(file) ?? { offset: 0, tasks: [], seen: new Set<string>() };
    const size = (await fs.promises.stat(file)).size;
    if (size < r.offset) Object.assign(r, { offset: 0, tasks: [], seen: new Set() }); // rewritten: start over
    if (size > r.offset) {
      const fh = await fs.promises.open(file, "r");
      try {
        const buf = Buffer.alloc(size - r.offset);
        await fh.read(buf, 0, buf.length, r.offset);
        const end = buf.lastIndexOf(10); // a line still being written waits for the next read
        if (end >= 0) {
          for (const line of buf.subarray(0, end).toString("utf8").split("\n")) {
            if (!PLAN_TOOL.test(line)) continue;
            let m: any;
            try { m = JSON.parse(line); } catch { continue; }
            for (const c of Array.isArray(m?.message?.content) ? m.message.content : []) {
              if (c?.type !== "tool_use" || !/update_plan$|^TodoWrite$/.test(c.name ?? "") || r.seen.has(c.id)) continue;
              r.seen.add(c.id); // the transcript can hold the same call twice
              r.tasks = applyPlan(r.tasks, c.input);
            }
          }
          r.offset += end + 1;
        }
      } finally {
        await fh.close();
      }
    }
    reads.set(file, r);
    return r.tasks;
  }

  // One read at a time: two at once would both add what they read to a transcript's offset and skip lines after it.
  let inFlight: Promise<{ sessions: Session[]; hidden: number }> | undefined;
  return (): Promise<{ sessions: Session[]; hidden: number }> => (inFlight ??= read().finally(() => (inFlight = undefined)));

  async function read(): Promise<{ sessions: Session[]; hidden: number }> {
    let files: string[] = [];
    try { files = fs.readdirSync(path.join(dir, "sessions")).filter((f) => f.endsWith(".json")); } catch { return { sessions: [], hidden: 0 }; }
    const sessions: Session[] = [];
    let hidden = 0;
    for (const f of files) {
      let s: any;
      try { s = JSON.parse(fs.readFileSync(path.join(dir, "sessions", f), "utf8")); } catch { continue; }
      // shortcut: a reused pid passes as alive until the stale file is replaced; compare procStart if that shows up.
      if (typeof s?.pid !== "number" || typeof s.sessionId !== "string" || !alive(s.pid)) continue;
      if (String(s.entrypoint ?? "").startsWith("sdk-")) { hidden++; continue; }
      let tasks: Task[] = [];
      try { tasks = await tasksOf(s.sessionId); } catch { /* no task list then */ }
      // The app checks off the current step when a turn ends: an idle session's current step is done.
      if (s.status === "idle") tasks = tasks.map(([t, st]) => [t, st === "in_progress" ? "completed" : st]);
      sessions.push({ id: s.sessionId, name: String(s.name ?? "Untitled session"), repo: repoOf(String(s.cwd ?? "")), status: String(s.status ?? "idle"), since: Number(s.statusUpdatedAt ?? s.updatedAt ?? s.startedAt ?? 0), tasks });
    }
    sessions.sort((a, b) => b.since - a.since);
    return { sessions, hidden };
  }
}

/** GET /api/claude-code: the Claude Code sessions running here, for the board's Claude Code section. */
export const claudeCode = ({ dir }: { dir: string }): FeatureFactory => () => {
  const list = claudeSessions(dir);
  return { name: "claude-code", routes: [{ method: "GET", path: "/api/claude-code", handle: () => list() }] };
};
