import path from "node:path";
import { decisionsBlock, fenced, tableCell } from "../../core/markdown.ts";
import { blockedHosts, blockedHostsNote, cantStart, cantStartNote, type CheckResult } from "../../core/sandbox.ts";
import type { Item } from "../../core/store.ts";

/** A test the test step wrote, as it reported it. */
export interface WrittenTest {
  name: string;
  /** Relative to the repository root, with / separators. */
  file: string;
  criteria: string[];
  /** Run from the repository root: the test, or its file, as narrowly as the repo allows. */
  command: string;
}

/** What the lab found when it ran a test's command on the code before the build. */
export type Before = "failed" | "passed" | "couldn't run" | "not written";

export interface TestRow extends WrittenTest {
  before: Before;
  /** The command is shared with another test: a failing run can't say which one failed. */
  together: boolean;
  /** Why it isn't "failed" (empty when it is). */
  why: string;
  /** The end of the command's output. */
  output: string;
  /** A blocked host or a command that couldn't start: rewriting the tests can't fix it. */
  env: boolean;
}

export const TESTS_SCHEMA = {
  type: "object",
  properties: {
    written: {
      type: "array",
      description: "The tests you wrote, one entry each. Empty when the plan names no tests.",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "The test's name, as the plan names it" },
          file: { type: "string", description: "The test's file, relative to the repository root" },
          criteria: { type: "array", items: { type: "string" }, description: "The acceptance criteria it proves (AC1, AC2, ...)" },
          command: { type: "string", description: "One command, run from the repository root, that runs this test as narrowly as the repo allows (the test, or its file). When the repo can only run everything at once, the full check command" },
        },
        required: ["name", "file", "criteria", "command"],
        additionalProperties: false,
      },
    },
  },
  required: ["written"],
  additionalProperties: false,
};

/** The tests as the agent returned them: entries with a name, a file and a command, trimmed, files relative to the repository root. */
export function parseWritten(v: unknown, worktree: string): WrittenTest[] {
  if (!Array.isArray(v)) return [];
  const out: WrittenTest[] = [];
  for (const t of v) {
    if (!t || typeof t !== "object") continue;
    const o = t as Record<string, unknown>;
    if (typeof o.name !== "string" || typeof o.file !== "string" || typeof o.command !== "string") continue;
    let file = o.file.trim();
    if (path.isAbsolute(file)) {
      const rel = path.relative(worktree, file);
      if (!rel.startsWith("..") && !path.isAbsolute(rel)) file = rel;
    }
    file = file.split(path.sep).join("/").replace(/^(\.\/)+/, "");
    const name = o.name.trim(), command = o.command.trim();
    if (!name || !file || !command) continue;
    out.push({ name, file, command, criteria: Array.isArray(o.criteria) ? o.criteria.filter((c): c is string => typeof c === "string").map((c) => c.trim()).filter(Boolean) : [] });
  }
  return out;
}

/** Each test's result from its command's run (one run per command; `changed`: the test files that exist and changed). */
export function classify(tests: WrittenTest[], changed: Set<string>, results: Map<string, CheckResult>): TestRow[] {
  const used = new Map<string, number>();
  for (const t of tests) if (changed.has(t.file)) used.set(t.command, (used.get(t.command) ?? 0) + 1);
  return tests.map((t) => {
    const row = { ...t, together: (used.get(t.command) ?? 0) > 1, output: "", env: false };
    if (!changed.has(t.file)) return { ...row, before: "not written", why: "the file doesn't exist or wasn't changed" };
    const r = results.get(t.command);
    if (!r) return { ...row, before: "couldn't run", why: "the command didn't run" };
    const output = r.output.slice(-4000);
    if (r.timedOut) return { ...row, output, before: "couldn't run", why: "timed out" };
    const hosts = blockedHosts(r.output);
    if (hosts) return { ...row, output, env: true, before: "couldn't run", why: blockedHostsNote(hosts) };
    const start = cantStart(r.output, r.exitCode);
    if (start) return { ...row, output, env: true, before: "couldn't run", why: cantStartNote(start) };
    return { ...row, output, before: r.exitCode !== 0 ? "failed" : "passed", why: "" };
  });
}

/** The test step: from the documents alone, it writes the tests the plan names. The lab runs them, not the agent. */
/** What the gates feature hands to a run that starts from the documents (structurally gates' Handoff; a feature may not import another). */
export interface Handoff { spec?: string; request: string; plan: string; decisions: string[] }

export function testsPrompt(h: Handoff, checkCommand: string): string {
  const source = h.spec ? "spec" : "request";
  return `You are in the TESTS FIRST phase of this ticket. Write the tests the plan names, from the acceptance criteria, and nothing else: no implementation, no other files.

You may read the code, and create or edit test files only (paths that match the repository's test patterns); any other write is refused. You can't run commands: the lab runs your tests, in the repository root, on the code as it is now, before the build.

Each test must fail now, because the behaviour it checks isn't built yet, and pass once the plan is built. A test that passes now proves nothing and comes back to you.

Return \`written\`: one entry for each test you wrote, with its name, its file (relative to the repository root), the acceptance criteria it proves and one command, run from the repository root, that runs that test as narrowly as the repo allows (the test, or its file). When the repo can only run everything at once, the command is the full check command: \`${checkCommand}\`. If the plan names no tests, write nothing and return an empty list.

<${source}>
${h.spec ?? h.request}
</${source}>

<plan>
${h.plan}
</plan>
${decisionsBlock(h.decisions)}`;
}

/** The test step for one item of an item-by-item build: part 1's prompt, limited to that item's tests. */
export function itemTestsPrompt(h: Handoff, item: { n: number; title: string; does: string; criteria: string[]; tests: string[] }, checkCommand: string): string {
  return `${testsPrompt(h, checkCommand)}
<item>
This plan is built item by item. You are writing the tests for item ${item.n}: ${item.title}.
${item.does}
${item.criteria.length ? `Criteria: ${item.criteria.join(", ")}.\n` : ""}
Write only these tests, for item ${item.n}:
${item.tests.map((t) => `- ${t}`).join("\n")}

The earlier items are built and committed. The later items' tests are written in their own turn, so don't write them. Don't change existing lines of the test files written for the earlier items; add after them. Return only the tests you wrote now.
</item>
`;
}

/** Tests that didn't fail go back to the test step, with the end of their command's output. */
export function sendBackPrompt(rows: TestRow[], unlisted: string[]): string {
  const bullets = rows.filter((r) => r.before !== "failed").map((r) =>
    `- \`${r.name}\` (${r.file}): ${r.before}${r.why ? `: ${r.why}` : ""}${r.output ? `\n\n${fenced(r.output)}\n` : ""}`);
  const extra = unlisted.length ? `\n\nYou changed these test files but listed no test in them: ${unlisted.join(", ")}.` : "";
  return `The lab ran your tests on the code before the build. These didn't fail, so they prove nothing yet:\n\n${bullets.join("\n")}${extra}\n\nRewrite them so each fails now and passes once the plan is built. Don't implement the plan. Return the full list again, in the same structured format.`;
}

/** The result as a card or a table cell shows it. */
export function beforeCell(row: TestRow, builtAnyway = false): string {
  if (row.before === "failed") return row.together ? "failed, checked together" : "failed";
  if (builtAnyway) return `${row.before} before, built anyway`;
  return row.before === "couldn't run" && row.why ? `${row.before} (${row.why.split("\n")[0].slice(0, 120)})` : row.before;
}

const cell = (s: string) => tableCell(s) || "-";

/** One red-check round as a table, for its card. */
export function renderRound(rows: TestRow[], unlisted: string[] = []): string {
  const out = ["| Test | File | Criteria | Command | Result |", "|---|---|---|---|---|"];
  for (const r of rows) out.push(`| ${cell(r.name)} | \`${tableCell(r.file)}\` | ${cell(r.criteria.join(", "))} | \`${tableCell(r.command)}\` | ${cell(beforeCell(r))} |`);
  if (unlisted.length) out.push("", `Test files changed but not listed: ${unlisted.map((f) => `\`${f}\``).join(", ")}.`);
  return out.join("\n");
}

type Step = { step: string; ts: number; meta: Record<string, unknown> };
/** The test-first steps of one item (`item`), or of the one-run build (no `meta.item`) when `item` is undefined. */
const stepsOf = (items: Item[], item?: number): Step[] =>
  items.filter((i) => i.kind === "testsfirst" && (typeof i.meta.item === "number" ? i.meta.item : undefined) === item).map((i) => ({ step: String(i.meta.step), ts: i.ts, meta: i.meta }));

/** The rows of the last round since the last start, with the committed step when the tests were committed. */
export function lastRound(items: Item[], item?: number): { rows: TestRow[]; committed?: Step } {
  const steps = stepsOf(items, item);
  const from = steps.findLastIndex((s) => s.step === "started") + 1;
  const mine = steps.slice(from);
  const round = mine.findLast((s) => s.step === "round");
  return { rows: (round?.meta.rows as TestRow[] | undefined) ?? [], committed: mine.findLast((s) => s.step === "committed") };
}

/** What an After cell says: the last check of the row's command since the commit. */
function afterOf(items: Item[], row: TestRow, committedAt: number, commands: Set<string>): string {
  if (!commands.has(row.command)) return "couldn't run";
  const c = items.findLast((i) => i.kind === "check" && i.ts >= committedAt && i.meta.command === row.command);
  if (!c) return "—";
  if (c.meta.passed) return "passed";
  return c.meta.timedOut || blockedHosts(c.text) ? "couldn't run" : "failed";
}

/** The body of the Tests first section (for one item, or the one-run build): its lines. */
function renderBody(items: Item[], item?: number): string[] {
  const steps = stepsOf(items, item);
  const out: string[] = [];
  const started = steps.findLastIndex((s) => s.step === "started");
  const skipped = steps.findLast((s) => s.step === "skipped");
  if (skipped && steps.lastIndexOf(skipped) > started) return [...out, `Skipped: ${String(skipped.meta.reason)}.`];
  const { rows, committed } = lastRound(items, item);
  if (!rows.length) return [...out, committed ? "The test step listed no tests." : "The test step has not finished."];
  const commands = new Set(rows.filter((r) => r.before === "failed" || r.before === "passed").map((r) => r.command));
  const anyway = !!committed?.meta.builtAnyway;
  out.push("| Test | File | Criteria | Command | Before | After |", "|---|---|---|---|---|---|");
  for (const r of rows) {
    const after = committed ? afterOf(items, r, committed.ts, commands) : "—";
    out.push(`| ${cell(r.name)} | \`${tableCell(r.file)}\` | ${cell(r.criteria.join(", "))} | \`${tableCell(r.command)}\` | ${cell(beforeCell(r, anyway))} | ${after} |`);
  }
  if (anyway) out.push("", `Built anyway: ${rows.filter((r) => r.before !== "failed").map((r) => `\`${r.name}\``).join(", ") || "the test files as they were"}.`);
  const shared = new Map<string, string[]>();
  for (const r of rows) if (r.together && r.before === "failed") shared.set(r.command, [...(shared.get(r.command) ?? []), r.name]);
  for (const [command, names] of shared) out.push("", `Checked together: \`${command}\` ran once for ${names.map((n) => `\`${n}\``).join(", ")}, so a failure can't say which of them failed.`);
  return out;
}

/** One item's record (its tests with before and after results, or its skip note); null when the item has no steps. */
export function itemRecord(items: Item[], n: number): string | null {
  return stepsOf(items, n).length ? renderBody(items, n).join("\n") : null;
}

/** The Tests first section of verification.md and the reviewer's record; null when the step never ran. In an item-by-item build, one part per item. */
export function renderTestsFirst(items: Item[]): string | null {
  const all = items.filter((i) => i.kind === "testsfirst");
  if (!all.length) return null;
  const nums = [...new Set(all.map((i) => i.meta.item).filter((n): n is number => typeof n === "number"))].sort((a, b) => a - b);
  const out = ["## Tests first", ""];
  if (!nums.length) return [...out, ...renderBody(items)].join("\n");
  nums.forEach((n, k) => {
    const title = all.findLast((i) => i.meta.item === n && typeof i.meta.itemTitle === "string")?.meta.itemTitle;
    if (k) out.push("");
    out.push(`### Item ${n}${title ? `: ${String(title)}` : ""}`, "", ...renderBody(items, n));
  });
  return out.join("\n");
}
