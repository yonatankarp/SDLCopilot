/**
 * Step 09c: what an open PR needs, read from GitHub. Pure functions over `gh pr view --json` and the line comments
 * (`gh api …/pulls/N/comments`), so the rules are testable without GitHub; ship.ts acts on them.
 */

/** One entry of statusCheckRollup: a GitHub Actions job (CheckRun) or a commit status (StatusContext). */
export interface Check {
  __typename?: string;
  name?: string;
  context?: string;
  status?: string;
  conclusion?: string;
  state?: string;
  detailsUrl?: string;
  targetUrl?: string;
}
interface Author {
  login?: string;
}
export interface Comment {
  id: string | number;
  author?: Author;
  user?: Author;
  authorAssociation?: string;
  author_association?: string;
  body?: string;
  path?: string;
  line?: number | null;
  diff_hunk?: string;
  state?: string;
}
export interface PrView {
  state: string;
  isDraft: boolean;
  mergeable: string;
  mergeStateStatus: string;
  headRefOid: string;
  baseRefName: string;
  statusCheckRollup: Check[];
  /** GitHub's verdict: APPROVED, CHANGES_REQUESTED, REVIEW_REQUIRED, or empty (no review rules). */
  reviewDecision?: string;
  comments: Comment[];
  reviews: Comment[];
  /** How many files the PR changes, as GitHub counts them. */
  changedFiles?: number;
}

/** A gh or git failure as one line: its stderr when it has one. */
export const message = (e: unknown) => String((e as { stderr?: string }).stderr || (e instanceof Error ? e.message : e)).trim();

export const PR_FIELDS = "state,isDraft,mergeable,mergeStateStatus,headRefOid,baseRefName,statusCheckRollup,reviewDecision,comments,reviews,changedFiles";

/** Comments the agent may act on: people with write access, like the issues feature's (anyone can comment). */
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

const PASSED = new Set(["SUCCESS", "NEUTRAL", "SKIPPED"]);

export const done = (c: Check) => (c.__typename === "StatusContext" ? !["PENDING", "EXPECTED"].includes(c.state ?? "") : c.status === "COMPLETED");
export const ok = (c: Check) => PASSED.has((c.__typename === "StatusContext" ? c.state : c.conclusion) ?? "");

/** Each check by name and state, for the PR screen. */
export function ciRows(rollup: Check[]): { name: string; state: "pending" | "passed" | "failed" | "skipped" }[] {
  return rollup.map((c) => {
    const result = (c.__typename === "StatusContext" ? c.state : c.conclusion) ?? "";
    const state = !done(c) ? "pending" : result === "SUCCESS" ? "passed" : result === "SKIPPED" || result === "NEUTRAL" ? "skipped" : "failed";
    return { name: c.name ?? c.context ?? "check", state } as const;
  });
}

/**
 * Where the checks stand on the PR's head commit. "none": no checks at all (then the lab never merges).
 * `required`: the checks GitHub's rules require to merge, when it requires some. Then only those are waited for, as
 * GitHub's own auto-merge does: a check it doesn't require (a reminder status, an optional scan) may stay pending.
 * A failed check counts, required or not.
 */
export function checksOf(rollup: Check[], required?: string[] | null): { state: "none" | "pending" | "failed" | "passed"; failed: Check[] } {
  if (!rollup.length) return { state: "none", failed: [] };
  const failed = rollup.filter((c) => done(c) && !ok(c));
  const waitFor = required?.length ? rollup.filter((c) => required.includes(c.name ?? c.context ?? "")) : rollup;
  if (!waitFor.length || waitFor.some((c) => !done(c))) return { state: "pending", failed };
  if (failed.length) return { state: "failed", failed };
  // Skipped or neutral checks alone (a dependabot job, before the real CI registers) prove nothing: no merge on them.
  const ran = waitFor.some((c) => (c.__typename === "StatusContext" ? c.state : c.conclusion) === "SUCCESS");
  return { state: ran ? "passed" : "none", failed };
}

/** Every failed check was cancelled or timed out (a job's time limit, no runner free): nothing says the change is at fault. */
export const onlyStopped = (failed: Check[]) => failed.length > 0 && failed.every((c) => ["CANCELLED", "TIMED_OUT"].includes(c.conclusion ?? ""));

/** How many of the PR's checks have passed, for the home screen's "CI 3 of 4". */
export function ciCounts(rollup: Check[]): { passed: number; total: number } {
  const ok = (c: Check) => (c.__typename === "StatusContext" ? c.state === "SUCCESS" : c.status === "COMPLETED" && PASSED.has(c.conclusion ?? ""));
  return { passed: rollup.filter(ok).length, total: rollup.length };
}

/** A GitHub Actions job's id from its URL (…/actions/runs/1/job/2): its log is `gh run view --job 2 --log-failed`. */
export const jobId = (c: Check): string | undefined => /\/actions\/runs\/\d+\/job(?:s)?\/(\d+)/.exec(c.detailsUrl ?? c.targetUrl ?? "")?.[1];

/**
 * A check run's id from its URL (github.com/o/n/runs/3) when it isn't an Actions job: code scanning (CodeQL) and
 * other apps' checks. They have no log; what failed is in the run's output and annotations.
 */
export const checkRunId = (c: Check): string | undefined => /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/runs\/(\d+)/.exec(c.detailsUrl ?? c.targetUrl ?? "")?.[1];

interface Annotation { path?: string; start_line?: number; annotation_level?: string; title?: string; message?: string }

/** What a check run without a log found, as the fix run reads it: its title and summary, then one line per annotation. */
export function findingsLog(run: { output?: { title?: string | null; summary?: string | null } }, annotations: Annotation[]): string {
  const head = [run.output?.title, run.output?.summary].filter(Boolean).join("\n\n");
  const lines = annotations.map((a) => `${a.path ?? "?"}:${a.start_line ?? "?"} [${a.annotation_level ?? "failure"}] ${a.title ? `${a.title}: ` : ""}${a.message ?? ""}`);
  return [head, ...lines].filter(Boolean).join("\n") || "(The check reported no findings.)";
}

/**
 * New comments with something to say, from trusted people, not bots: PR comments, review bodies, line comments. Not
 * an approval's body ("LGTM"): it asks for nothing, and a run for it would push nothing.
 */
export function newComments(view: PrView, lines: Comment[], seen: Set<string>): Comment[] {
  return [...view.comments, ...view.reviews.filter((r) => r.state !== "APPROVED"), ...lines].filter((c) => {
    const who = c.author?.login ?? c.user?.login ?? "";
    return !seen.has(String(c.id)) && (c.body ?? "").trim() && TRUSTED.has(c.authorAssociation ?? c.author_association ?? "") && !who.endsWith("[bot]");
  });
}

/** owner, name and number of a PR's URL. */
export function prRef(url: string): { owner: string; name: string; number: string } | null {
  const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/.exec(url);
  return m && { owner: m[1], name: m[2], number: m[3] };
}

export function ciFixPrompt(failed: { name: string; log: string }[]): string {
  const logs = failed.map((f) => `<job name="${f.name.replace(/"/g, "'")}">\n${f.log}\n</job>`).join("\n\n");
  return `The pull request's CI failed. The end of each failed job's log is below. Fix the cause, then summarize what you changed.

CI may run on other operating systems than yours (Windows, Linux, macOS). A test may need to change to work there (paths, line endings, shells, timing), but never what it checks: keep its assertions and inputs, and name every test change in your summary. Your commits are pushed to the same pull request.

${logs}`;
}

export function commentsPrompt(comments: Comment[]): string {
  const list = comments.map((c) => {
    const where = c.path ? ` on \`${c.path}\`${c.line ? ` line ${c.line}` : ""}` : "";
    const hunk = c.diff_hunk ? `\n  The code it's on:\n  \`\`\`diff\n${c.diff_hunk}\n  \`\`\`` : "";
    return `- ${c.author?.login ?? c.user?.login ?? "someone"}${where}:\n  ${(c.body ?? "").trim().replace(/\n/g, "\n  ")}${hunk}`;
  }).join("\n");
  return `New review comments on the pull request, from people with write access to the repository:

${list}

Address each one, then summarize what you changed, comment by comment. If you disagree with one, don't change code for it: say why. Your commits are pushed to the same pull request.`;
}

export function conflictPrompt(base: string, files: string[]): string {
  return `The lab merged \`${base}\` into your branch to keep the pull request up to date, and it conflicted in:

${files.map((f) => `- \`${f}\``).join("\n")}

Resolve each conflict in the files: keep what both sides meant (your change, and what \`${base}\` changed since), and remove every conflict marker. Don't run git to add, commit or abort: the lab commits the merge when you're done. In a test file, keep the tests of both sides and change nothing outside the conflict. Then summarize how you resolved each file.`;
}

/** GitHub's REST answers for a commit's check runs and statuses, as the `Check` shape the PR rules already read. */
export function commitChecks(runs: { check_runs?: any[] }, status: { statuses?: any[] }): Check[] {
  const fromRuns: Check[] = (runs.check_runs ?? []).map((r) => ({
    __typename: "CheckRun",
    name: r.name,
    status: String(r.status ?? "").toUpperCase(),
    conclusion: String(r.conclusion ?? "").toUpperCase(),
    detailsUrl: r.details_url ?? r.html_url,
  }));
  const fromStatuses: Check[] = (status.statuses ?? []).map((s) => ({
    __typename: "StatusContext",
    context: s.context,
    state: String(s.state ?? "").toUpperCase(),
    targetUrl: s.target_url,
  }));
  return [...fromRuns, ...fromStatuses];
}

export type Before = "also failed before" | "passed before" | "unknown";

/** Whether a check of the same name also failed on the commit before the merge. */
export function beforeOf(name: string, parent: Check[] | null): Before {
  const c = parent?.find((p) => (p.name ?? p.context) === name);
  if (!c || !done(c)) return "unknown";
  return ok(c) ? "passed before" : "also failed before";
}

export const baseFailureTitle = (base: string, mergedTitle: string): string => `CI failed on ${base} after merging "${mergedTitle}"`.slice(0, 200);

export function baseFailurePrompt(x: {
  base: string;
  merged: { id: string; title: string };
  prUrl: string;
  sha: string;
  commitUrl: string;
  failed: { name: string; url?: string; log: string; before: Before }[];
}): string {
  const checks = x.failed.map((f) => `### ${f.name}

- Link: ${f.url ?? "(none)"}
- Before the merge: ${f.before}

\`\`\`text
${f.log}
\`\`\``).join("\n\n");
  return `CI failed on \`${x.base}\` after the lab merged a pull request.

- Merged ticket: ${x.merged.id} "${x.merged.title}"
- Pull request: ${x.prUrl}
- Merge commit: [${x.sha}](${x.commitUrl})

## Failed checks

${checks}

The lab has not reverted anything. Reply to ask the agent to fix forward or to revert.`;
}
