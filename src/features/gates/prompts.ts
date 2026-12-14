import type { Store } from "../../core/store.ts";
import { SAFE_NETWORK_HINT } from "../../core/permissions.ts";

/**
 * The process every ticket follows: spec and plan (read-only) → human approves → build.
 * The gate is enforced by the tool list, not by asking the model nicely: in these phases
 * Edit, Write and Bash do not exist. The prompts only tell it what we expect.
 */

/** The spec: requirement level (what and why), the product side's document. The plan says how. */
export interface SpecOutput {
  spec: string;
}
export const SPEC_SCHEMA = {
  type: "object",
  properties: { spec: { type: "string", description: "The spec, in Markdown" } },
  required: ["spec"],
  additionalProperties: false,
};

export function specPrompt(task: string): string {
  return `You are in the SPEC phase: we agree on the requirements before anyone plans the implementation. You can read the code (to understand today's behavior) but not change it. A human reviews the spec, and only then is an implementation planned.

The spec is the complete answer to "what": every decision about behavior is made here, so later stages only decide how, and a smaller model can build from it. Write at the requirement level: what should be true and why, from the user's or product's point of view. Leave out how it's built (files, functions, libraries): the plan decides that after reading the code, and keeping it out lets the human approve requirements without reviewing design.

The request is the intent, usually a filled-in form: a section per answered field (for a feature: Problem, Proposed outcome, Affected users and systems, Constraints, Open questions; for a bug: what happens, what should happen, how to reproduce it). Keep within any constraints it states. Answer each of its open questions in the spec, asking the human when you can't; carry one into the spec's Open questions only if they leave it open.

Don't guess requirements: a guess here gets built exactly as guessed. If something is unclear or has real options (scope, edge cases, limits, behavior on errors), ask with AskUserQuestion before writing.

Return the spec as structured output: \`spec\`, Markdown with exactly these sections:

## Problem
Who has it, and why it matters. Two or three sentences.

## Requirements
Numbered (R1, R2, ...). Each one a behavior, not a design. Cover errors and edge cases, not only the usual path.

## Acceptance criteria
Numbered (AC1, AC2, ...). Each one checkable: given / when / then, or a concrete example. Together they prove the requirements.

## Non-goals
What this deliberately does not cover. Write "None" if there are none.

## Open questions
Only what the human chose to leave open, or couldn't answer. Write "None" if there are none.

Request:
${task}`;
}

/** What a planning run returns, as structured output: parsed by the SDK, not dug out of Markdown. */
export interface PlanOutput {
  plan: string;
  checkCommand: string;
}
/** The plan's output schema: the plan and check command, plus each feature's own part (its key, required). */
export function planSchema(extra: { key: string; schema: Record<string, unknown> }[] = []) {
  return {
    type: "object",
    properties: {
      plan: { type: "string", description: "The plan, in Markdown" },
      checkCommand: { type: "string", description: "One shell command that proves the work, or an empty string" },
      ...Object.fromEntries(extra.map((e) => [e.key, e.schema])),
    },
    required: ["plan", "checkCommand", ...extra.map((e) => e.key)],
    additionalProperties: false,
  };
}

/** What the check sandbox runs commands with on this OS. */
const CHECK_SHELL = process.platform === "win32" ? "cmd.exe" : "bash";

export function planPrompt(task: string, extra: { instructions: string }[] = []): string {
  return `You are in the PLANNING phase. You can read the code but not change it, and a human reviews your plan before any code is written.

Investigate what the task needs, then return two things as structured output: \`plan\` and \`checkCommand\`.

The plan is the hand-off to the build, which may run on a smaller, cheaper model. Make every design decision here, so the builder only follows it: name the files, functions, types and test cases, and say how each one behaves. Leave nothing for the builder to choose.

\`plan\` is Markdown with exactly these sections:

## Goal
One or two sentences.

## Changes
Each file to change or add, in the order to change them, and what changes in it: functions, types or signatures by name, and what each does. Name each test to add and the case it covers.

## Verification
How we will know it works: tests to add or run, commands, what to look at. If there is an approved spec, say which test or check proves each acceptance criterion (AC1, AC2, ...).

## Risks and open questions
Anything the reviewer should decide or watch out for. Write "None" if there are none.

\`checkCommand\` is one ${CHECK_SHELL} command, run from the repository root, that proves the work: this repo's own tests, lint or build, including tests your plan adds. Find it in the build files, README or CI config; the repo may use any language or build tool. After the build, the server runs it automatically, in a sandbox that reaches only the internet hosts the user allowed (often none), with an empty private HOME: assume it can't install or download anything that isn't already there. Use an empty string if there is nothing meaningful to run, and say so in the plan. Don't write one-off inline scripts as the check.

If the task is ambiguous, ask with AskUserQuestion before planning. Be concrete (names, not ideas) and short where the code makes the change obvious.
${extra.map((e) => `\n${e.instructions}\n`).join("")}
Task:
${task}`;
}

export function revisePrompt(phase: "spec" | "plan", feedback: string): string {
  const what = phase === "spec" ? "spec" : "plan and check command";
  return `The reviewer asked for changes to the ${phase}:

${feedback}

You are still in the ${phase} phase (read-only). Return the full revised ${what}, in the same structured format.`;
}

/** After the spec is approved, the same session plans its implementation. */
export function planFromSpecPrompt(note: string, extra: { instructions: string }[] = []): string {
  const task = "Plan the implementation of the approved spec above. The requirements are settled; the plan says how. Cover every acceptance criterion.";
  return planPrompt(note ? `${task}\n\nNote from the reviewer:\n${note}` : task, extra);
}

/** What the build starts from: it runs in a new session, so these are all it knows. No spec: the request instead. */
export interface Handoff {
  spec?: string;
  request: string;
  plan: string;
}

export function buildPrompt(note: string, checkCommand: string, h: Handoff): string {
  const checks = checkCommand
    ? `When you finish, the server runs the agreed checks (\`${checkCommand}\`) and sends you any failures. You don't need to run them yourself.`
    : "No automatic checks were agreed for this ticket.";
  const source = h.spec ? "spec" : "request";
  const base = `Implement this approved plan, then summarize what you changed. The ${source} and the plan below are everything decided so far: follow the plan. Where it leaves something open, take the choice most consistent with the ${source} and the plan; nobody is there to ask. End your summary with a "Decided without you" section listing each such choice in one line (or "none"): it goes into the pull request.

<${source}>
${h.spec ?? h.request}
</${source}>

<plan>
${h.plan}
</plan>

${checks}

${SAFE_NETWORK_HINT}`;
  return note ? `${base}\n\nNote from the reviewer:\n${note}` : base;
}

/** What a new session starts from: the approved spec (or the request when there was none) and the plan. */
export function handoff(store: Store, ticketId: string): Handoff {
  const items = store.listItems(ticketId);
  const doc = (kind: string) => items.findLast((i) => i.kind === kind)?.text;
  return { spec: doc("spec"), request: store.getTicket(ticketId)!.prompt, plan: doc("plan") ?? "" };
}

/** The plan check's verdict: each acceptance criterion covered or not, and anything else wrong with the plan. */
export interface PlanCheckOutput {
  summary: string;
  criteria: { id: string; covered: boolean; how: string }[];
  problems: string[];
}
export const PLAN_CHECK_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One or two sentences: can this plan be built as is?" },
    criteria: {
      type: "array",
      description: "Every acceptance criterion in the spec (AC1, AC2, ...), in order",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "The criterion's id as the spec writes it, e.g. AC3" },
          covered: { type: "boolean", description: "The plan changes what the criterion needs and names a test or check that proves it" },
          how: { type: "string", description: "Covered: the plan's step and test. Not covered: what is missing" },
        },
        required: ["id", "covered", "how"],
        additionalProperties: false,
      },
    },
    problems: {
      type: "array",
      description: "Anything else that would make the build go wrong; empty if none",
      items: { type: "string" },
    },
  },
  required: ["summary", "criteria", "problems"],
  additionalProperties: false,
};

/**
 * Step 09: the plan is checked by a fresh reader against the approved spec, instead of by you. It passes only if
 * every acceptance criterion is covered and nothing else is wrong; otherwise it waits for you, with the reasons.
 */
export function planCheckPrompt(spec: string, note: string, plan: string, checkCommand: string): string {
  return `You are checking an implementation plan before it is built. You did not write it, and nobody will read it after you: if you pass it, it is built as is. You can read the repository; you can't change anything.

Go through every acceptance criterion in the spec (AC1, AC2, ...). A criterion is covered when the plan changes what it needs (files, functions) and names a test or check that would fail without the change. Read the code the plan names where you need to: a file, function or test it relies on that doesn't exist, or works differently than the plan assumes, is a problem.

Also report as problems: the plan contradicts the spec or does something it rules out (non-goals), leaves out a requirement, drops or weakens an existing test, or its check command wouldn't run the repository's tests (the build is judged by it). Don't report style, or choices the spec leaves open: those are the plan's to make.

<spec>
${spec}
</spec>
${note ? `\nThe human approved the spec with this note, which binds the plan like the spec does:\n<note>\n${note}\n</note>\n` : ""}
<plan>
${plan}
</plan>

The check command the plan proposes: ${checkCommand ? `\`${checkCommand}\`` : "none"}`;
}

/** The plan check as Markdown: the card's text. */
export function renderPlanCheck(c: PlanCheckOutput): string {
  const rows = c.criteria.map((r) => `- ${r.covered ? "✓" : "✗"} **${r.id}**: ${r.how}`).join("\n");
  const problems = c.problems.length ? `\n\n### Problems\n\n${c.problems.map((p) => `- ${p}`).join("\n")}` : "";
  return `${c.summary}\n\n${rows || "(The spec has no acceptance criteria.)"}${problems}`;
}
