import { FIX_CONTRACT } from "../checks/prompts.ts";
import { decisionsBlock } from "../../core/markdown.ts";
/** What the reviewer judges against: the approved spec (or the request when there was none) and the plan. */
export interface Handoff {
  spec?: string;
  request: string;
  plan: string;
  /** Your messages to the agent since the spec, oldest first. */
  decisions?: string[];
  /** The linked GitHub issue as it is now (issues' issueNow), quoted; "" or absent without one. */
  issue?: string;
}



/** The reviewer's findings. Blocking ones go back to the build; suggestions are only written down. */
export interface Finding {
  /** F1, F2, ...: kept from round to round, so a reworded finding is still the same one. numbered sets it. */
  id?: string;
  severity: "blocking" | "suggestion";
  file: string;
  title: string;
  detail: string;
  /** The id of the criterion or test row this finding came from; only rowFindings sets it. */
  row?: string;
}
export interface FollowUp {
  id: string;
  status: "fixed" | "still open" | "no longer applies";
  severity: "blocking" | "suggestion";
  reason: string;
}
export interface FollowedUp {
  id: string;
  title: string;
  status: "fixed" | "still open" | "no longer applies" | "not followed up";
  was: Finding["severity"];
  severity: Finding["severity"];
  reason: string;
  /** The reviewer asked for another severity without a reason: the old one was kept. */
  kept: boolean;
}
/** The previous round of the same cycle: what the reviewer is told, and follows up. */
export interface Previous {
  findings: Finding[];
  tests: Row[];
  /** The commit that review read, when known. */
  head?: string;
}
/** One acceptance criterion of the spec, or one test the plan names, as the reviewer found it in the change. */
export interface Row {
  id: string;
  status: "met" | "missing" | "changed";
  evidence: string;
}
export interface ReviewOutput {
  summary: string;
  findings: Finding[];
  /** Every acceptance criterion in the spec (AC1, AC2, ...): step 09d. */
  criteria?: Row[];
  /** Every test the plan names. */
  tests?: Row[];
  /** The reviewer's follow-up on each finding of the previous round. */
  followUps?: FollowUp[];
  /** Set by judge: every previous finding and what became of it. */
  previous?: FollowedUp[];
  /** Whether the change is security-relevant, and why in one line: a separate security review may follow. */
  security?: { relevant: boolean; reason: string };
}
const ROWS = (what: string) => ({
  type: "array",
  description: what,
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      status: { type: "string", enum: ["met", "missing", "changed"], description: "met: in the change as asked; missing: not there; changed: there, but doing less or something else" },
      evidence: { type: "string", description: "Where in the change (file, function, test name), or what is missing" },
    },
    required: ["id", "status", "evidence"],
    additionalProperties: false,
  },
});
export const REVIEW_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "Two or three sentences: does the change do what the spec and plan say?" },
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "Empty for a new finding; for a problem the previous round reported, its id (F1, F2, ...)" },
          severity: { type: "string", enum: ["blocking", "suggestion"] },
          file: { type: "string", description: "Path in the repository, or an empty string if it's about the change as a whole" },
          title: { type: "string", description: "One line" },
          detail: { type: "string", description: "What is wrong, why it matters, and what would fix it" },
        },
        required: ["id", "severity", "file", "title", "detail"],
        additionalProperties: false,
      },
    },
    criteria: ROWS("Every acceptance criterion in the spec, in order, by its id (AC1, AC2, ...); empty if there is no spec"),
    tests: ROWS("Every test the plan says to add or change, by its name or file; empty if the plan names none"),
    security: {
      type: "object",
      properties: {
        relevant: { type: "boolean" },
        reason: { type: "string", description: "One line" },
      },
      required: ["relevant", "reason"],
      additionalProperties: false,
    },
    followUps: {
      type: "array",
      description: "One per finding of the previous round, by its id (F1, F2, ...); empty in round 1",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          status: { type: "string", enum: ["fixed", "still open", "no longer applies"] },
          severity: { type: "string", enum: ["blocking", "suggestion"] },
          reason: { type: "string", description: "Why it no longer applies, or why its severity changed; empty otherwise" },
        },
        required: ["id", "status", "severity", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "findings", "criteria", "tests", "security", "followUps"],
  additionalProperties: false,
};

/**
 * Step 09d: what the rows say, as blocking findings, decided in code. A criterion or a planned test that is missing
 * or changed blocks, and so does a criterion the spec has and the reviewer didn't check: in #27 the build dropped a
 * required page and its test, and a review in prose passed it.
 */
export function rowFindings(spec: string | undefined, r: ReviewOutput, prevTests?: Row[]): Finding[] {
  const criteria = r.criteria ?? [];
  const out: Finding[] = [];
  // An id that starts a line, after at most a list marker, a number, a heading or a table cell ("AC1. ...", "- **AC2**: ...",
  // "1. AC3 ...", "### AC4", "| AC5 |"), defines a criterion. One in the middle of a sentence is a mention, not a criterion.
  const ids = [...new Set([...(spec ?? "").matchAll(/^[ \t]*(?:[-*+][ \t]+|\d+[.)][ \t]+|#{1,6}[ \t]+|\|[ \t]*)?(?:\*\*)?(AC\d+)\b/gm)].map((m) => m[1]))];
  for (const id of ids)
    if (!criteria.some((c) => c.id === id))
      out.push({ severity: "blocking", file: "", title: `${id} wasn't checked`, detail: `The review has no row for ${id}: check it against the spec.`, row: id });
  for (const id of new Set((prevTests ?? []).map((t) => t.id)))
    if (!(r.tests ?? []).some((t) => t.id === id))
      out.push({ severity: "blocking", file: "", title: `${id} wasn't checked`, detail: "The previous round had a row for this planned test and this review has none: check it against the plan.", row: id });
  for (const row of [...criteria, ...(r.tests ?? [])])
    if (row.status !== "met")
      out.push({ severity: "blocking", file: "", title: `${row.id} is ${row.status}`, detail: row.evidence, row: row.id });
  return out;
}

/**
 * Findings with ids: one that has an earlier finding's id keeps it (the same problem, maybe reworded); any other gets
 * the next free F number. Findings stored before ids existed are numbered in order, as the prompt then showed them.
 */
export function numbered<F extends { id?: string }>(findings: F[], earlier: { id?: string }[] = []): (F & { id: string })[] {
  const known = new Set(earlier.map((e) => e.id));
  let n = Math.max(0, ...[...known, ...findings.map((f) => f.id)].map((id) => Number(/^F(\d+)$/.exec(id ?? "")?.[1] ?? 0)));
  const used = new Set<string>();
  return findings.map((f) => {
    const id = f.id && (known.has(f.id) || !earlier.length) && !used.has(f.id) ? f.id : `F${++n}`;
    used.add(id);
    return { ...f, id };
  });
}

/** A finding as the review and the security review keep it: what followUp needs. */
type Followed = { id?: string; severity: Finding["severity"]; title: string; file: string; row?: string };

/** Previous findings and what the reviewer said about each, matched by id: what carries into this round, and what is shown. */
export function followUp<F extends Followed>(prev: F[], ups: FollowUp[] | undefined, rows: Row[] = []): { carried: (F & { id: string })[]; previous: FollowedUp[] } {
  const carried: (F & { id: string })[] = [];
  const previous: FollowedUp[] = [];
  const seen = new Set<string>();
  for (const p of numbered(prev)) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const u = (ups ?? []).find((x) => x.id === p.id);
    const reason = u?.reason ?? "";
    const rec = (status: FollowedUp["status"], severity: Finding["severity"], why: string, kept = false) =>
      previous.push({ id: p.id, title: p.title, status, was: p.severity, severity, reason: why, kept });
    if (u?.status === "fixed") rec("fixed", p.severity, reason);
    else if (u?.status === "no longer applies" && reason.trim()) rec("no longer applies", p.severity, reason);
    else if (u?.status === "still open") {
      const change = u.severity !== p.severity;
      const ok = change && reason.trim() !== "";
      const severity = ok ? u.severity : p.severity;
      rec("still open", severity, reason, change && !ok);
      carried.push({ ...p, severity });
    } else if (p.row && rows.some((r) => r.id === p.row && r.status === "met")) rec("fixed", p.severity, "its row is met");
    else {
      rec("not followed up", p.severity, "");
      carried.push({ ...p });
    }
  }
  return { carried, previous };
}

/** No progress: every blocking finding was already blocking in the review before, and the fix in between fixed none of those. */
export function stuck(blocking: Finding[], previous: FollowedUp[]): boolean {
  const before = previous.filter((p) => p.was === "blocking");
  return blocking.length > 0 && before.length > 0 && !before.some((p) => p.status === "fixed" || p.status === "no longer applies") && blocking.every((f) => before.some((p) => p.id === f.id));
}

/** The reviewer's output with the rules applied: rows, follow-ups and severities that carry from round to round. */
export function judge(spec: string | undefined, out: ReviewOutput, prev?: Previous): ReviewOutput {
  const criteria = out.criteria ?? [];
  const tests = out.tests ?? [];
  const before = numbered(prev?.findings ?? []);
  const { carried, previous } = followUp(before, out.followUps, [...criteria, ...tests]);
  let findings: Finding[] = [...out.findings.filter((f) => !f.id || !carried.some((c) => c.id === f.id)).map((f) => ({ ...f })), ...carried];
  for (const f of rowFindings(spec, { summary: out.summary, findings: [], criteria, tests }, prev?.tests)) {
    const same = findings.find((g) => g.title === f.title);
    if (same) {
      same.severity = "blocking";
      same.row ??= f.row;
    } else findings.push(f);
  }
  findings = numbered(findings, before);
  for (const p of previous)
    if (p.status === "still open" || p.status === "not followed up") p.severity = findings.find((f) => f.id === p.id)?.severity ?? p.severity;
  return { summary: out.summary, criteria, tests, findings, previous, security: out.security };
}
/**
 * The reviewer starts fresh, like the build: the documents and the diff, nothing from the conversations that
 * produced them. A reviewer who watched the build would share its blind spots.
 */
export function reviewPrompt(h: Handoff, diff: string, checkCommand: string, prev?: Previous, visual = "", since = ""): string {
  const source = h.spec ? "spec" : "request";
  const checks = checkCommand ? `The agreed checks (\`${checkCommand}\`) pass.` : "No automatic checks were agreed for this ticket.";
  return `You are reviewing a change before it counts as done. You did not write it. Compare it with the ${source} and the plan below, read the surrounding code where you need to, and report findings. You can't change anything.

First go through every acceptance criterion in the ${source} (AC1, AC2, ...) and every test the plan says to add or change, one row each: met, missing, or changed (there, but doing less or something else), with where you found it. Read the code; don't take the build's word. A criterion or test that is missing or changed blocks, and so does one you leave out.

Blocking: the change misses or breaks something the ${source} requires (an acceptance criterion, an error case), departs from the plan without reason, has a bug or a security problem, lacks a test the plan named, or weakens a test: a test may change how it runs (paths, line endings, platform), never what it checks. A test the plan names is never a suggestion: if it is missing or changed, it blocks. Suggestion: anything that would be better but isn't wrong. No findings is a fine answer: don't invent problems, and don't report style the codebase doesn't already follow.

Also say whether the change is security-relevant (it touches permissions, the sandbox, shell commands, file paths, auth, secrets or network access), with a one-line reason: a separate security review then reads it.

${checks}
${visual ? `
<screenshots>
${visual}
</screenshots>

Look at the screenshots. A broken layout, a change that doesn't show, or a mismatch with the spec is a blocking finding naming the view, the scheme and the image.
` : ""}
${prev ? previousBlock(prev) : ""}${since ? sinceBlock(since) : ""}
<${source}>
${h.spec ?? h.request}
</${source}>
${decisionsBlock(h.decisions)}${h.issue ?? ""}
<plan>
${h.plan}
</plan>

<diff>
${diff}
</diff>`;
}

/** How a later round follows up on the previous one's findings: the review's and the security review's prompts. */
export const FOLLOW_UP_RULES = `For each one, add a followUp with its id (F1, F2, ...): fixed, still open, or no longer applies (say why). A finding that is still open keeps its severity: change it only with a reason. Don't report a previous finding again as a new one: new findings are for problems not listed here, with an empty id. If you do report a listed problem as a finding, in any words, give it that finding's id.`;

function previousBlock(prev: Previous): string {
  const list = prev.findings.length
    ? numbered(prev.findings).map((f) => `${f.id}. [${f.severity}] ${f.title}${f.file ? ` (${f.file})` : ""}\n   ${f.detail}`).join("\n")
    : "None";
  const tests = prev.tests.length
    ? `\nGive each of these planned tests a row again, with the same id word for word:\n\n<previous-tests>\n${prev.tests.map((t) => `- ${t.id}: ${t.status}, ${t.evidence}`).join("\n")}\n</previous-tests>\n`
    : "";
  return `
This is a later round. The previous round's reviewer, in a session you don't have, reported the findings below. ${FOLLOW_UP_RULES}

<previous-findings>
${list}
</previous-findings>
${tests}`;
}

/** A later cycle: only these parts changed since the last review, which already read the rest. */
function sinceBlock(since: string): string {
  return `
The last review already read this change. Since then, only the diff below changed (a follow-up, a CI fix or a merge). Review that part. In the rest, report a new finding only if it blocks: suggestions on code the last review read are not wanted again. The whole change is further down, for context.

<changed-since-last-review>
${since}
</changed-since-last-review>
`;
}

/** The blocking findings, sent back to the build's session. */
export function reviewFixPrompt(findings: Finding[]): string {
  const list = findings.map((f, i) => `${i + 1}. ${f.title}${f.file ? ` (${f.file})` : ""}\n   ${f.detail}`).join("\n");
  return `A reviewer checked your change against the spec and plan and found blocking problems:

${list}

Fix them, then summarize what you changed. If you believe a finding is wrong, don't change code for it: say which and why in your summary.

${FIX_CONTRACT}`;
}

/** A review as Markdown: the card's text and review.md's sections. */
export function renderReview(r: ReviewOutput): string {
  const mark = { met: "✓", missing: "✗", changed: "≠" };
  const rows = (title: string, rs: Row[] = []) => (rs.length ? `\n\n### ${title}\n\n${rs.map((x) => `- ${mark[x.status] ?? "?"} **${x.id}**: ${x.evidence}`).join("\n")}` : "");
  const checkedRows = rows("Acceptance criteria", r.criteria) + rows("Planned tests", r.tests);
  const prevLines = (r.previous ?? []).map((p) => {
    const why = p.reason.trim() ? `: ${p.reason}` : "";
    const other = p.severity === "blocking" ? "suggestion" : "blocking";
    if (p.status === "fixed") return `- ✓ fixed: **${p.title}**${why}`;
    if (p.status === "no longer applies") return `- – no longer applies: **${p.title}**${why}`;
    if (p.status === "not followed up") return `- ? not followed up, still open (${p.severity}): **${p.title}**`;
    if (p.kept) return `- ● still open (${p.severity}): **${p.title}** (marked ${other} without a reason: kept ${p.severity})`;
    if (p.severity !== p.was) return `- ● still open (${p.severity}): **${p.title}** (was ${p.was})${why}`;
    return `- ● still open (${p.severity}): **${p.title}**${why}`;
  });
  const checked = checkedRows + (prevLines.length ? `\n\n### Previous round\n\n${prevLines.join("\n")}` : "");
  if (!r.findings.length) return `${r.summary}${checked}\n\nNo findings.`;
  const line = (f: Finding) => `- **${f.title}**${f.file ? ` (\`${f.file}\`)` : ""}: ${f.detail}`;
  const group = (sev: Finding["severity"], title: string) => {
    const fs = r.findings.filter((f) => f.severity === sev);
    return fs.length ? `\n\n### ${title}\n\n${fs.map(line).join("\n")}` : "";
  };
  return `${r.summary}${checked}${group("blocking", "Blocking")}${group("suggestion", "Suggestions")}`;
}