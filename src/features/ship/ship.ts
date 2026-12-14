import { PRODUCT_NAME } from "../../core/product.ts";
import fs from "node:fs";
import path from "node:path";
import type { Core } from "../../core/feature.ts";
import type { Ticket } from "../../core/store.ts";
import { type Gh, githubOrigin, labGit } from "../../core/git.ts";
import { checksOf, ciCounts, ciFixPrompt, commentsPrompt, conflictPrompt, jobId, newComments, PR_FIELDS, prRef, type Comment, type PrView } from "./watch.ts";

/**
 * Step 05: a finished ticket leaves the lab. A repo whose origin is on GitHub gets a pull request, opened on its own
 * once the review passes; a merged or closed PR removes the worktree. Any other repo gets a local merge, on your
 * button only: it changes your own checkout, and nothing after it would catch a mistake.
 */

/** Runs gh; tests pass a fake. */

export interface ShipDeps {
  core: Core;
  gh: Gh;
  /** The ticket's change without the audit trail (reviewDiff): empty means there's nothing to ship. */
  diff: (t: Ticket) => string;
  /** Agent runs the lab starts for an open PR (CI, comments, conflicts) since your last message; then it waits for you. */
  maxPrRuns?: number;
}

const message = (e: unknown) => String((e as { stderr?: string }).stderr || (e instanceof Error ? e.message : e)).trim();


export type Shipper = ReturnType<typeof createShipper>;

/** A ticket with ship's own columns: the branch it started from (its PR targets it), and its PR. */
export type ShipTicket = Ticket & ShipFields;
export interface ShipFields {
  /** null: a detached HEAD, or a ticket from before step 05. */
  baseBranch: string | null;
  prUrl: string | null;
}

/** Ship's columns of a ticket (in the tickets table since migration 6; only ship reads or writes them). */
export function shipFields(core: Core, id: string): ShipFields {
  const r = core.store.db.prepare("SELECT base_branch, pr_url FROM tickets WHERE id = ?").get(id) as { base_branch: string | null; pr_url: string | null } | undefined;
  return { baseBranch: r?.base_branch ?? null, prUrl: r?.pr_url ?? null };
}

/** The "Decided without you" sections of the agent's summaries (the build prompt asks for one), latest first. */
export function decisions(items: { kind: string; text: string }[]): string {
  const found = new Set<string>();
  for (const it of items.toReversed()) {
    if (it.kind !== "assistant") continue;
    const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(it.text);
    const body = m?.[1].trim();
    if (body && !/^[-*\s]*none\.?$/i.test(body)) found.add(body);
  }
  return [...found].join("\n");
}

/** What was last read of a ticket's PR (ship_pr, filled by the polling); nothing is known before the first poll. */
export interface PrState {
  openedAt: number | null;
  review: string | null;
  ciPassed: number | null;
  ciTotal: number | null;
  autoMerge: boolean;
}
export function prState(core: Core, id: string): PrState | undefined {
  const r = core.store.db.prepare("SELECT * FROM ship_pr WHERE ticket_id = ?").get(id) as Record<string, any> | undefined;
  return r && { openedAt: r.opened_at, review: r.review, ciPassed: r.ci_passed, ciTotal: r.ci_total, autoMerge: !!r.auto_merge };
}

export function createShipper(deps: ShipDeps) {
  const { core } = deps;
  let polling = false;
  const { store, addItem } = core;
  /** The issue the ticket came from, when the issues feature is installed: the PR closes it and tells it. */
  const issues = () => core.feature<{ prNote: (t: Ticket) => string | undefined; prOpened: (t: Ticket, url: string) => void }>("issues");
  /** The audit trail's folder, when the artifacts feature is installed: the commit and the PR point at it. */
  const trail = (t: Ticket): string | undefined => core.feature<{ dir: (t: Ticket) => string }>("artifacts")?.dir(t);
  const ticket = (id: string): ShipTicket | undefined => {
    const t = store.getTicket(id);
    return t && { ...t, ...shipFields(core, id) };
  };
  function setStatus(id: string, status: string, prUrl?: string): void {
    if (prUrl) store.db.prepare("UPDATE tickets SET pr_url = ? WHERE id = ?").run(prUrl, id);
    core.setStatus(id, status);
  }

  /** The agent's work goes into one commit on the ticket's branch (it may have committed some itself). */
  function commitWork(t: ShipTicket): void {
    if (finishMerge(t)) return;
    const git = labGit(t.worktree);
    git("add", "-A");
    if (!git("diff", "--cached", "--name-only").trim()) return;
    const dir = trail(t);
    git("commit", "--no-verify", "-m", `${t.title}\n\nWritten by agents in ${PRODUCT_NAME} (ticket ${t.id}).${dir ? ` Spec, plan, checks and review: ${dir}/` : ""}`);
  }

  /** A merge of the base branch the agent resolved (09c): commit it, unless a conflict marker is left. False: no merge. */
  function finishMerge(t: ShipTicket): boolean {
    if (!merging(t)) return false;
    const git = labGit(t.worktree);
    git("add", "-A");
    // An added line that is a marker (`+<<<<<<< HEAD`): the agent left one.
    if (/^\+[<>=]{7}( |$)/m.test(git("diff", "--cached", "HEAD"))) throw new Error("Conflict markers are left in the merge: resolve them, then send a message");
    git("commit", "--no-verify", "--no-edit");
    return true;
  }

  /** The visual check's Screenshots section for the PR ("" for none). A failure is a ship note, never a failed ship. */
  async function screenshots(t: ShipTicket): Promise<string> {
    const v = core.feature<{ publish: (t: Ticket) => Promise<string>; cleanup: (t: Ticket) => void }>("visual");
    if (!v) return "";
    try {
      return await v.publish(t);
    } catch (e) {
      addItem(t.id, { kind: "ship", text: `Could not add the screenshots: ${message(e)}`, meta: {} });
      return "";
    }
  }
  const dropImages = (t: Ticket): void => {
    try {
      core.feature<{ cleanup: (t: Ticket) => void }>("visual")?.cleanup(t);
    } catch {}
  };

  function prBody(t: ShipTicket, shots = ""): string {
    // From an issue: the issue is the description. Quoting it would ping everyone it @mentions, and its #refs.
    const closes = issues()?.prNote(t);
    const request = closes ?? (t.prompt.length > 4000 ? `${t.prompt.slice(0, 4000)}\n\n[cut]` : t.prompt);
    const dir = trail(t);
    const decided = decisions(store.listItems(t.id));
    return `${request}${decided ? `\n\n## Decided without you\n\n${decided}` : ""}${shots ? `\n\n${shots}` : ""}\n\n---\nOpened by ${PRODUCT_NAME}, ticket \`${t.id}\`.${dir ? ` The spec, plan, checks and review are in \`${dir}/\` on this branch.` : ""}`;
  }

  /** Commit, push (never forced), open the PR the first time. Fails into ship_failed with git's or gh's message. */
  async function pushToGitHub(t: ShipTicket): Promise<void> {
    try {
      commitWork(t);
      // A non-fast-forward (someone changed the PR branch on GitHub) fails here and says so: nothing is overwritten.
      labGit(t.worktree)("push", "--no-verify", "--set-upstream", "origin", `${t.branch}:${t.branch}`);
      let url = t.prUrl;
      // Without the visual feature there is nothing to wait for: no extra tick before the PR is opened.
      const shots = core.feature("visual") ? await screenshots(t) : "";
      if (url) {
        addItem(t.id, { kind: "ship", text: "Pushed the new commits to the pull request.", meta: { url } });
        if (core.feature("visual")) {
          try {
            // Only the Screenshots section changes; the rest of the description stays as it is.
            const body = (JSON.parse(await deps.gh(["pr", "view", url, "--json", "body"], t.worktree)) as { body?: string }).body ?? "";
            const next = core.feature<{ replaceSection: (b: string, s: string) => string }>("visual")!.replaceSection(body, shots);
            if (next !== body) await deps.gh(["pr", "edit", url, "--body", next], t.worktree);
          } catch (e) {
            addItem(t.id, { kind: "ship", text: `Could not update the screenshots in the pull request: ${message(e)}`, meta: {} });
          }
        }
      }
      else {
        const base = t.baseBranch ? ["--base", t.baseBranch] : []; // none known: GitHub's default branch
        const out = await deps.gh(["pr", "create", "--head", t.branch, ...base, "--title", t.title, "--body", prBody(t, shots)], t.worktree);
        url = out.trim().split("\n").pop()!;
        addItem(t.id, { kind: "ship", text: "Opened a pull request.", meta: { url } });
        issues()?.prOpened(t, url);
      }
      if (!t.prUrl) store.db.prepare("INSERT INTO ship_pr (ticket_id, opened_at) VALUES (?, ?) ON CONFLICT(ticket_id) DO UPDATE SET opened_at = excluded.opened_at").run(t.id, Date.now());
      setStatus(t.id, "pr_open", url);
    } catch (e) {
      addItem(t.id, { kind: "error", text: `Could not ship: ${message(e)}`, meta: {} });
      setStatus(t.id, "ship_failed");
    }
  }

  /** Into the branch the ticket started from, in your checkout: only when that checkout is clean and on that branch. */
  function mergeLocally(t: ShipTicket): void {
    const git = labGit(t.repo);
    let current: string;
    try {
      current = git("symbolic-ref", "--quiet", "--short", "HEAD").trim();
    } catch {
      throw new Error(`${t.repo} has no branch checked out (a detached HEAD)`);
    }
    if (!t.baseBranch) throw new Error("The ticket doesn't know which branch it started from: merge its branch yourself");
    if (current !== t.baseBranch) throw new Error(`${t.repo} is on ${current}: check out ${t.baseBranch}, which the ticket started from`);
    for (const f of ["MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD"])
      if (fs.existsSync(path.resolve(t.repo, git("rev-parse", "--git-path", f).trim())))
        throw new Error(`${t.repo} is in the middle of a merge, rebase or cherry-pick`);
    if (git("status", "--porcelain", "--untracked-files=no").trim()) throw new Error(`${t.repo} has uncommitted changes: commit or stash them first`);
    commitWork(t);
    try {
      git("merge", "--no-ff", "--no-edit", "-m", `Merge ${t.branch}: ${t.title}`, t.branch);
    } catch (e) {
      try {
        git("merge", "--abort"); // your checkout goes back to how it was
      } catch {}
      throw new Error(`The merge stopped (${message(e).split("\n")[0]}); your checkout is as it was. Merge ${t.branch} yourself.`);
    }
    removeWorktree(t);
    dropImages(t);
    addItem(t.id, { kind: "ship", text: `Merged into ${current}.`, meta: { into: current } });
    setStatus(t.id, "merged");
  }

  /** A merge in progress in the worktree (the lab's merge of the base branch, waiting for the agent). */
  function merging(t: ShipTicket): boolean {
    try {
      labGit(t.worktree)("rev-parse", "-q", "--verify", "MERGE_HEAD");
      return true;
    } catch {
      return false;
    }
  }

  /** What the lab did or found on the PR, as a ship card; `watch` marks what it acted on, so a poll doesn't repeat it. */
  const note = (t: ShipTicket, text: string, watch: Record<string, unknown> = {}) => addItem(t.id, { kind: "ship", text, meta: { url: t.prUrl, ...watch } });
  const watched = (t: ShipTicket) => store.listItems(t.id).filter((i) => i.kind === "ship" && i.meta.watch);

  /** Runs the lab started for the PR since your last message: past maxPrRuns it waits for you. */
  function runsLeft(t: ShipTicket): boolean {
    const items = store.listItems(t.id);
    const since = items.findLastIndex((i) => i.kind === "user");
    return items.slice(since + 1).filter((i) => i.kind === "ship" && i.meta.run).length < (deps.maxPrRuns ?? 3);
  }

  /** An agent run for the PR: from pr_open, like your follow-up; it ends in done → checks, review, push. */
  function run(t: ShipTicket, prompt: string, label: string, text: string, watch: Record<string, unknown>): void {
    if (!runsLeft(t)) {
      note(t, `${text} The lab has started ${deps.maxPrRuns ?? 3} runs for this pull request since your last message, so it waits for you.`, watch);
      return void setStatus(t.id, "pr_needs_you");
    }
    note(t, text, { ...watch, run: true });
    core.enqueue(t.id, prompt, { resume: true, label });
  }

  /**
   * Step 09c: one open PR, read from GitHub, and the first thing it needs. Merged or closed: clean up. Conflicting or
   * behind: merge the base branch (a conflict goes to the agent). CI failed or new comments: a fix run. All green:
   * merge it. Each await can find the ticket moved on (your follow-up started): then it does nothing.
   */
  async function watch(t: ShipTicket): Promise<void> {
    const gh = (args: string[]) => deps.gh(args, t.repo);
    const view = JSON.parse(await gh(["pr", "view", t.prUrl!, "--json", PR_FIELDS])) as PrView;
    const now = store.getTicket(t.id)?.status;
    // Waiting for you (09c), you may merge or close it on GitHub yourself: then it's cleaned up, nothing more.
    if (now === "pr_needs_you" && (view.state === "MERGED" || view.state === "CLOSED")) return closed(t, view.state === "MERGED");
    // What the home screen shows of the PR: GitHub's review verdict and the checks' counts.
    const { passed, total } = ciCounts(view.statusCheckRollup);
    const state = checksOf(view.statusCheckRollup).state;
    store.db.prepare(
      `INSERT INTO ship_pr (ticket_id, review, ci_passed, ci_total, auto_merge) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(ticket_id) DO UPDATE SET review = excluded.review, ci_passed = excluded.ci_passed, ci_total = excluded.ci_total, auto_merge = excluded.auto_merge`,
    ).run(t.id, view.reviewDecision || null, passed, total, !view.isDraft && (state === "pending" || state === "passed") ? 1 : 0);
    const still = () => store.getTicket(t.id)?.status === "pr_open";
    if (!still()) return; // a follow-up started while gh answered: its worktree is in use
    if (view.state === "MERGED" || view.state === "CLOSED") return closed(t, view.state === "MERGED");
    if (view.mergeable === "UNKNOWN") return; // GitHub is still working it out (just after a push)

    if (view.mergeStateStatus === "DIRTY" || view.mergeStateStatus === "BEHIND") return updateBranch(t, view.baseRefName);

    // Your comments first: they may say what to do about the rest.
    const ref = prRef(t.prUrl!);
    const lines = ref ? (JSON.parse(await gh(["api", `repos/${ref.owner}/${ref.name}/pulls/${ref.number}/comments`])) as Comment[]) : [];
    const seen = new Set(watched(t).flatMap((i) => (i.meta.comments as string[] | undefined) ?? []));
    const comments = newComments(view, lines, seen);
    if (!still()) return;
    if (comments.length) {
      const n = comments.length;
      return run(t, commentsPrompt(comments), "PR comments", `${n} new review comment${n === 1 ? "" : "s"}: the agent addresses ${n === 1 ? "it" : "them"}.`, { watch: "comments", comments: comments.map((c) => String(c.id)) });
    }

    const checks = checksOf(view.statusCheckRollup);
    if (checks.state === "pending" || checks.state === "none") return; // no CI: the lab never merges, you do
    const sha = view.headRefOid;
    if (checks.state === "failed") {
      if (watched(t).some((i) => i.meta.watch === "ci" && i.meta.sha === sha)) {
        // A fix run for this commit ended without a new commit: another would do the same.
        if (watched(t).some((i) => i.meta.watch === "stuck" && i.meta.sha === sha)) return;
        note(t, "CI still fails on the same commit: the last fix pushed nothing new.", { watch: "stuck", sha });
        return void setStatus(t.id, "pr_needs_you");
      }
      const failed = await Promise.all(checks.failed.map(async (c) => {
        const id = jobId(c);
        const log = id ? await gh(["run", "view", "--job", id, "--log-failed"]).catch((e) => `(Could not read the log: ${message(e)})`) : "(Not a GitHub Actions job: no log.)";
        return { name: c.name ?? c.context ?? "check", log: log.slice(-12_000) };
      }));
      if (!still()) return;
      return run(t, ciFixPrompt(failed), "fix CI", `CI failed (${failed.map((f) => f.name).join(", ")}): the agent fixes it.`, { watch: "ci", sha });
    }

    if (view.isDraft || view.mergeable !== "MERGEABLE") return; // a draft is yours to hold
    try {
      // Only the commit whose checks passed: a push in between fails it.
      await gh(["pr", "merge", t.prUrl!, "--merge", "--match-head-commit", sha]);
    } catch (e) {
      if (watched(t).some((i) => i.meta.watch === "merge" && i.meta.sha === sha)) return;
      note(t, `Could not merge the pull request: ${message(e)}`, { watch: "merge", sha });
      return void setStatus(t.id, "pr_needs_you");
    }
    note(t, "CI passed and the review passed: the lab merged the pull request.", { watch: "merged", sha });
    return closed(t, true);
  }

  /** Merge the PR's base branch into the ticket's: a clean merge is pushed, a conflict goes to the agent. */
  async function updateBranch(t: ShipTicket, base: string): Promise<void> {
    const git = labGit(t.worktree);
    try {
      git("fetch", "origin", base);
      git("merge", "--no-edit", "-m", `Merge origin/${base} into ${t.branch}`, `origin/${base}`);
    } catch {
      const files = git("diff", "--name-only", "--diff-filter=U").trim().split("\n").filter(Boolean);
      if (!files.length) {
        try {
          git("merge", "--abort");
        } catch {}
        note(t, `Could not merge ${base} into the branch.`, { watch: "conflict" });
        return void setStatus(t.id, "pr_needs_you");
      }
      return run(t, conflictPrompt(base, files), "resolve conflicts", `Merging ${base} conflicted in ${files.length} file${files.length === 1 ? "" : "s"}: the agent resolves ${files.length === 1 ? "it" : "them"}.`, { watch: "conflict" });
    }
    note(t, `Merged ${base} into the branch to keep the pull request up to date.`, { watch: "update" });
    setStatus(t.id, "shipping");
    await pushToGitHub(t);
  }

  /** Merged or closed on GitHub: the worktree goes; once merged, the branch too (its work is in the base branch). */
  function closed(t: ShipTicket, merged: boolean): void {
    dropImages(t);
    try {
      removeWorktree(t);
    } catch (e) {
      return void addItem(t.id, { kind: "error", text: `Could not remove the worktree: ${message(e)}`, meta: {} });
    }
    if (merged) {
      for (const args of [["push", "--no-verify", "origin", "--delete", t.branch], ["branch", "-D", t.branch]]) {
        try {
          labGit(t.repo)(...args);
        } catch {} // already gone (GitHub deleted it, or you did)
      }
    }
    addItem(t.id, { kind: "ship", text: merged ? "The pull request was merged; the worktree and the branch are removed." : "The pull request was closed without merging; the worktree is removed (the branch stays).", meta: { url: t.prUrl } });
    setStatus(t.id, merged ? "merged" : "pr_closed");
  }

  /** The branch stays: it holds the work and its audit trail. */
  function removeWorktree(t: ShipTicket): void {
    if (fs.existsSync(t.worktree)) labGit(t.repo)("worktree", "remove", "--force", t.worktree);
  }

  return {
    /**
     * A run ended well: if it resolved a conflict, commit the merge before the checks and review start. Left open,
     * the review's diff counts the base branch's new commits as the ticket's, and the audit commit fails (ticket #68).
     * Markers left: nothing is committed here; shipping says so later.
     */
    commitResolvedMerge(id: string): void {
      const t = ticket(id);
      try {
        if (t?.worktree) finishMerge(t);
      } catch {}
    },

    /** When a ticket starts: the branch it started from, which its PR targets. */
    started(id: string, baseBranch: string | null): void {
      store.db.prepare("UPDATE tickets SET base_branch = ? WHERE id = ?").run(baseBranch, id);
    },

    /**
     * Right after a ticket is done and recorded (the settled hook). GitHub repos with a change ship on their own;
     * shipping is set before returning, so nothing else can start on the ticket in between.
     */
    afterDone(id: string): void {
      const t = ticket(id);
      if (t?.status !== "done" || !githubOrigin(t.repo) || !deps.diff(t).trim()) return;
      setStatus(id, "shipping");
      void pushToGitHub(t);
    },

    /** The Ship button: a PR (or a retry) for GitHub repos, a local merge otherwise. Throws a message for the user. */
    async ship(id: string): Promise<void> {
      const t = ticket(id)!;
      if (core.statuses[t.status]?.shippable !== true) throw new Error(`A ${t.status} ticket can't ship`);
      if (!deps.diff(t).trim()) throw new Error("The ticket changed nothing: there's nothing to ship");
      if (!githubOrigin(t.repo)) return mergeLocally(t);
      setStatus(id, "shipping");
      await pushToGitHub(t);
    },

    /** Every open PR, one after another: what it needs (watch). One poll at a time. */
    async poll(): Promise<void> {
      if (polling) return;
      polling = true;
      try {
        for (const t of store.listTickets().filter((x) => x.status === "pr_open" || x.status === "pr_needs_you").map((x) => ticket(x.id)!).filter((x) => x.prUrl)) {
          await watch(t).catch((e) => console.error(`Watching ${t.prUrl}: ${message(e)}`)); // offline or gh logged out: next time
        }
      } finally {
        polling = false;
      }
    },
  };
}
