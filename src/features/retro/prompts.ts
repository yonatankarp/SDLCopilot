import type { Instructions } from "./instructions.ts";

export interface Evidence { ref: string; quote: string }
export interface Change {
  file: string;
  action: "append" | "replace";
  /** For a replace: the existing text, exactly as it is in the file. */
  find: string;
  text: string;
  reason: string;
  evidence: Evidence[];
}
export interface RetroOutput { summary: string; changes: Change[] }

export const MAX_CHANGES = 3;
export const MAX_LINES = 8;
export const MAX_CHARS = 600;

export const RETRO_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One or two sentences: what you propose and why, or why nothing is worth proposing" },
    changes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          file: { type: "string", description: "CLAUDE.md, a file it @imports, or a file of an existing skill, as listed" },
          action: { type: "string", enum: ["append", "replace"] },
          find: { type: "string", description: "For replace: the existing text to replace, exactly once in the file. Otherwise an empty string" },
          text: { type: "string", description: "The exact text to add, or to put in place of `find`: a few lines at most" },
          reason: { type: "string", description: "One line" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: {
                ref: { type: "string", description: "The record entry, named as its Friction heading does" },
                quote: { type: "string", description: "A faithful quote or summary of it" },
              },
              required: ["ref", "quote"],
              additionalProperties: false,
            },
          },
        },
        required: ["file", "action", "find", "text", "reason", "evidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "changes"],
  additionalProperties: false,
} as const;

/** The retro's one request: the rules, what the repo's instructions already say, and the ticket's record. */
export function retroPrompt(record: string, inst: Instructions, pending: string[], feedback?: { previous: string; note: string }): string {
  const files = inst.files.length ? inst.files.map((f) => `### ${f.path}\n\n\`\`\`\n${f.text}\n\`\`\``).join("\n\n") : "(The repo has no CLAUDE.md and no skills.)";
  return `A ticket was merged. Its record is below, with the friction it ran into (review findings, failed checks, CI fixes, PR comments, answered questions, your user's messages). Decide whether a lasting instruction in the repo's own instruction files would have prevented that friction in a later ticket, and if so propose it.

Rules:
- At most ${MAX_CHANGES} changes, each at most ${MAX_LINES} lines and ${MAX_CHARS} characters: one rule, command or pitfall.
- Change only: CLAUDE.md${inst.hasClaudeMd ? "" : " (the repo has none: you may create it with an append)"}, a file that CLAUDE.md imports, or an existing skill file, all listed below under "Current instructions". Never create a skill, and never touch anything else (the user's own ~/.claude files, code, tests, settings).
- Every change needs evidence: the entries of the record that motivated it, each with its ref exactly as the "Friction:" heading names it, and a faithful quote or summary. No evidence: no change.
- Do not repeat what the current instructions already say, or what a pending proposal already covers.
- Never write credentials, tokens, passwords or other secrets, even if the record shows some.
- A one-off (a flaky run, a typo) is not worth a rule. Returning an empty "changes" list is a good answer.
- "append" adds text at the end of the file (file may be CLAUDE.md even if it doesn't exist yet). "replace" swaps \`find\`, which must occur exactly once in the file, for \`text\`.

## Current instructions

${files}

## Pending proposals: do not repeat these

${pending.length ? pending.map((p) => `- ${p.replace(/\n/g, " ")}`).join("\n") : "(none)"}
${feedback ? `\n## Your earlier proposal, which the user sent back\n\n${feedback.previous}\n\nThe user's feedback: ${feedback.note}\n\nRevise the proposal accordingly, under the same rules.\n` : ""}
## The record

${record}`;
}

const fence = (s: string) => `\`\`\`\n${s}\n\`\`\``;

/** The proposal as the ticket shows it: per change the file, the exact text, the reason and the evidence. */
export function renderProposal(changes: Change[], sourceTitle: string, sourceId: string): string {
  const body = changes.map((c, i) => [
    `### ${i + 1}. ${c.file} (${c.action})`,
    c.reason,
    ...(c.action === "replace" ? ["Replace:", fence(c.find)] : []),
    c.action === "replace" ? "With:" : "Add:",
    fence(c.text),
    "Evidence:",
    c.evidence.map((e) => `- ${e.ref}: ${e.quote}`).join("\n"),
  ].join("\n\n"));
  return `${body.join("\n\n")}\n\nFrom ticket \`${sourceId}\`: ${sourceTitle}`;
}
