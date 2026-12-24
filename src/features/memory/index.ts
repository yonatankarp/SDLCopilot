import type { FeatureFactory } from "../../core/feature.ts";
import type { Settings } from "../../core/settings.ts";
import type { Ticket } from "../../core/store.ts";
import { keywords, normPath, pathsIn, rank, renderMemory, type Stored } from "./match.ts";
import { memoriesOf } from "./record.ts";

export const MEMORY_SETTINGS: Settings = {
  MEMORY: {
    meaning: "on or off: remember findings and friction of merged tickets and show matching ones to later spec, plan and build sessions in the same repo (default on)",
    default: "on",
    check: (v) => { if (v !== "on" && v !== "off") throw new Error("MEMORY must be on or off"); },
  },
};

export interface MemorySettings {
  /** MEMORY=off turns recording and recall off (read at each use). */
  enabled: boolean;
  /** The files the ticket's branch changed so far. */
  changedFiles: (t: Ticket) => Promise<string[]>;
}

export const MEMORY_PHASES = ["spec", "plan", "build"];

const migrations = [
  `CREATE TABLE memory_item (id INTEGER PRIMARY KEY AUTOINCREMENT, repo TEXT NOT NULL, ticket_id TEXT NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, text TEXT NOT NULL, key TEXT NOT NULL, file TEXT, files TEXT NOT NULL, merged_at INTEGER NOT NULL, UNIQUE (ticket_id, key))`,
  `CREATE INDEX memory_item_repo ON memory_item (repo)`,
  `CREATE TABLE memory_files (ticket_id TEXT PRIMARY KEY, files TEXT NOT NULL)`,
  `CREATE TABLE memory_recorded (ticket_id TEXT PRIMARY KEY)`,
];

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Repo memory: what merged tickets learned, shown to later spec, plan and build sessions that touch the same files. */
export const memory = (s: MemorySettings): FeatureFactory => (core) => {
  const { store } = core;
  const { db } = store;

  // The worktree is gone when a ticket is merged: its changed files are noted each time a run settles.
  async function snapshot(ticketId: string): Promise<void> {
    try {
      const t = store.getTicket(ticketId);
      if (!t?.worktree) return;
      const files = (await s.changedFiles(t)).map((f) => normPath(f, t.worktree));
      db.prepare("INSERT INTO memory_files (ticket_id, files) VALUES (?, ?) ON CONFLICT(ticket_id) DO UPDATE SET files = excluded.files").run(ticketId, JSON.stringify(files));
    } catch (e) {
      console.error("Memory: could not note the changed files:", e);
    }
  }

  function record(t: Ticket, st: string): void {
    if (!s.enabled) return;
    if (core.statuses[st]?.step !== "finished" || core.statuses[st]?.workDone !== true) return;
    if (core.view(t).retroSource) return;
    try {
      db.exec("BEGIN");
      const first = db.prepare("INSERT OR IGNORE INTO memory_recorded (ticket_id) VALUES (?)").run(t.id);
      if (Number(first.changes) === 0) {
        db.exec("COMMIT");
        return;
      }
      const row = db.prepare("SELECT files FROM memory_files WHERE ticket_id = ?").get(t.id) as { files: string } | undefined;
      const files = row ? (JSON.parse(row.files) as string[]) : [];
      const insert = db.prepare("INSERT OR IGNORE INTO memory_item (repo, ticket_id, title, kind, ref, text, key, file, files, merged_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      for (const m of memoriesOf(store.listItems(t.id), t.worktree)) insert.run(t.repo, t.id, t.title, m.kind, m.ref, m.text, m.key, m.file, JSON.stringify(files), Date.now());
      db.exec("COMMIT");
    } catch (e) {
      try { if (db.isTransaction) db.exec("ROLLBACK"); } catch { /* nothing to undo */ }
      core.addItem(t.id, { kind: "error", text: `The repo memory could not record this ticket: ${messageOf(e)}`, meta: { memory: true } });
    }
  }

  return {
    name: "memory",
    migrations,
    on: {
      settled: (ticketId) => snapshot(ticketId) as unknown as void,
      status: (t, st) => record(store.getTicket(t.id) ?? t, st),
    },
    async session(run) {
      if (!s.enabled || !MEMORY_PHASES.includes(run.phase.name)) return undefined;
      try {
        const t = run.ticket;
        const rows = (db.prepare("SELECT * FROM memory_item WHERE repo = ? AND ticket_id != ?").all(t.repo, t.id) as Record<string, unknown>[]).map((r): Stored => ({
          id: Number(r.id), repo: String(r.repo), ticketId: String(r.ticket_id), title: String(r.title), kind: String(r.kind), ref: String(r.ref), text: String(r.text), key: String(r.key),
          file: (r.file as string | null) ?? null, files: JSON.parse(String(r.files)) as string[], mergedAt: Number(r.merged_at),
        }));
        if (!rows.length) return undefined;
        const latest = (kind: string) => store.listItems(t.id).filter((i) => i.kind === kind).at(-1)?.text ?? "";
        const named = [t.title, t.prompt, latest("spec"), latest("plan")].flatMap(pathsIn);
        const changed = await s.changedFiles(t).catch(() => [] as string[]);
        const files = new Set([...changed, ...named].map((f) => normPath(f, t.worktree)));
        const picked = rank(rows, files, keywords(`${t.title}\n${t.prompt}`));
        return picked.length ? { instructions: renderMemory(picked) } : undefined;
      } catch (e) {
        console.error("Memory: recall failed:", e);
        return undefined;
      }
    },
  };
};
