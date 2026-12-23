import { PRODUCT_NAME } from "../../core/product.ts";
import fs from "node:fs";
import path from "node:path";
import type { Core, PrPart } from "../../core/feature.ts";
import { HttpError } from "../../core/http.ts";
import type { Ticket } from "../../core/store.ts";
import { type Gh, githubOrigin, labGit, labGitAsync } from "../../core/git.ts";
import { baseFailurePrompt, baseFailureTitle, beforeOf, checkRunId, checksOf, ciCounts, ciRows, ciFixPrompt, commitChecks, commentsPrompt, conflictPrompt, findingsLog, jobId, newComments, onlyStopped, PR_FIELDS, prRef, type Check, type Comment, type PrView } from "./watch.ts";
import { filesArgs, heldLine, parseFiles, parseRiskyPaths, riskyFiles } from "./risky.ts";
import { minutes, type Settings, whole } from "../../core/settings.ts";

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
  diff: (t: Ticket) => string | Promise<string>;
  /** Agent runs the lab starts for an open PR (CI, comments, conflicts) since your last message; then it waits for you. */
  maxPrRuns?: number;
  /** Undoes a merge in progress in the worktree (git merge --abort); tests pass one that fails. */
  abortMerge?: (worktree: string) => void;
  /** Opens the ticket for a failed base-branch CI, resting in a status (tickets' openTicket). */
  open?: (input: { repo: string; title: string; prompt: string; body: Record<string, unknown>; status: string; phase: string }) => Ticket | Promise<Ticket>;
  /** Minutes to watch a merge commit's CI before giving up (default 120). */
  ciWatchMin?: number;
  /** The clock (ms). */
  now?: () => number;
  /** Globs of risky paths: a PR changing one waits for you. Undefined: none. */
  riskyPaths?: string[];
  /** How the lab merges a PR: GitHub's merge, squash or rebase (default merge). */
  mergeMethod?: MergeMethod;
}

/** The MERGE_METHOD setting's values: `gh pr merge --<method>`. A repo may allow only some of them. */
export const MERGE_METHODS = ["merge", "squash", "rebase"] as const;
export type MergeMethod = (typeof MERGE_METHODS)[number];

/** Ship's settings: read where used (the composition root's getters), so a saved change applies at the next look. */
export const SHIP_SETTINGS: Settings = {
  RISKY_PATHS: { meaning: "Comma-separated globs: a PR changing one waits for you before merge (empty: off)", check: (v) => void parseRiskyPaths(v) },
  MERGE_METHOD: {
    meaning: "merge, squash or rebase: how the lab merges a pull request (default merge)", default: "merge",
    check: (v, _n, env) => { if (!MERGE_METHODS.includes(v as never)) throw new Error(`MERGE_METHOD must be merge, squash or rebase, not "${env.MERGE_METHOD}"`); },
  },
  PR_POLL_MIN: { meaning: "Minutes between looks at open pull requests (default 3)", default: "3", check: minutes },
  MAX_PR_RUNS: { meaning: "Agent runs for one open PR since your last message (default 3)", default: "3", check: whole(0) },
  MAIN_CI_WATCH_MIN: { meaning: "Minutes to wait for CI to start on a merge commit (default 120); running checks are watched up to 24 hours", default: "120", check: minutes },
};
const shipDefault = (name: string) => Number(SHIP_SETTINGS[name].default);

/** What a CI-fix run gets of the failed jobs' logs, all jobs together: ten failed jobs would otherwise send 120k. */
const CI_LOGS_MAX = 30_000;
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

/** The items under a text's "Decided without you" heading; undefined when there is no such section, or it is empty or says "none". */
function sectionOf(text: string): string | undefined {
  const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(text);
  const body = m?.[1].trim();
  return body && !/^[-*\s]*none\.?$/i.test(body) ? body : undefined;
}

/** The "Decided without you" sections of the agent's summaries (the build prompt asks for one), latest first. */
export function decisions(items: { kind: string; text: string }[]): string {
  const found = new Set<string>();
  for (const it of items.toReversed()) {
    if (it.kind !== "assistant") continue;
    const body = sectionOf(it.text);
    if (body) found.add(body);
  }
  return [...found].join("\n");
}

type DecidedItem = { kind: string; text: string; meta?: Record<string, unknown> };

/** The approved (latest) plan's "Decided without you" items; earlier versions and a plan not approved give none. */
export function planDecisions(items: DecidedItem[]): string {
  const plan = items.findLast((i) => i.kind === "plan");
  return plan?.meta?.state === "approved" ? sectionOf(plan.text) ?? "" : "";
}

/** The PR's "Decided without you" body: the approved plan's choices ("Plan") and the build's ("Build"); an empty group is left out. */
export function decidedSection(items: DecidedItem[]): string {
  const plan = planDecisions(items);
  let build = decisions(items.slice(items.findLastIndex((i) => i.kind === "plan") + 1)); // not a planning run's own text
  if (build === plan) build = "";
  return [plan && `### Plan\n\n${plan}`, build && `### Build\n\n${build}`].filter(Boolean).join("\n\n");
}

/** The files of a diff with their added and removed lines. */
export function fileStats(diff: string): { file: string; added: number; removed: number }[] {
  const out: { file: string; added: number; removed: number }[] = [];
  for (const line of diff.split("\n")) {
    const head = /^diff --git a\/.* b\/(.*)$/.exec(line);
    if (head) out.push({ file: head[1], added: 0, removed: 0 });
    else if (out.length && line.startsWith("+") && !line.startsWith("+++")) out.at(-1)!.added++;
    else if (out.length && line.startsWith("-") && !line.startsWith("---")) out.at(-1)!.removed++;
  }
  return out;
}

/** What was last read of a ticket's PR (ship_pr, filled by the polling); nothing is known before the first poll. */
export interface PrState {
  openedAt: number | null;
  review: string | null;
  ciPassed: number | null;
  ciTotal: number | null;
  autoMerge: boolean;
  risky: boolean | null;
  heldSha: string | null;
  heldFiles: string[];
}
export function prState(core: Core, id: string): PrState | undefined {
  const r = core.store.db.prepare("SELECT * FROM ship_pr WHERE ticket_id = ?").get(id) as Record<string, any> | undefined;
  return r && { openedAt: r.opened_at, review: r.review, ciPassed: r.ci_passed, ciTotal: r.ci_total, autoMerge: !!r.auto_merge, risky: r.risky === null || r.risky === undefined ? null : !!r.risky, heldSha: r.held_sha ?? null, heldFiles: JSON.parse(r.held_files ?? "[]") };
}

export function createShipper(deps: ShipDeps) {
  const { core } = deps;
  let polling = false;
  const { store, addItem } = core;
  const abortMerge = deps.abortMerge ?? ((worktree: string) => void labGit(worktree)("merge", "--abort"));
  /** Why the lab stops starting runs for the PR (also used by run()). */
  const waitsForYou = () => `The lab has started ${deps.maxPrRuns ?? shipDefault("MAX_PR_RUNS")} runs for this pull request since your last message, so it waits for you.`;
  /** The issues feature, when installed: the issue hears when the PR opens (its Closes line comes through prBody). */
  const issues = () => core.feature("issues");
  /** The audit trail's folder, when the artifacts feature is installed: the commit and the PR point at it. */
  const trail = (t: Ticket): string | undefined => core.feature("artifacts")?.dir(t);
  /** The ticket's audit commits done (they run async): git in its worktree meanwhile would collide with them. */
  const recorded = async (t: Ticket) => core.feature("artifacts")?.idle(t.id);
  const ticket = (id: string): ShipTicket | undefined => {
    const t = store.getTicket(id);
    return t && { ...t, ...shipFields(core, id) };
  };
  /** The CI result the lab last read for the PR, kept for the PR screen. */
  function saveCi(id: string, rollup: Check[], draft: boolean): void {
    store.db.prepare("INSERT INTO ship_ci (ticket_id, checks, read_at, draft) VALUES (?, ?, ?, ?) ON CONFLICT(ticket_id) DO UPDATE SET checks = excluded.checks, read_at = excluded.read_at, draft = excluded.draft")
      .run(id, JSON.stringify(ciRows(rollup)), Date.now(), draft ? 1 : 0);
  }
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

  /** The features' own sections of the PR (the visual check's Screenshots), made now ("" for none). A failure is a ship note, never a failed ship. */
  async function made(t: ShipTicket, sections: NonNullable<PrPart["section"]>[]): Promise<string[]> {
    return Promise.all(sections.map(async (s) => {
      try {
        return await s.make();
      } catch (e) {
        addItem(t.id, { kind: "ship", text: `Could not add the ${s.name}: ${message(e)}`, meta: {} });
        return "";
      }
    }));
  }
  const dropImages = (t: Ticket): void => {
    try {
      core.feature("visual")?.cleanup(t);
    } catch {}
  };

  function prBody(t: ShipTicket, sections: string[] = []): string {
    const parts = core.prParts(t);
    // A retro proposal, or from an issue its Closes line: the issue is the description. Quoting it would ping everyone it @mentions, and its #refs.
    const opening = parts.find((p) => p.opening !== undefined)?.opening;
    const request = opening ?? (t.prompt.length > 4000 ? `${t.prompt.slice(0, 4000)}\n\n[cut]` : t.prompt);
    const decided = decidedSection(store.listItems(t.id));
    const footer = parts.flatMap((p) => (p.footer ? [` ${p.footer}`] : [])).join("");
    return `${request}${decided ? `\n\n## Decided without you\n\n${decided}` : ""}${sections.filter(Boolean).map((s) => `\n\n${s}`).join("")}\n\n---\nOpened by ${PRODUCT_NAME}, ticket \`${t.id}\`.${footer}`;
  }

  /** Commit, push (never forced), open the PR the first time. Fails into ship_failed with git's or gh's message. */
  async function pushToGitHub(t: ShipTicket): Promise<void> {
    try {
      await recorded(t);
      commitWork(t);
      // Commits pushed to the PR branch on GitHub (CI's recorded pictures, your edit) are merged in first, never overwritten.
      if (await behindGitHub(t)) return await updateBranch(t, t.branch);
      // Network git runs without blocking the server: a push takes seconds, and every request waited for it.
      const git = await labGitAsync(t.worktree);
      await git("push", "--no-verify", "--set-upstream", "origin", `${t.branch}:${t.branch}`);
      let url = t.prUrl;
      const sections = core.prParts(t).flatMap((p) => (p.section ? [p.section] : []));
      // Without a section to make (no visual feature) there is nothing to wait for: no extra tick before the PR is opened.
      const shots = sections.length ? await made(t, sections) : [];
      if (url) {
        addItem(t.id, { kind: "ship", text: "Pushed the new commits to the pull request.", meta: { url } });
        if (sections.length) {
          try {
            // Only the features' sections change; the rest of the description stays as it is.
            const body = (JSON.parse(await deps.gh(["pr", "view", url, "--json", "body"], t.worktree)) as { body?: string }).body ?? "";
            const next = sections.reduce((b, s, i) => s.replace(b, shots[i]), body);
            if (next !== body) await deps.gh(["pr", "edit", url, "--body", next], t.worktree);
          } catch (e) {
            addItem(t.id, { kind: "ship", text: `Could not update the ${sections.map((s) => s.name).join(" and ")} in the pull request: ${message(e)}`, meta: {} });
          }
        }
      }
      else {
        // A base GitHub doesn't have (a branch only on your machine, #274's ticket) fails the PR: GitHub's default instead.
        const onGitHub = !!t.baseBranch && !!(await git("ls-remote", "--heads", "origin", `refs/heads/${t.baseBranch}`)).trim();
        if (t.baseBranch && !onGitHub) addItem(t.id, { kind: "ship", text: `The branch this ticket started from, ${t.baseBranch}, isn't on GitHub, so the pull request targets the repository's default branch.`, meta: {} });
        const base = onGitHub ? ["--base", t.baseBranch!] : []; // none known: GitHub's default branch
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

  /** The PR branch on GitHub has commits the worktree doesn't. */
  async function behindGitHub(t: ShipTicket): Promise<boolean> {
    const git = await labGitAsync(t.worktree);
    if (!(await git("ls-remote", "--heads", "origin", `refs/heads/${t.branch}`)).trim()) return false;
    await git("fetch", "origin", t.branch);
    return git("merge-base", "--is-ancestor", `origin/${t.branch}`, "HEAD").then(() => false, () => true);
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
    return items.slice(since + 1).filter((i) => i.kind === "ship" && i.meta.run).length < (deps.maxPrRuns ?? shipDefault("MAX_PR_RUNS"));
  }

  /** An agent run for the PR: from pr_open, like your follow-up; it ends in done → checks, review, push. A fix run, like
   * those after checks or review: changing an existing test asks you, and a `## Needs you` section stops for you. */
  function run(t: ShipTicket, prompt: string, label: string, text: string, watch: Record<string, unknown>): void {
    // Over the cap the run is held, so it never ran: it counts toward no limit (no `run` mark).
    if (core.capReached(t.id)) {
      note(t, text, watch);
      return void core.enqueue(t.id, prompt, { resume: true, fix: true, label });
    }
    if (!runsLeft(t)) {
      note(t, `${text} ${waitsForYou()}`, watch);
      return void setStatus(t.id, "pr_needs_you");
    }
    note(t, text, { ...watch, run: true });
    core.enqueue(t.id, prompt, { resume: true, fix: true, label });
  }

  /**
   * Step 09c: one open PR, read from GitHub, and the first thing it needs. Merged or closed: clean up. Conflicting or
   * behind: merge the base branch (a conflict goes to the agent). CI failed or new comments: a fix run. All green:
   * merge it. Each await can find the ticket moved on (your follow-up started): then it does nothing.
   */
  async function riskOf(t: ShipTicket, gh: (args: string[]) => Promise<string>, view: PrView): Promise<{ files: string[] } | { error: string } | null> {
    const globs = deps.riskyPaths ?? [];
    if (!globs.length) return null;
    const ref = prRef(t.prUrl!);
    if (!ref) return { error: "the PR's URL isn't a GitHub PR" };
    try {
      const rows = parseFiles(await gh(filesArgs(ref)));
      if (rows.length >= 3000 || (typeof view.changedFiles === "number" && rows.length < view.changedFiles)) return { error: `GitHub gave only ${rows.length} of ${view.changedFiles ?? "3000 or more"} changed files` };
      return { files: riskyFiles(rows, globs) };
    } catch (e) {
      return { error: message(e) };
    }
  }

  async function watch(t: ShipTicket): Promise<void> {
    const gh = (args: string[]) => deps.gh(args, t.repo);
    const view = JSON.parse(await gh(["pr", "view", t.prUrl!, "--json", PR_FIELDS])) as PrView;
    saveCi(t.id, view.statusCheckRollup ?? [], view.isDraft);
    const now = store.getTicket(t.id)?.status;
    // Waiting for you (09c), you may merge or close it on GitHub yourself: then it's cleaned up, nothing more.
    if ((now === "pr_needs_you" || now === "pr_held") && (view.state === "MERGED" || view.state === "CLOSED")) return closed(t, view.state === "MERGED");
    // What the home screen shows of the PR: GitHub's review verdict and the checks' counts.
    const { passed, total } = ciCounts(view.statusCheckRollup);
    const state = checksOf(view.statusCheckRollup).state;
    store.db.prepare(
      `INSERT INTO ship_pr (ticket_id, review, ci_passed, ci_total, auto_merge) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(ticket_id) DO UPDATE SET review = excluded.review, ci_passed = excluded.ci_passed, ci_total = excluded.ci_total, auto_merge = excluded.auto_merge`,
    ).run(t.id, view.reviewDecision || null, passed, total, !view.isDraft && (state === "pending" || state === "passed") ? 1 : 0);
    const still = () => ["pr_open", "pr_held"].includes(store.getTicket(t.id)?.status ?? "");
    if (!still()) return; // a follow-up started while gh answered: its worktree is in use
    if (view.state === "MERGED" || view.state === "CLOSED") return closed(t, view.state === "MERGED");
    const risk = await riskOf(t, gh, view);
    if (!still()) return;
    store.db.prepare("UPDATE ship_pr SET risky = ? WHERE ticket_id = ?").run(risk && "files" in risk ? (risk.files.length ? 1 : 0) : null, t.id);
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
      // Cancelled or timed out only: the lab reruns those jobs once itself, no agent run (one waited 78 minutes for it).
      if (onlyStopped(checks.failed)) {
        const names = checks.failed.map((c) => c.name ?? "check").join(", ");
        if (!watched(t).some((i) => i.meta.watch === "ci-rerun" && i.meta.sha === sha) && (await rerunJobs(gh, checks.failed)))
          return void note(t, `CI was cancelled (${names}), most likely a time limit or no runner free: the lab reran it once.`, { watch: "ci-rerun", sha });
        // Cancelled again, or it can't be rerun: GitHub's runners, not the code. A fix run changes nothing and its push starts CI over (fbd2: twice).
        note(t, `CI was cancelled again (${names}) after the lab's rerun: that's GitHub's runners, not the code, so no fix run started. Rerun it or merge the pull request on GitHub: the lab sees the merge.`, { watch: "ci-cancelled", sha });
        return void setStatus(t.id, "pr_needs_you");
      }
      const failed = await failedLogs(gh, ref, checks.failed);
      if (!still()) return;
      return run(t, ciFixPrompt(failed), "fix CI", `CI failed (${failed.map((f) => f.name).join(", ")}): the agent fixes it.`, { watch: "ci", sha });
    }

    if (view.isDraft || view.mergeable !== "MERGEABLE") return; // a draft is yours to hold
    // A person asked for changes on GitHub: only they can lift that, so it waits for you even with CI green.
    if (view.reviewDecision === "CHANGES_REQUESTED") {
      if (!watched(t).some((i) => i.meta.watch === "changes-requested" && i.meta.sha === sha))
        note(t, "A reviewer asked for changes on GitHub: the lab doesn't merge until they approve, or you merge it yourself.", { watch: "changes-requested", sha });
      return void setStatus(t.id, "pr_needs_you");
    }
    if (risk && "error" in risk) {
      if (!watched(t).some((i) => i.meta.watch === "risky-unknown" && i.meta.sha === sha))
        note(t, `Could not check the pull request's files for risky paths (${risk.error}): the lab doesn't merge until it can.`, { watch: "risky-unknown", sha });
      return;
    }
    if (risk?.files.length) {
      store.db.prepare("UPDATE ship_pr SET held_sha = ?, held_files = ? WHERE ticket_id = ?").run(sha, JSON.stringify(risk.files), t.id);
      if (!watched(t).some((i) => i.meta.watch === "held" && i.meta.sha === sha))
        note(t, `Waits for you to merge: it changes risky paths (${heldLine(risk.files)}).`, { watch: "held", sha, files: risk.files });
      if (store.getTicket(t.id)?.status !== "pr_held") setStatus(t.id, "pr_held");
      return;
    }
    // CI failed on this base branch after a lab merge: hold the lab's own merges until it's green or the ticket is closed.
    const red = pausedBy(t, view.baseRefName);
    if (red) {
      if (!watched(t).some((i) => i.meta.watch === "paused" && i.meta.failure === red)) {
        note(t, `Merges into ${view.baseRefName} are paused: CI failed there after a lab merge (ticket ${red}).`, { watch: "paused", failure: red });
      }
      return;
    }
    try {
      // Only the commit whose checks passed: a push in between fails it.
      await gh(["pr", "merge", t.prUrl!, `--${deps.mergeMethod ?? "merge"}`, "--match-head-commit", sha]);
    } catch (e) {
      if (watched(t).some((i) => i.meta.watch === "merge" && i.meta.sha === sha)) return;
      note(t, `Could not merge the pull request: ${message(e)}`, { watch: "merge", sha });
      return void setStatus(t.id, "pr_needs_you");
    }
    note(t, "CI passed and the review passed: the lab merged the pull request.", { watch: "merged", sha });
    await recordMerge(t, view.baseRefName, gh);
    return closed(t, true);
  }

  /** Reruns the checks' GitHub Actions jobs; false (nothing rerun) when one isn't an Actions job. */
  async function rerunJobs(gh: (args: string[]) => Promise<string>, checks: Check[]): Promise<boolean> {
    const jobs = checks.map(jobId);
    if (!jobs.every(Boolean)) return false;
    for (const id of jobs) await gh(["run", "rerun", "--job", id!]);
    return true;
  }

  /** The end of each failed check's log or findings, 30k characters in all (12k at most each); a check whose log can't be read says so. */
  async function failedLogs(gh: (args: string[]) => Promise<string>, ref: { owner: string; name: string } | null, failed: Check[]): Promise<{ name: string; url?: string; log: string }[]> {
    return Promise.all(failed.map(async (c) => {
      const id = jobId(c);
      const runId = ref && checkRunId(c);
      const log = id ? await gh(["run", "view", "--job", id, "--log-failed"]).catch((e) => `(Could not read the log: ${message(e)})`)
        : runId ? await checkFindings(gh, `repos/${ref.owner}/${ref.name}/check-runs/${runId}`).catch((e) => `(Could not read the check's findings: ${message(e)})`)
        : "(Not a GitHub Actions job or a check run: no log.)";
      return { name: c.name ?? c.context ?? "check", url: c.detailsUrl ?? c.targetUrl, log: log.slice(-Math.min(12_000, Math.floor(CI_LOGS_MAX / failed.length))) };
    }));
  }

  const clock = () => (deps.now ?? Date.now)();
  const limitMin = () => deps.ciWatchMin ?? shipDefault("MAIN_CI_WATCH_MIN");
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
    const gh = (args: string[]) => deps.gh(args, row.repo);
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
        if (!deps.open) throw new Error("The lab cannot open tickets here");
        const failed = await failedLogs(gh, { owner: o.owner, name: o.name }, checks.failed);
        let parent: Check[] | null = null;
        try {
          const commit = JSON.parse(await gh(["api", `${repoPath}/commits/${sha}`])) as { parents?: { sha: string }[] };
          const p = commit.parents?.[0]?.sha;
          if (p) parent = await checksAt(p);
        } catch {} // unknown
        const opened = await deps.open({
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
        const gh = (args: string[]) => deps.gh(args, r.repo);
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

  /** Merge the PR's base branch into the ticket's: a clean merge is pushed, a conflict goes to the agent. */
  async function updateBranch(t: ShipTicket, base: string): Promise<void> {
    // Shipping while git runs (it no longer blocks the server): your follow-up can't start a run in this worktree meanwhile.
    const was = store.getTicket(t.id)?.status;
    setStatus(t.id, "shipping");
    try {
      await mergeBase(t, base);
    } catch (e) {
      // Offline, or the worktree is gone: a poll's update is tried again at the next poll. A push's goes to its catch.
      if (was !== "pr_open" && was !== "pr_held") throw e;
      console.error(`Updating the branch of ticket ${t.id}: ${message(e)}`);
      setStatus(t.id, was);
    }
  }

  async function mergeBase(t: ShipTicket, base: string): Promise<void> {
    await recorded(t);
    const git = await labGitAsync(t.worktree);
    await git("fetch", "origin", base);
    try {
      await git("merge", "--no-edit", "-m", `Merge origin/${base} into ${t.branch}`, `origin/${base}`);
    } catch {
      const files = (await git("diff", "--name-only", "--diff-filter=U")).trim().split("\n").filter(Boolean);
      if (!files.length) {
        try {
          abortMerge(t.worktree);
        } catch {}
        note(t, `Could not merge ${base} into the branch.`, { watch: "conflict" });
        return void setStatus(t.id, "pr_needs_you");
      }
      if (!runsLeft(t)) {
        // No run to resolve it: undo the merge, so your next message runs on a clean branch.
        const list = files.map((f) => `\`${f}\``).join(", ");
        const n = `${files.length} file${files.length === 1 ? "" : "s"}`;
        try {
          abortMerge(t.worktree);
          note(t, `Merging ${base} conflicted in ${n} (${list}); the lab undid the merge, so the branch is as it was. ${waitsForYou()}`, { watch: "conflict" });
        } catch (e) {
          note(t, `Merging ${base} conflicted in ${n} (${list}) and the lab could not undo the merge (${message(e)}): it is still in progress in the worktree. ${waitsForYou()}`, { watch: "conflict" });
        }
        return void setStatus(t.id, "pr_needs_you");
      }
      return run(t, conflictPrompt(base, files), "resolve conflicts", `Merging ${base} conflicted in ${files.length} file${files.length === 1 ? "" : "s"}: the agent resolves ${files.length === 1 ? "it" : "them"}.`, { watch: "conflict" });
    }
    note(t, `Merged ${base} into the branch to keep the pull request up to date.`, { watch: "update" });
    await pushToGitHub(t);
  }

  /** Merged or closed on GitHub: the worktree goes; once merged, the branch too (its work is in the base branch). */
  async function closed(t: ShipTicket, merged: boolean): Promise<void> {
    await recorded(t);
    dropImages(t);
    try {
      removeWorktree(t);
    } catch (e) {
      return void addItem(t.id, { kind: "error", text: `Could not remove the worktree: ${message(e)}`, meta: {} });
    }
    addItem(t.id, { kind: "ship", text: merged ? "The pull request was merged; the worktree and the branch are removed." : "The pull request was closed without merging; the worktree is removed (the branch stays).", meta: { url: t.prUrl } });
    setStatus(t.id, merged ? "merged" : "pr_closed");
    if (!merged) return;
    // After the ticket moved on, so nothing can start in it while the push runs.
    try {
      const git = await labGitAsync(t.repo);
      await git("push", "--no-verify", "origin", "--delete", t.branch).catch(() => {}); // already gone (GitHub deleted it, or you did)
      await git("branch", "-D", t.branch).catch(() => {});
    } catch {}
  }

  /** Tickets whose held PR the lab is merging now (Merge clicked twice). */
  const mergingHeld = new Set<string>();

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
     * shipping is set before the diff (git, async), so nothing else can start on the ticket meanwhile; no change: done again.
     */
    async afterDone(id: string): Promise<void> {
      const t = ticket(id);
      if (t?.status !== "done" || !githubOrigin(t.repo)) return;
      setStatus(id, "shipping");
      const change = await Promise.resolve().then(() => deps.diff(t)).catch((e) => (console.error(`The change of ticket ${id}: ${message(e)}`), ""));
      if (!change.trim()) return void setStatus(id, "done");
      await pushToGitHub(t);
    },

    /** The Ship button: a PR (or a retry) for GitHub repos, a local merge otherwise. Throws a message for the user. */
    async ship(id: string): Promise<void> {
      const t = ticket(id)!;
      if (core.statuses[t.status]?.shippable !== true) throw new Error(`A ${t.status} ticket can't ship`);
      if (!(await deps.diff(t)).trim()) throw new Error("The ticket changed nothing: there's nothing to ship");
      await recorded(t);
      if (!githubOrigin(t.repo)) return mergeLocally(t);
      setStatus(id, "shipping");
      await pushToGitHub(t);
    },

    /** Hold the merge (turn the PR into a draft) or release it (ready for review). */
    async hold(id: string, on: boolean): Promise<void> {
      const t = ticket(id);
      if (!t?.prUrl || (t.status !== "pr_open" && t.status !== "pr_needs_you" && t.status !== "pr_held")) throw new HttpError(409, "No open pull request");
      try {
        const { state } = JSON.parse(await deps.gh(["pr", "view", t.prUrl, "--json", "state"], t.repo)) as { state: string };
        if (state === "MERGED") throw new HttpError(409, "The pull request is already merged");
        if (state !== "OPEN") throw new HttpError(409, "The pull request is already closed");
        await deps.gh(on ? ["pr", "ready", t.prUrl, "--undo"] : ["pr", "ready", t.prUrl], t.repo);
      } catch (e) {
        throw e instanceof HttpError ? e : new HttpError(502, message(e));
      }
      store.db.prepare("INSERT INTO ship_ci (ticket_id, checks, read_at, draft) VALUES (?, '[]', 0, ?) ON CONFLICT(ticket_id) DO UPDATE SET draft = excluded.draft").run(id, on ? 1 : 0);
    },

    /** The Merge action of a held PR: merges the head that went green and was held, with your approval. */
    async mergeHeld(id: string): Promise<void> {
      const t = ticket(id);
      if (!t || t.status !== "pr_held" || !t.prUrl) throw new HttpError(409, "The pull request isn't waiting for you to merge");
      // Busy before the first await: a second Merge click while this one talks to GitHub doesn't merge again.
      if (mergingHeld.has(id)) throw new HttpError(409, "The lab is already merging this pull request");
      mergingHeld.add(id);
      try {
        const gh = (args: string[]) => deps.gh(args, t.repo);
        let view: PrView;
        try {
          view = JSON.parse(await gh(["pr", "view", t.prUrl, "--json", PR_FIELDS])) as PrView;
        } catch (e) {
          throw new HttpError(502, message(e));
        }
        // Merged or closed on GitHub before the poll saw it: the ticket goes on as the poll would take it, no error.
        if (view.state !== "OPEN") return closed(t, view.state === "MERGED");
        if (view.isDraft) throw new HttpError(409, "The pull request is a draft: release the hold first");
        if (view.headRefOid !== prState(core, id)?.heldSha) throw new HttpError(409, "The pull request changed since it was held: the lab checks it again");
        if (checksOf(view.statusCheckRollup).state !== "passed") throw new HttpError(409, "CI is not passing on the pull request");
        try {
          await gh(["pr", "merge", t.prUrl, `--${deps.mergeMethod ?? "merge"}`, "--match-head-commit", view.headRefOid]);
        } catch (e) {
          throw new HttpError(502, message(e));
        }
        note(t, "You approved the merge: the lab merged the pull request.", { watch: "merged", sha: view.headRefOid, by: "you" });
        await recordMerge(t, view.baseRefName, gh);
        await closed(t, true);
      } finally {
        mergingHeld.delete(id);
      }
    },

    /** What a held ticket waits on, or null when it isn't held. */
    heldOf(id: string): { sha: string | null; files: string[]; pausedBy: string | null } | null {
      const t = ticket(id);
      if (t?.status !== "pr_held") return null;
      const p = prState(core, id);
      return { sha: p?.heldSha ?? null, files: p?.heldFiles ?? [], pausedBy: pausedBy(t, t.baseBranch ?? "") ?? null };
    },

    /** The CI result last read, or null. */
    ciOf(id: string): { checks: { name: string; state: string }[]; readAt: number; draft: boolean } | null {
      const r = store.db.prepare("SELECT checks, read_at, draft FROM ship_ci WHERE ticket_id = ?").get(id) as { checks: string; read_at: number; draft: number } | undefined;
      return r ? { checks: JSON.parse(r.checks), readAt: r.read_at, draft: !!r.draft } : null;
    },

    /** Every open PR, one after another: what it needs (watch). One poll at a time. */
    async poll(): Promise<void> {
      if (polling) return;
      polling = true;
      try {
        const rows = store.db.prepare("SELECT * FROM ship_base_watch WHERE state = 'watching'").all() as BaseRow[];
        for (const row of rows) await watchBase(row).catch((e) => console.error(`Watching CI after the merge of ${row.pr_url}: ${message(e)}`));
        if (openFailures().length) await checkHeads(); // nothing paused: no extra wait before the PRs
        for (const t of store.listTickets().filter((x) => x.status === "pr_open" || x.status === "pr_needs_you" || x.status === "pr_held").map((x) => ticket(x.id)!).filter((x) => x.prUrl)) {
          await watch(t).catch((e) => console.error(`Watching ${t.prUrl}: ${message(e)}`)); // offline or gh logged out: next time
        }
      } finally {
        polling = false;
      }
    },
  };
}

/** A check run's output and annotations (`path` is repos/o/n/check-runs/id), for a failed check with no Actions log. */
async function checkFindings(gh: (args: string[]) => Promise<string>, path: string): Promise<string> {
  const [run, annotations] = await Promise.all([gh(["api", path]), gh(["api", `${path}/annotations`])]);
  return findingsLog(JSON.parse(run), JSON.parse(annotations));
}
