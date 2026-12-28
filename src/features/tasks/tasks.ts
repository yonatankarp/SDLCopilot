import { labGit } from "../../core/git.ts";
import { tableCell } from "../../core/markdown.ts";
import type { Ticket } from "../../core/store.ts";

/** The audit trail's root folder (artifacts.ts ARTIFACTS_ROOT; a feature may not import another): never part of an item's commit. */
const AUDIT_ROOT = "docs/agentic";

/** A task list of this many items or more is built item by item; shorter ones build in one run, as before. */
export const MIN_ITEMS = 3;

export interface Row {
  n: number;
  title: string;
  state: "pending" | "in_progress" | "done" | "failed";
  commit: string | null;
  check: "passed" | "failed" | "none" | null;
  note: string;
  continued: boolean;
}

/** A short note from an item's summary: its first paragraph, and the whole "Decided without you" section if it has one. */
export function noteOf(result: string): string {
  const first = result.split(/\n\s*\n/).map((p) => p.trim()).find(Boolean) ?? "";
  const head = first.length > 300 ? `${first.slice(0, 300)}…` : first;
  const m = /(?:^|\n)(#*\s*\**Decided without you\**:?\s*\n+[\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(result);
  const decided = m?.[1].trim();
  return decided && !head.includes(decided) ? `${head}\n\n${decided}` : head;
}

/** tasks.md: where each item stands. Null until the build has a list. */
export function renderProgress(t: Ticket, rows: Row[], total: number, testsOf?: (n: number) => string | null): string | null {
  if (!rows.length) return null;
  const done = rows.filter((r) => r.state === "done").length;
  const out = [`# Tasks: ${t.title}`, "", `Progress: ${done} of ${total} done`, "", "| # | Item | Status | Commit | Check |", "|---|---|---|---|---|"];
  for (const r of rows) {
    const commit = r.commit ? r.commit.slice(0, 7) : r.state === "done" ? "no changes" : "-";
    out.push(`| ${r.n} | ${tableCell(r.title)} | ${r.state.replace("_", " ")} | ${commit} | ${r.check ?? "-"} |`);
  }
  const noted = rows.filter((r) => r.note);
  if (noted.length) {
    out.push("", "## Notes");
    for (const r of noted) out.push("", `### Item ${r.n}: ${r.title}`, "", r.note);
  }
  const tests = rows.map((r) => ({ r, text: testsOf?.(r.n) ?? null })).filter((x) => x.text);
  if (tests.length) {
    out.push("", "## Tests first");
    for (const { r, text } of tests) out.push("", `### Item ${r.n}: ${r.title}`, "", text!);
  }
  return out.join("\n") + "\n";
}

/**
 * One item's code changes as one commit on the ticket's branch, never the audit trail. Null when nothing changed
 * (no commit); otherwise the new commit's sha.
 */
export function commitItem(worktree: string, message: string): string | null {
  const git = labGit(worktree);
  git("add", "-A", "--", ".", `:(exclude)${AUDIT_ROOT}`);
  if (!git("diff", "--cached", "--name-only").trim()) return null;
  git("commit", "--no-verify", "-m", message);
  return git("rev-parse", "HEAD").trim();
}
