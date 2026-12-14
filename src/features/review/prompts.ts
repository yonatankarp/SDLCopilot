/** What the reviewer judges against: the approved spec (or the request when there was none) and the plan. */
export interface Handoff {
  spec?: string;
  request: string;
  plan: string;
}


/** The reviewer's findings. Blocking ones go back to the build; suggestions are only written down. */
export interface Finding {
  severity: "blocking" | "suggestion";
  file: string;
  title: string;
  detail: string;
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
          severity: { type: "string", enum: ["blocking", "suggestion"] },
          file: { type: "string", description: "Path in the repository, or an empty string if it's about the change as a whole" },
          title: { type: "string", description: "One line" },
          detail: { type: "string", description: "What is wrong, why it matters, and what would fix it" },
        },
        required: ["severity", "file", "title", "detail"],
        additionalProperties: false,
      },
    },
    criteria: ROWS("Every acceptance criterion in the spec, in order, by its id (AC1, AC2, ...); empty if there is no spec"),
    tests: ROWS("Every test the plan says to add or change, by its name or file; empty if the plan names none"),
  },
  required: ["summary", "findings", "criteria", "tests"],
  additionalProperties: false,
};

/**
 * Step 09d: what the rows say, as blocking findings, decided in code. A criterion or a planned test that is missing
 * or changed blocks, and so does a criterion the spec has and the reviewer didn't check: in #27 the build dropped a
 * required page and its test, and a review in prose passed it.
 */
export function rowFindings(spec: string | undefined, r: ReviewOutput): Finding[] {
  const criteria = r.criteria ?? [];
  const out: Finding[] = [];
  const ids = [...new Set((spec ?? "").match(/\bAC\d+\b/g) ?? [])];
  for (const id of ids)
    if (!criteria.some((c) => c.id === id))
      out.push({ severity: "blocking", file: "", title: `${id} wasn't checked`, detail: `The review has no row for ${id}: check it against the spec.` });
  for (const row of [...criteria, ...(r.tests ?? [])])
    if (row.status !== "met")
      out.push({ severity: "blocking", file: "", title: `${row.id} is ${row.status}`, detail: row.evidence });
  return out;
}
/**
 * The reviewer starts fresh, like the build: the documents and the diff, nothing from the conversations that
 * produced them. A reviewer who watched the build would share its blind spots.
 */
export function reviewPrompt(h: Handoff, diff: string, checkCommand: string, visual = ""): string {
  const source = h.spec ? "spec" : "request";
  const checks = checkCommand ? `The agreed checks (\`${checkCommand}\`) pass.` : "No automatic checks were agreed for this ticket.";
  return `You are reviewing a change before it counts as done. You did not write it. Compare it with the ${source} and the plan below, read the surrounding code where you need to, and report findings. You can't change anything.

First go through every acceptance criterion in the ${source} (AC1, AC2, ...) and every test the plan says to add or change, one row each: met, missing, or changed (there, but doing less or something else), with where you found it. Read the code; don't take the build's word. A criterion or test that is missing or changed blocks, and so does one you leave out.

Blocking: the change misses or breaks something the ${source} requires (an acceptance criterion, an error case), departs from the plan without reason, has a bug or a security problem, lacks a test the plan named, or weakens a test: a test may change how it runs (paths, line endings, platform), never what it checks. Suggestion: anything that would be better but isn't wrong. No findings is a fine answer: don't invent problems, and don't report style the codebase doesn't already follow.

${checks}
${visual ? `
<screenshots>
${visual}
</screenshots>

Look at the screenshots. A broken layout, a change that doesn't show, or a mismatch with the spec is a blocking finding naming the view, the scheme and the image.
` : ""}
<${source}>
${h.spec ?? h.request}
</${source}>

<plan>
${h.plan}
</plan>

<diff>
${diff}
</diff>`;
}

/** The blocking findings, sent back to the build's session. */
export function reviewFixPrompt(findings: Finding[]): string {
  const list = findings.map((f, i) => `${i + 1}. ${f.title}${f.file ? ` (${f.file})` : ""}\n   ${f.detail}`).join("\n");
  return `A reviewer checked your change against the spec and plan and found blocking problems:

${list}

Fix them, then summarize what you changed. If you believe a finding is wrong, don't change code for it: say which and why in your summary.

You can't ask the person during this run. Fix every one you can. A missing test goes in a new test file: creating one never asks. Changing an existing test asks the person first, so do it only if the test itself is wrong. A choice the spec and plan leave open: decide, and say so in your summary. Only if something truly needs the person (a decision the spec contradicts, access, a secret), end your summary with a \`## Needs you\` section listing each: the lab then stops for them instead of starting the checks and review again.`;
}

/** A review as Markdown: the card's text and review.md's sections. */
export function renderReview(r: ReviewOutput): string {
  const mark = { met: "✓", missing: "✗", changed: "≠" };
  const rows = (title: string, rs: Row[] = []) => (rs.length ? `\n\n### ${title}\n\n${rs.map((x) => `- ${mark[x.status] ?? "?"} **${x.id}**: ${x.evidence}`).join("\n")}` : "");
  const checked = rows("Acceptance criteria", r.criteria) + rows("Planned tests", r.tests);
  if (!r.findings.length) return `${r.summary}${checked}\n\nNo findings.`;
  const line = (f: Finding) => `- **${f.title}**${f.file ? ` (\`${f.file}\`)` : ""}: ${f.detail}`;
  const group = (sev: Finding["severity"], title: string) => {
    const fs = r.findings.filter((f) => f.severity === sev);
    return fs.length ? `\n\n### ${title}\n\n${fs.map(line).join("\n")}` : "";
  };
  return `${r.summary}${checked}${group("blocking", "Blocking")}${group("suggestion", "Suggestions")}`;
}