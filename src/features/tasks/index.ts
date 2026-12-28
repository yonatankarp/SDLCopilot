import type { FeatureFactory } from "../../core/feature.ts";
import { PRODUCT_SLUG } from "../../core/product.ts";
import type { Ticket } from "../../core/store.ts";
import { commitItem, MIN_ITEMS, noteOf, renderProgress, type Row } from "./tasks.ts";

/**
 * Item-by-item build: a plan with three or more task-list items is built one item per fresh session. After each
 * item its own check runs (checks), then the server commits it and records progress (tasks.md). After the last
 * item the full check and the review run on the whole change. A stopped ticket resumes at the item it stopped on.
 */
export const tasks = (): FeatureFactory => (core) => {
  const { store, enqueue, addItem, setStatus, milestone } = core;
  const gates = () => core.feature("gates")!; // requires: gates
  // From the end of the work on (workDone), the card no longer shows item progress; where it stops, it waits for you (stopped).
  const workDone = (status: string) => !!core.statuses[status]?.workDone;
  const stopped = (status: string) => !!core.statuses[status]?.stopped;
  const handoff = (id: string) => gates().handoff(id);
  const limitHit = new Map<string, boolean>();

  const rows = (id: string): (Row & { sha: string | null })[] =>
    (store.db.prepare("SELECT * FROM ticket_tasks WHERE ticket_id = ? ORDER BY n").all(id) as Record<string, any>[]).map((r) => ({
      n: r.n, title: r.title, state: r.state, commit: r.commit_sha, sha: r.commit_sha, check: r.check_result, note: r.note, continued: !!r.continued,
    }));
  const COLUMNS: Record<string, string> = { state: "state", commit: "commit_sha", check: "check_result", note: "note", continued: "continued" };
  function update(id: string, n: number, patch: Partial<Pick<Row, "state" | "commit" | "check" | "note" | "continued">>): void {
    for (const [k, v] of Object.entries(patch)) {
      store.db.prepare(`UPDATE ticket_tasks SET ${COLUMNS[k]} = ? WHERE ticket_id = ? AND n = ?`).run(typeof v === "boolean" ? Number(v) : v, id, n);
    }
  }
  const current = (id: string) => rows(id).find((r) => r.state !== "done");
  const itemMode = (id: string) => rows(id).length > 0;
  const testsOf = (id: string) => (n: number) => core.feature("testsfirst")?.itemRecord(store.listItems(id), n) ?? null;
  const progress = (id: string) => renderProgress(store.getTicket(id)!, rows(id), rows(id).length, testsOf(id)) ?? "";

  /** The last check run of this item (or of the full check): passed, failed, or none when it had no check. */
  function checkOf(id: string, scope: string): Row["check"] {
    const last = store.listItems(id).findLast((i) => i.kind === "check" && i.meta.scope === scope);
    return last ? (last.meta.passed ? "passed" : "failed") : "none";
  }

  function startItem(id: string, n: number, opts: { continuing: boolean; note: string; byYou?: boolean }): void {
    const total = rows(id).length;
    update(id, n, { state: "in_progress" });
    // The previous item's session isn't this item's: until this item's run starts a session of its own, a message
    // (after a restart lost this queued run) must not resume the old one (see on.runStart).
    store.updateTicket(id, { sessionId: null });
    // tasks.md is updated at each item's start too: the audit commit lands before the run begins.
    if (!opts.continuing) milestone(id, n === 1 ? "tasks planned" : `item ${n} of ${total} started`);
    // A new item's tests are written first; a retry or continuation never writes them again (they are committed already).
    if (!opts.continuing && core.feature("testsfirst")?.startItem(id, n, opts.note, !!opts.byYou)) return;
    buildItem(id, n, opts);
  }

  /** Queues the item's build run (after its test step, or right away). */
  function buildItem(id: string, n: number, opts: { continuing: boolean; note: string; byYou?: boolean }): void {
    const total = rows(id).length;
    store.updateTicket(id, { sessionId: null }); // the test step's session isn't the build's
    const label = `item ${n} of ${total}${opts.continuing ? ", continued" : ""}`;
    enqueue(id, gates().itemPrompt(id, n, progress(id), { continuing: opts.continuing, note: opts.note }), { label, ...(opts.byYou && { byYou: true }) }); // no resume: a fresh session
  }

  return {
    name: "tasks",
    requires: ["gates"], // its items and their prompts come from the approved plan
    migrations: [
      "CREATE TABLE ticket_tasks (ticket_id TEXT NOT NULL, n INTEGER NOT NULL, title TEXT NOT NULL, state TEXT NOT NULL, commit_sha TEXT, check_result TEXT, note TEXT NOT NULL DEFAULT '', continued INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ticket_id, n))",
    ],
    api: {
      /** Starts the item-by-item build. False: the list is too short, and gates builds in one run as before. */
      start(ticketId: string, note: string, byYou = false): boolean {
        const list = handoff(ticketId).tasks;
        if (list.length < MIN_ITEMS) return false;
        store.db.prepare("DELETE FROM ticket_tasks WHERE ticket_id = ?").run(ticketId);
        for (const t of list) store.db.prepare("INSERT INTO ticket_tasks (ticket_id, n, title, state) VALUES (?, ?, ?, 'pending')").run(ticketId, t.n, t.title);
        startItem(ticketId, 1, { continuing: false, note, byYou });
        return true;
      },
      /** True when the approved plan is built item by item (enough task-list items). */
      itemByItem: (ticketId: string): boolean => handoff(ticketId).tasks.length >= MIN_ITEMS,
      /** What checks runs now: the current item's command, or the full command once every item is done. */
      buildItem: (ticketId: string, n: number, note: string, byYou: boolean): void => buildItem(ticketId, n, { continuing: false, note, byYou }),
      checkFor(ticket: Ticket): { command: string; label: string; n?: number } | null {
        if (!itemMode(ticket.id)) return null;
        const cur = current(ticket.id);
        if (cur) return { command: handoff(ticket.id).tasks.find((t) => t.n === cur.n)?.checkCommand ?? "", label: `item ${cur.n}`, n: cur.n };
        const full = core.view(ticket).checkCommand;
        return { command: typeof full === "string" ? full : "", label: "full check" };
      },
    } satisfies TasksApi,
    // After the checks passed (or there were none), before the review.
    async afterBuild({ ticket, job, signal, next }) {
      const cur = current(ticket.id);
      if (!cur) return next();
      const id = ticket.id;
      const total = rows(id).length;
      const check = checkOf(id, `item ${cur.n}`);
      // The audit commits run async: one in flight would take the item's commit's index (and its staged trail) with it.
      const recorded = () => core.feature("artifacts")?.idle(id);
      await recorded();
      let sha: string | null;
      try {
        sha = commitItem(ticket.worktree, `${PRODUCT_SLUG}: ${id} item ${cur.n}/${total}: ${cur.title}`);
      } catch (err) {
        addItem(id, { kind: "error", text: `Could not commit item ${cur.n}: ${err instanceof Error ? err.message : err}`, meta: {} });
        update(id, cur.n, { state: "failed", check });
        return void setStatus(id, "failed");
      }
      update(id, cur.n, { state: "done", commit: sha, check });
      milestone(id, `item ${cur.n} of ${total} done`);
      await recorded(); // the item's audit commit lands before the next item or the full check
      const after = current(id);
      if (after) return startItem(id, after.n, { continuing: false, note: "" });
      await core.continueAt("checks", { ticket: store.getTicket(id)!, job: { ...job, counters: core.withCounters(job, {}) }, signal }); // the full check starts its rounds over
    },
    on: {
      // A message that runs while the current item has no session of its own (its queued run was lost in a restart)
      // starts the item in a fresh session, with your message as the note, instead of resuming the last item's.
      runStart(run) {
        const id = run.ticket.id;
        if (run.phase.name !== "build" || run.job.fix || !run.job.resume || !run.fresh || !itemMode(id)) return;
        const cur = current(id);
        if (!cur) return;
        run.job.prompt = gates().itemPrompt(id, cur.n, progress(id), { continuing: false, note: run.job.prompt });
      },
      event(run, ev) {
        const id = run.ticket.id;
        if (run.phase.name !== "build" || run.job.fix || run.phase.ownSession || ev.type !== "result" || !itemMode(id)) return;
        const cur = current(id);
        if (!cur) return;
        if (ev.stop === "finished") update(id, cur.n, { note: noteOf(ev.text) });
        else if (ev.stop === "turns" || ev.stop === "budget") limitHit.set(id, true);
      },
      settled(id, status) {
        const hit = limitHit.delete(id);
        const cur = current(id);
        if (!cur) return;
        const total = rows(id).length;
        if (hit && status === "failed" && !cur.continued) {
          update(id, cur.n, { continued: true });
          return startItem(id, cur.n, { continuing: true, note: "" });
        }
        if (!stopped(status)) return;
        update(id, cur.n, { state: "failed", check: checkOf(id, `item ${cur.n}`) === "none" ? cur.check : checkOf(id, `item ${cur.n}`) });
        milestone(id, `stopped at item ${cur.n} of ${total}`);
      },
      // Your message or a retry runs the item again, in its session: it is in progress, with a fresh chance to continue.
      status(ticket, status) {
        if (status !== "running") return;
        const cur = current(ticket.id);
        if (cur?.state === "failed") update(ticket.id, cur.n, { state: "in_progress", continued: false });
      },
    },
    fields: (t: Ticket) => {
      const all = rows(t.id);
      if (!all.length || workDone(t.status)) return { taskProgress: null };
      const cur = all.find((r) => r.state !== "done");
      return { taskProgress: { n: cur ? cur.n : all.length, total: all.length, title: cur ? cur.title : "full check and review", stopped: stopped(t.status) } };
    },
    artifacts: (t: Ticket) => ({ "tasks.md": renderProgress(t, rows(t.id), rows(t.id).length, testsOf(t.id)) }),
  };
};

export interface TasksApi {
  start: (ticketId: string, note: string, byYou?: boolean) => boolean;
  itemByItem: (ticketId: string) => boolean;
  /** Queues item n's build run, after its test step. */
  buildItem: (ticketId: string, n: number, note: string, byYou: boolean) => void;
  checkFor: (ticket: Ticket) => { command: string; label: string; n?: number } | null;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { tasks: TasksApi }
}
