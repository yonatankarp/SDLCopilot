import { decisionsBlock } from "../../core/markdown.ts";
/** What the reviewer judges against: the approved spec (or the request when there was none) and the plan. */
export interface Handoff {
  spec?: string;
  request: string;
  plan: string;
  decisions?: string[];
  /** The linked GitHub issue as it is now (issues' issueNow), quoted; "" or absent without one. */
  issue?: string;
}
type Severity = "blocking" | "suggestion";
export interface FollowUp {
  title: string;
  status: "fixed" | "still open" | "no longer applies";
  severity: Severity;
  reason: string;
}
export interface FollowedUp {
  title: string;
  status: "fixed" | "still open" | "no longer applies" | "not followed up";
  was: Severity;
  severity: Severity;
  reason: string;
  /** The reviewer asked for another severity without a reason: the old one was kept. */
  kept: boolean;
}
/** Previous findings and what the reviewer said about each (the general review's rules): what carries on, and what is shown. */
function followUp(prev: SecurityFinding[], ups: FollowUp[] | undefined): { carried: SecurityFinding[]; previous: FollowedUp[] } {
  const carried: SecurityFinding[] = [];
  const previous: FollowedUp[] = [];
  const seen = new Set<string>();
  for (const p of prev) {
    if (seen.has(p.title)) continue;
    seen.add(p.title);
    const u = (ups ?? []).find((x) => x.title === p.title);
    const reason = u?.reason ?? "";
    const rec = (status: FollowedUp["status"], severity: Severity, why: string, kept = false) =>
      previous.push({ title: p.title, status, was: p.severity, severity, reason: why, kept });
    if (u?.status === "fixed") rec("fixed", p.severity, reason);
    else if (u?.status === "no longer applies" && reason.trim()) rec("no longer applies", p.severity, reason);
    else if (u?.status === "still open") {
      const change = u.severity !== p.severity;
      const ok = change && reason.trim() !== "";
      const severity = ok ? u.severity : p.severity;
      rec("still open", severity, reason, change && !ok);
      carried.push({ ...p, severity });
    } else {
      rec("not followed up", p.severity, "");
      carried.push({ ...p });
    }
  }
  return { carried, previous };
}
import type { PatternMatch } from "./patterns.ts";

export interface SecurityFinding {
  severity: "blocking" | "suggestion";
  file: string;
  line: number;
  title: string;
  exploit: string;
  fix: string;
  /** Why a finding marked blocking was kept as a suggestion. */
  downgraded?: string;
}
export type SecurityFollowUp = FollowUp;
export interface SecurityOutput {
  summary: string;
  findings: SecurityFinding[];
  followUps?: SecurityFollowUp[];
  /** Set by judgeSecurity: every previous finding and what became of it. */
  previous?: FollowedUp[];
}
/** What made the security review run: pattern matches and/or the general reviewer's reason ("" when not flagged). */
export interface Trigger {
  matches: PatternMatch[];
  flag: string;
}

export const SECURITY_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "Two or three sentences: is the change safe to ship, security-wise?" },
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["blocking", "suggestion"] },
          file: { type: "string", description: "Path in the repository" },
          line: { type: "integer", description: "Line number in the file; 0 if no single line" },
          title: { type: "string", description: "One line" },
          exploit: { type: "string", description: "Who or what input triggers it, the path to the weak code, and the impact; empty if you can't say how it is exploited" },
          fix: { type: "string", description: "What would fix it" },
        },
        required: ["severity", "file", "line", "title", "exploit", "fix"],
        additionalProperties: false,
      },
    },
    followUps: {
      type: "array",
      description: "One per finding of the previous round, title copied exactly; empty in round 1",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          status: { type: "string", enum: ["fixed", "still open", "no longer applies"] },
          severity: { type: "string", enum: ["blocking", "suggestion"] },
          reason: { type: "string", description: "Why it no longer applies, or why its severity changed; empty otherwise" },
        },
        required: ["title", "status", "severity", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "findings", "followUps"],
  additionalProperties: false,
};

export function securityPrompt(h: Handoff, diff: string, trigger: Trigger, prev?: { findings: SecurityFinding[] }): string {
  const source = h.spec ? "spec" : "request";
  const why = [...trigger.matches.map((m) => `- matched \`${m.pattern}\` at ${m.where}`), ...(trigger.flag ? [`- the general reviewer flagged it: ${trigger.flag}`] : [])];
  const previous = prev
    ? `
This is a later round. The previous round's security reviewer, in a session you don't have, reported the findings below. For each one, add a followUp with its title copied exactly: fixed, still open, or no longer applies (say why). A finding that is still open keeps its severity: change it only with a reason. Don't report a previous finding again as a new one: new findings are for problems not listed here.

<previous-findings>
${prev.findings.length ? prev.findings.map((f, i) => `${i + 1}. [${f.severity}] ${f.title} (${f.file}:${f.line})\n   Exploit: ${f.exploit}`).join("\n") : "None"}
</previous-findings>
`
    : "";
  return `You are reviewing a change for security only. You did not write it, and you can't change anything or run anything: read and search the code.

Look for ways the change could be exploited, for example: an agent gaining tools or permissions it shouldn't have, a sandbox escape, command or argument injection, path traversal or writes outside allowed directories, auth bypass or secret leakage, and network access beyond what is allowed. Read the surrounding, unchanged code to judge whether something is reachable.

Don't report spec conformance, style or general bugs: another review covers them. No findings is a fine answer: don't invent problems.

A finding blocks only if it names a file that exists in the repository, a line number, and a concrete exploit scenario (who or what input triggers it, the path to the weak code, the impact). Otherwise mark it a suggestion.

<trigger>
${why.length ? why.join("\n") : "- none"}
</trigger>
${previous}
<${source}>
${h.spec ?? h.request}
</${source}>
${decisionsBlock(h.decisions)}${h.issue ?? ""}
<diff>
${diff}
</diff>`;
}

/** A finding marked blocking counts as blocking only if it names an existing file, a line and an exploit. */
export function validate(f: SecurityFinding, exists: (file: string) => boolean): SecurityFinding {
  if (f.severity !== "blocking") return { ...f };
  const file = typeof f.file === "string" ? f.file : "";
  const down = (why: string): SecurityFinding => ({ ...f, severity: "suggestion", downgraded: why });
  if (!file.trim() || !exists(file)) return down("marked blocking, but the file isn't in the repository");
  if (!Number.isInteger(f.line) || f.line < 1) return down("marked blocking without a line number");
  if (typeof f.exploit !== "string" || !f.exploit.trim()) return down("marked blocking without an exploit scenario");
  return { ...f };
}

export function judgeSecurity(out: SecurityOutput, exists: (file: string) => boolean, prev?: SecurityFinding[]): SecurityOutput {
  const { carried, previous } = followUp(prev ?? [], out.followUps);
  const carriedBack = carried;
  const fresh = out.findings.filter((f) => !carriedBack.some((c) => c.title === f.title)).map((f) => validate(f, exists));
  return { summary: out.summary, findings: [...fresh, ...carriedBack], previous };
}

/** The blocking findings, sent back to the build's session. */
export function securityFixPrompt(findings: SecurityFinding[]): string {
  const list = findings.map((f, i) => `${i + 1}. ${f.title} (${f.file}:${f.line})\n   Exploit: ${f.exploit}\n   Fix: ${f.fix}`).join("\n");
  return `A security reviewer checked your change and found blocking problems:

${list}

Fix them, then summarize what you changed. If you believe a finding is wrong, don't change code for it: say which and why in your summary.

You can't ask the person during this run. Fix every one you can. A new test goes in a new test file: creating one never asks. Changing an existing test asks the person first, so do it only if the test itself is wrong. A choice the spec and plan leave open: decide, and say so in your summary. Only if something truly needs the person (a decision the spec contradicts, access, a secret), end your summary with a \`## Needs you\` section listing each: the lab then stops for them instead of starting the checks and review again. Check each item again in this run before you list it (run the command, read the file): a blocker an earlier round reported may be fixed by now, and one you didn't check is left out.`;
}

export function renderSecurity(r: SecurityOutput, trigger: Trigger): string {
  const bullets = [...trigger.matches.map((m) => `- ${m.where}`), ...(trigger.flag ? [`- reviewer: ${trigger.flag}`] : [])];
  const trig = bullets.length ? `\n\n### Trigger\n\n${bullets.join("\n")}` : "";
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
  const head = `${r.summary}${trig}${prevLines.length ? `\n\n### Previous round\n\n${prevLines.join("\n")}` : ""}`;
  if (!r.findings.length) return `${head}\n\nNo findings.`;
  const line = (f: SecurityFinding) => `- **${f.title}** (\`${f.file}:${f.line}\`): ${f.exploit} — Fix: ${f.fix}${f.downgraded ? ` _(downgraded: ${f.downgraded})_` : ""}`;
  const group = (sev: SecurityFinding["severity"], title: string) => {
    const fs = r.findings.filter((f) => f.severity === sev);
    return fs.length ? `\n\n### ${title}\n\n${fs.map(line).join("\n")}` : "";
  };
  return `${head}${group("blocking", "Blocking")}${group("suggestion", "Suggestions")}`;
}
