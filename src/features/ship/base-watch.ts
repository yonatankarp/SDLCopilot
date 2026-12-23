import type { Item, Store } from "../../core/store.ts";
import { type Gh, githubOrigin } from "../../core/git.ts";
import { baseFailurePrompt, baseFailureTitle, beforeOf, checksOf, commitChecks, message, onlyStopped, type Check } from "./watch.ts";
import type { ShipDeps, ShipTicket } from "./ship.ts";

/**
 * The post-merge watch of the base branch's CI (its own table, ship_base_watch, and states watching, passed, failed,
 * cancelled, gave_up): a lab merge whose CI fails on the base branch opens a ticket and pauses the lab's merges there
 * until the branch is green again or that ticket is closed (R1–R13). The shipper records merges, asks pausedBy before
 * it merges, and polls.
 */
export interface BaseWatchDeps {
  store: Store;
  gh: Gh;
  open: ShipDeps["open"];
  /** The clock (ms). */
  clock: () => number;
  /** Minutes to watch a merge commit's CI before giving up. */
  limitMin: () => number;
  ticket: (id: string) => ShipTicket | undefined;
  /** The shipper's own trail on the ticket (ship items with meta.watch). */
  note: (t: ShipTicket, text: string, watch?: Record<string, unknown>) => void;
  watched: (t: ShipTicket) => Item[];
  rerunJobs: (gh: (args: string[]) => Promise<string>, checks: Check[]) => Promise<boolean>;
  failedLogs: (gh: (args: string[]) => Promise<string>, ref: { owner: string; name: string } | null, failed: Check[]) => Promise<{ name: string; url?: string; log: string }[]>;
}

export interface BaseWatch {
  /** The lab just merged the PR: remember the merge commit, so its CI on the base branch is watched (R1). */
  recordMerge(t: ShipTicket, base: string, gh: (args: string[]) => Promise<string>): Promise<void>;
  /** The failure ticket holding merges into this ticket's repo and base branch, if any (not the ticket itself: its fix must land). */
  pausedBy(t: ShipTicket, base: string): string | undefined;
  /** Every watched merge commit, then (when something is paused) each paused branch's head. Undefined: nothing to watch. */
  poll(): Promise<void> | undefined;
}

export function createBaseWatch(d: BaseWatchDeps): BaseWatch {
  const { store, clock, limitMin, ticket, note, watched, rerunJobs, failedLogs } = d;
  const PENDING_CAP_MIN = 24 * 60;
  type BaseRow = { ticket_id: string; repo: string; base: string; pr_url: string; merged_at: number; merge_sha: string | null; last_error: string | null };

  /** The lab just merged the PR: remember the merge commit, so its CI on the base branch is watched (R1). */
  async function recordMerge(t: ShipTicket, base: string, gh: (args: string[]) => Promise<string>): Promise<void> {
    let sha: string | null = null;
    let error: string | null = null;
    try {
      sha = (JSON.parse(await gh(["pr", "view", t.prUrl!, "--json", "mergeCommit"])) as { mergeCommit?: { oid?: string } | null }).mergeCommit?.oid ?? null;
      if (!sha) error = "GitHub did not give the merge commit yet";
    } catch (e) {
      error = message(e);
    }
    store.db.prepare("INSERT OR IGNORE INTO ship_base_watch (ticket_id, repo, base, pr_url, merged_at, merge_sha, state, last_error) VALUES (?, ?, ?, ?, ?, ?, 'watching', ?)")
      .run(t.id, t.repo, base, t.prUrl, clock(), sha, error);
  }

  /** One merge commit being watched: decide once every check has finished, or give up at the limit. */
  async function watchBase(row: BaseRow): Promise<void> {
    const t = ticket(row.ticket_id);
    if (!t) return;
    const gh = (args: string[]) => d.gh(args, row.repo);
    const set = (sql: string, ...args: (string | number | null)[]) => store.db.prepare(`UPDATE ship_base_watch SET ${sql} WHERE ticket_id = ? AND state = 'watching'`).run(...args, row.ticket_id);
    let lastError = row.last_error;
    let seen: "pending" | "none" = "none";
    try {
      const o = githubOrigin(row.repo);
      if (!o) throw new Error(`${row.repo} has no GitHub origin`);
      const repoPath = `repos/${o.owner}/${o.name}`;
      let sha = row.merge_sha;
      if (!sha) {
        sha = (JSON.parse(await gh(["pr", "view", row.pr_url, "--json", "mergeCommit"])) as { mergeCommit?: { oid?: string } | null }).mergeCommit?.oid ?? null;
        if (!sha) throw new Error("GitHub did not give the merge commit yet");
        set("merge_sha = ?", sha);
      }
      const checksAt = async (ref: string) => commitChecks(JSON.parse(await gh(["api", `${repoPath}/commits/${ref}/check-runs?per_page=100`])), JSON.parse(await gh(["api", `${repoPath}/commits/${ref}/status?per_page=100`])));
      const rollup = await checksAt(sha);
      const checks = checksOf(rollup);
      const short = sha.slice(0, 7);
      if (checks.state === "passed") {
        set("state = 'passed', last_error = NULL");
        note(t, `CI passed on ${row.base} after the merge (${short}).`, { watch: "base-ci", sha, outcome: "passed" });
        return; // an older merge passing never ends a pause: checkHeads sees the branch head (R13a)
      }
      if (checks.state === "failed") {
        // Cancelled or timed out (a slow runner, a job's time limit) says nothing about the change: rerun once first.
        if (onlyStopped(checks.failed)) {
          const names = checks.failed.map((c) => c.name ?? "check").join(", ");
          const rerun = watched(t).some((i) => i.meta.outcome === "rerun" && i.meta.sha === sha);
          if (!rerun && (await rerunJobs(gh, checks.failed))) {
            set("merged_at = ?", clock()); // the watch's time limit starts over for the rerun
            note(t, `CI on ${row.base} was cancelled after the merge (${names}), most likely a time limit: the lab reran it once.`, { watch: "base-ci", sha, outcome: "rerun" });
            return;
          }
          set("state = 'cancelled'");
          note(t, `CI on ${row.base} was cancelled ${rerun ? "again " : ""}after the merge (${names}). A cancelled job isn't a failure of this change, so the lab opened no ticket and stopped watching.`, { watch: "base-ci", sha, outcome: "cancelled" });
          return;
        }
        if (!d.open) throw new Error("The lab cannot open tickets here");
        const failed = await failedLogs(gh, { owner: o.owner, name: o.name }, checks.failed);
        let parent: Check[] | null = null;
        try {
          const commit = JSON.parse(await gh(["api", `${repoPath}/commits/${sha}`])) as { parents?: { sha: string }[] };
          const p = commit.parents?.[0]?.sha;
          if (p) parent = await checksAt(p);
        } catch {} // unknown
        const opened = await d.open({
          repo: row.repo,
          title: baseFailureTitle(row.base, t.title),
          prompt: baseFailurePrompt({
            base: row.base, merged: { id: t.id, title: t.title }, prUrl: row.pr_url, sha, commitUrl: `https://github.com/${o.owner}/${o.name}/commit/${sha}`,
            failed: failed.map((f) => ({ ...f, before: beforeOf(f.name, parent) })),
          }),
          body: {}, status: "base_red", phase: "build",
        });
        set("state = 'failed', failure_ticket = ?, last_error = NULL", opened.id);
        note(t, `CI failed on ${row.base} after the merge (${failed.map((f) => f.name).join(", ")}): opened ticket ${opened.id}.`, { watch: "base-ci", sha, outcome: "failed", failure: opened.id });
        return;
      }
      seen = checks.state;
    } catch (e) {
      lastError = message(e);
      set("last_error = ?", lastError);
    }
    // Checks still queued or running are alive: GitHub ends them itself (a job's time limit, 24 hours in the queue), so the limit
    // only stops a watch with no CI or no answer from GitHub. The 24-hour cap catches a check that never reports.
    const minutes = seen === "pending" && !lastError ? Math.max(limitMin(), PENDING_CAP_MIN) : limitMin();
    if (clock() - row.merged_at < minutes * 60_000) return;
    set("state = 'gave_up'");
    const text = !lastError && seen === "pending" ? `CI on ${row.base} didn't finish within ${minutes} minutes: the lab stopped watching.`
      : seen === "none" && !lastError ? `No CI ran on ${row.base} for the merge commit within ${minutes} minutes: the lab stopped watching.`
      : `CI on ${row.base} didn't finish within ${minutes} minutes: the lab stopped watching.`;
    note(t, lastError ? `${text} The last error reading GitHub: ${lastError}` : text, { watch: "base-ci", outcome: "gave_up" });
  }

  const CLOSED = new Set(["cancelled", "merged", "pr_closed"]);
  type FailedRow = { ticket_id: string; repo: string; base: string; merge_sha: string | null; failure_ticket: string };

  /** Failed, uncleared watch rows whose failure ticket is still open (R11, R13b). */
  function openFailures(repo?: string, base?: string): FailedRow[] {
    const rows = store.db.prepare("SELECT ticket_id, repo, base, merge_sha, failure_ticket FROM ship_base_watch WHERE state = 'failed' AND cleared_at IS NULL AND failure_ticket IS NOT NULL").all() as FailedRow[];
    return rows.filter((r) => (repo === undefined || r.repo === repo) && (base === undefined || r.base === base)
      && !CLOSED.has(store.getTicket(r.failure_ticket)?.status ?? "cancelled"));
  }

  /** The failure ticket holding merges into this ticket's repo and base branch, if any (not the ticket itself: its fix must land). */
  function pausedBy(t: ShipTicket, base: string): string | undefined {
    return openFailures(t.repo, base).find((r) => r.failure_ticket !== t.id)?.failure_ticket;
  }

  /** The base branch is green again: the pause ends (R13a). */
  function clearPause(repo: string, base: string): void {
    store.db.prepare("UPDATE ship_base_watch SET cleared_at = ? WHERE repo = ? AND base = ? AND state = 'failed' AND cleared_at IS NULL").run(clock(), repo, base);
  }

  /** For each paused branch: a newer head commit whose checks all passed ends the pause (R13a). */
  async function checkHeads(): Promise<void> {
    const seen = new Set<string>();
    for (const r of openFailures()) {
      const key = `${r.repo}\n${r.base}`;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        const o = githubOrigin(r.repo);
        if (!o) continue;
        const repoPath = `repos/${o.owner}/${o.name}`;
        const gh = (args: string[]) => d.gh(args, r.repo);
        const head = (JSON.parse(await gh(["api", `${repoPath}/commits/${r.base}`])) as { sha: string }).sha;
        const merges = store.db.prepare("SELECT merge_sha FROM ship_base_watch WHERE repo = ? AND base = ? AND state = 'failed' AND cleared_at IS NULL").all(r.repo, r.base) as { merge_sha: string | null }[];
        if (merges.some((m) => m.merge_sha === head)) continue;
        const checks = checksOf(commitChecks(JSON.parse(await gh(["api", `${repoPath}/commits/${head}/check-runs?per_page=100`])), JSON.parse(await gh(["api", `${repoPath}/commits/${head}/status?per_page=100`]))));
        if (checks.state === "passed") clearPause(r.repo, r.base);
      } catch (e) {
        console.error(`Reading ${r.base} of ${r.repo}: ${message(e)}`);
      }
    }
  }

  return {
    recordMerge,
    pausedBy,
    poll() {
      const rows = store.db.prepare("SELECT * FROM ship_base_watch WHERE state = 'watching'").all() as BaseRow[];
      if (!rows.length && !openFailures().length) return undefined; // nothing to do: no wait at all before the PRs
      return (async () => {
        for (const row of rows) await watchBase(row).catch((e) => console.error(`Watching CI after the merge of ${row.pr_url}: ${message(e)}`));
        if (openFailures().length) await checkHeads(); // nothing paused: no extra wait before the PRs
      })();
    },
  };
}
