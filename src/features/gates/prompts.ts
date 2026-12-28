import type { Store } from "../../core/store.ts";
import { safeNetworkHint } from "../../core/permissions.ts";
import { decisionsBlock } from "../../core/markdown.ts";

/**
 * The process every ticket follows: spec and plan (read-only) → human approves → build.
 * The gate is enforced by the tool list, not by asking the model nicely: in these phases
 * Edit, Write and Bash do not exist. The prompts only tell it what we expect.
 */

/** The spec: requirement level (what and why), the product side's document. The plan says how. */
export interface SpecOutput {
  spec: string;
  split: SplitProposal;
}
/** One part of a request too big for one ticket: a title like an issue's, and what it covers with its acceptance criteria. */
export interface SplitPart {
  title: string;
  body: string;
  /** It can't start before the kept part is merged. */
  needsKept?: boolean;
}
/** The spec's proposal to split the ticket: no parts, no split. `keep`: the part this ticket keeps (from 0). */
export interface SplitProposal {
  reason: string;
  keep: number;
  parts: SplitPart[];
}
export const SPEC_SCHEMA = {
  type: "object",
  properties: {
    spec: { type: "string", description: "The spec, in Markdown" },
    split: {
      type: "object",
      description: "A proposal to split the ticket into parts; empty parts when it is one piece of work",
      properties: {
        reason: { type: "string", description: "Why it should be split, in one or two sentences; empty when not" },
        keep: { type: "integer", description: "The index (from 0) of the part this ticket keeps" },
        parts: {
          type: "array",
          description: "Two or more parts, or empty",
          items: {
            type: "object",
            properties: {
              title: { type: "string", description: "A short title, like an issue title" },
              body: { type: "string", description: "What the part covers and its acceptance criteria, in Markdown, enough to start from alone" },
              needsKept: { type: "boolean", description: "True when this part can't be built before the part this ticket keeps is merged; false for the kept part itself" },
            },
            required: ["title", "body", "needsKept"],
            additionalProperties: false,
          },
        },
      },
      required: ["reason", "keep", "parts"],
      additionalProperties: false,
    },
  },
  required: ["spec", "split"],
  additionalProperties: false,
};

/** Your answer to a proposed split, "Keep as one": the spec is written again for the whole request. */
export const KEEP_AS_ONE = "Keep this as one ticket: the person chose not to split it. Write the spec for the whole request, every part, and return `split` with no parts.";

export function specPrompt(task: string): string {
  return `You are in the SPEC phase: we agree on the requirements before anyone plans the implementation. You can read the code (to understand today's behavior) but not change it. A human reviews the spec, and only then is an implementation planned.

The spec is the complete answer to "what": every decision about behavior is made here, so later stages only decide how, and a smaller model can build from it. Write at the requirement level: what should be true and why, from the user's or product's point of view. Leave out how it's built (files, functions, libraries): the plan decides that after reading the code, and keeping it out lets the human approve requirements without reviewing design.

The request is the intent, usually a filled-in form: a section per answered field (for a feature: Problem, Proposed outcome, Affected users and systems, Constraints, Open questions; for a bug: what happens, what should happen, how to reproduce it). Keep within any constraints it states. Answer each of its open questions in the spec, asking the human when you can't; carry one into the spec's Open questions only if they leave it open.

Don't guess requirements: a guess here gets built exactly as guessed. If something is unclear or has real options (scope, edge cases, limits, behavior on errors), ask with AskUserQuestion before writing.

Too big for one ticket? Judge this before writing. Propose a split (\`split\`) when the request bundles independent deliverables: pieces that could each be built, reviewed and merged on their own and still be useful (for example "a CLI flag, a new tool, and a packaging change"), or when the spec would need more than about 12 acceptance criteria. A title or request that lists several things ("A, B and C") usually bundles several deliverables: propose a split unless they only work together. Don't split steps of one feature that only work together, a change and its tests, docs or migration, or a few related fixes in the same code.
When you split: \`parts\` lists every part (two or more), each with a title like an issue title and a body (what it covers and its acceptance criteria, in Markdown, enough to start a ticket from it alone). \`keep\` is the index (from 0) of the part this ticket keeps: usually the one to build first, or the one the others need. \`needsKept\` is true on a part that builds on the kept part, so it waits until that one is merged; false when it could start today. \`reason\` says why in one or two sentences. Write \`spec\` for the kept part only. The person decides: split, or keep it as one (then you are asked for the spec of the whole request).
No split: \`parts\` is empty, \`keep\` is 0 and \`reason\` is empty.

Return the spec as structured output: \`spec\`, Markdown with exactly these sections:

## Problem
Who has it, and why it matters. Two or three sentences.

## Requirements
Numbered (R1, R2, ...). Each one a behavior, not a design. Cover errors and edge cases, not only the usual path.

## Acceptance criteria
Numbered (AC1, AC2, ...). Each one checkable: given / when / then, or a concrete example. Together they prove the requirements. Each one checkable in the change itself, before it merges: never closing the linked issue (the pull request's "Closes" line does that when it merges) or anything else on GitHub.

## Non-goals
What this deliberately does not cover. Write "None" if there are none.

## Open questions
Only what the human chose to leave open, or couldn't answer. Write "None" if there are none.

Request:
${task}`;
}

/** What a planning run returns, as structured output: parsed by the SDK, not dug out of Markdown. */
export interface TaskItem {
  n: number;
  title: string;
  does: string;
  criteria: string[];
  checkCommand: string;
  /** The names of the tests (from Changes) this item's test step writes right before the item is built. */
  tests: string[];
}
export interface PlanOutput {
  plan: string;
  checkCommand: string;
  /** Why the plan can't be built from this branch as it is (wrong branch, access, a decision); empty when it can. */
  blocker: string;
  tasks: TaskItem[];
}
/** The plan's output schema: the plan, check command and task list, plus each feature's own part (its key, required). */
export function planSchema(extra: { key: string; schema: Record<string, unknown> }[] = []) {
  return {
    type: "object",
    properties: {
      plan: { type: "string", description: "The plan, in Markdown" },
      checkCommand: { type: "string", description: "One shell command that proves the work, or an empty string" },
      blocker: { type: "string", description: "Empty, or why the work can't be built from this branch as it is" },
      tasks: {
        type: "array",
        description: "The ordered task list: small items, each buildable in one run",
        items: {
          type: "object",
          properties: {
            n: { type: "integer", description: "The item's number, from 1" },
            title: { type: "string", description: "A short title" },
            does: { type: "string", description: "What it changes, pointing at the plan's Changes" },
            criteria: { type: "array", items: { type: "string" }, description: "The acceptance criteria (AC1, ...) it helps prove; empty without a spec" },
            checkCommand: { type: "string", description: "One command that proves this item" },
            tests: { type: "array", items: { type: "string" }, description: "The names of the tests (from Changes) this item's test step writes right before the item is built; empty when the item adds none" },
          },
          required: ["n", "title", "does", "criteria", "checkCommand", "tests"],
          additionalProperties: false,
        },
      },
      ...Object.fromEntries(extra.map((e) => [e.key, e.schema])),
    },
    required: ["plan", "checkCommand", "blocker", "tasks", ...extra.map((e) => e.key)],
    additionalProperties: false,
  };
}

/** What the check sandbox runs commands with on this OS. */
const CHECK_SHELL = process.platform === "win32" ? "cmd.exe" : "bash";

export function planPrompt(task: string, extra: { instructions: string }[] = [], decides = false): string {
  return `You are in the PLANNING phase. You can read the code but not change it, and a human reviews your plan before any code is written.

Investigate what the task needs, then return four things as structured output: \`plan\`, \`checkCommand\`, \`blocker\` and \`tasks\`.

The plan is the hand-off to the build, which may run on a smaller, cheaper model. Make every design decision here, so the builder only follows it: name the files, functions, types and test cases, and say how each one behaves. Leave nothing for the builder to choose.

\`plan\` is Markdown with exactly these sections:

## Goal
One or two sentences.

## Changes
Each file to change or add, in the order to change them, and what changes in it: functions, types or signatures by name, and what each does. Name each test to add and the case it covers. A separate test step writes the tests you name before the build, from the spec and this plan alone, and the lab checks that each one fails first: for each test, give its file, the case it covers and the acceptance criteria it proves.

## Verification
How we will know it works: tests to add or run, commands, what to look at. If there is an approved spec, say which test or check proves each acceptance criterion (AC1, AC2, ...).

## Risks and open questions
Anything the reviewer should decide or watch out for. Write "None" if there are none.
${decides ? `\n## Decided without you\nEach choice you made without asking, in one line. Write "none" if there are none.\n` : ""}
\`checkCommand\` is one ${CHECK_SHELL} command, run from the repository root, that proves the work: this repo's own tests, lint or build, including tests your plan adds. Find it in the build files, README or CI config; the repo may use any language or build tool. After the build, the server runs it automatically, in a sandbox that reaches only the internet hosts the user allowed (often none), with an empty private HOME: assume it can't install or download anything that isn't already there. Use an empty string if there is nothing meaningful to run, and say so in the plan. Don't write one-off inline scripts as the check.

\`tasks\` is the ordered task list: small items, each buildable in one run, each with its own \`checkCommand\` (one command, run the same way as the full check, that passes once that item is done). Each item has a number, a short title, what it changes (pointing at the plan's Changes) and the acceptance criteria it helps prove (\`criteria\`: AC1, AC2, ...; empty when there is no spec). Every acceptance criterion must be listed by some item. \`tests\` names the tests from Changes this item adds; in a build of three or more items, each item's tests are written and checked to fail right before that item is built. A small change gets one or two items.

\`blocker\` is an empty string, unless the work can't be built from this branch as it is: the code the task changes isn't here (it lives on another branch), or it needs access or a decision only the person has. Then say why in one or two sentences, and name the branch to start from if you know it. The person can't approve a blocked plan: they move the ticket to another branch, or answer, and you plan again. Don't ask to be moved to another branch, and don't plan around a blocker with a "blocked" task.

${decides ? `Nobody will answer questions while you plan. Where the task is unclear or has real options, take the choice most consistent with the request, the spec and the code, and list it under "Decided without you". Decide how to build it, not what to build.` : "If the task is ambiguous, ask with AskUserQuestion before planning."} Be concrete (names, not ideas) and short where the code makes the change obvious.
${extra.map((e) => `\n${e.instructions}\n`).join("")}
Task:
${task}`;
}

/** The task list as a Markdown numbered list. */
export function renderTasks(tasks: TaskItem[]): string {
  return tasks.map((t) => `${t.n}. **${t.title}**: ${t.does}${t.criteria.length ? ` (${t.criteria.join(", ")})` : ""} Check: ${t.checkCommand ? `\`${t.checkCommand}\`` : "none"}${t.tests?.length ? ` Tests: ${t.tests.join(", ")}.` : ""}`).join("\n");
}

export function revisePrompt(phase: "spec" | "plan", feedback: string): string {
  const what = phase === "spec" ? "spec" : "plan, check command and task list";
  return `The reviewer asked for changes to the ${phase}:

${feedback}

You are still in the ${phase} phase (read-only). Return the full revised ${what}, in the same structured format.`;
}

/** After the spec is approved, the same session plans its implementation. */
export function planFromSpecPrompt(note: string, extra: { instructions: string }[] = [], decides = false): string {
  const task = "Plan the implementation of the approved spec above. The requirements are settled; the plan says how. Cover every acceptance criterion.";
  return planPrompt(note ? `${task}\n\nNote from the reviewer:\n${note}` : task, extra, decides);
}

/** What the build starts from: it runs in a new session, so these are all it knows. No spec: the request instead. */
export interface Handoff {
  spec?: string;
  request: string;
  plan: string;
  tasks: TaskItem[];
  /** Your messages to the agent since the spec: decisions the spec doesn't have yet. */
  decisions: string[];
}

export function buildPrompt(note: string, checkCommand: string, h: Handoff, branch: string): string {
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
${decisionsBlock(h.decisions)}
${checks}

${safeNetworkHint(branch)}`;
  return note ? `${base}\n\nNote from the reviewer:\n${note}` : base;
}

/** One item's run (item-by-item build): a fresh session that knows only the documents, the list, the progress and its item. */
export function itemPrompt(h: Handoff, n: number, progress: string, opts: { continuing: boolean; note: string }, branch: string): string {
  const item = h.tasks.find((t) => t.n === n)!;
  const source = h.spec ? "spec" : "request";
  const checks = item.checkCommand
    ? `When you finish, the server runs this item's check (\`${item.checkCommand}\`) and sends you any failures. You don't need to run it yourself.`
    : "No check was agreed for this item.";
  const base = `Implement one item of this approved plan's task list, then summarize what you changed. The ${source}, the plan and the task list below are everything decided so far: follow the plan. Where it leaves something open, take the choice most consistent with the ${source} and the plan; nobody is there to ask. End your summary with a "Decided without you" section listing each such choice in one line (or "none"): it goes into the pull request.

<${source}>
${h.spec ?? h.request}
</${source}>

<plan>
${h.plan}
</plan>

<tasks>
${renderTasks(h.tasks)}
</tasks>
${decisionsBlock(h.decisions)}
<progress>
${progress}
</progress>

Do only item ${n}: ${item.title}. Earlier items are done and committed; don't redo them. Don't start later items.${opts.continuing ? " A previous run on this item stopped at its turn or budget limit; its uncommitted work is in the worktree. Continue it." : ""}

${checks}

${safeNetworkHint(branch)}`;
  return opts.note ? `${base}\n\nNote from the reviewer:\n${opts.note}` : base;
}

/** What a new session starts from: the approved spec (or the request when there was none) and the plan. */
export function handoff(store: Store, ticketId: string): Handoff {
  const items = store.listItems(ticketId);
  const doc = (kind: string) => items.findLast((i) => i.kind === kind)?.text;
  const tasks = items.findLast((i) => i.kind === "plan")?.meta.tasks;
  const since = items.findLastIndex((i) => i.kind === "spec");
  const decisions = items.slice(since + 1).filter((i) => i.kind === "user" && i.meta.message).map((i) => i.text);
  return { spec: doc("spec"), request: store.getTicket(ticketId)!.prompt, plan: doc("plan") ?? "", tasks: Array.isArray(tasks) ? (tasks as TaskItem[]) : [], decisions };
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
export function planCheckPrompt(spec: string, note: string, plan: string, checkCommand: string, tasks: TaskItem[] = [], extra: { checkInstructions?: string }[] = []): string {
  const more = extra.map((e) => e.checkInstructions?.trim()).filter(Boolean).map((s) => `\n\n${s}`).join("");
  const list = tasks.length >= 3
    ? `\n\n<tasks>\n${renderTasks(tasks)}\n</tasks>\n\nThe build works through this list one item at a time. Report as a problem every acceptance criterion that no item lists, and every item whose check command is empty (name the item). Mark a criterion \`covered: false\` when no item lists it.`
    : "";
  return `You are checking an implementation plan before it is built. You did not write it, and nobody will read it after you: if you pass it, it is built as is. You can read the repository; you can't change anything.

Go through every acceptance criterion in the spec (AC1, AC2, ...). A criterion is covered when the plan changes what it needs (files, functions) and names a test or check that would fail without the change. Read the code the plan names where you need to: a file, function or test it relies on that doesn't exist, or works differently than the plan assumes, is a problem.

Also report as problems: the plan contradicts the spec or does something it rules out (non-goals), leaves out a requirement, drops or weakens an existing test, or its check command wouldn't run the repository's tests (the build is judged by it). Report as a problem, naming the step, every step that acts outside the worktree: pushing a branch, opening a pull request, dispatching or re-running CI, posting on or closing an issue (the pull request's "Closes" line closes it on merge). The build can't do those without the person and stops there, so the person approves them now or the plan drops them. Don't report style, or choices the spec leaves open: those are the plan's to make.

The plan may end with a "Decided without you" section: choices the planner made without asking anyone. Judge each one. Report as a problem, quoting the decision, every one that contradicts the spec, contradicts the note the human approved the spec with, or settles what to build (behaviour, scope, a requirement) that the spec should have settled, rather than how to build it. A choice about how to build something the spec leaves open is the plan's to make: don't report it.

<spec>
${spec}
</spec>
${note ? `\nThe human approved the spec with this note, which binds the plan like the spec does:\n<note>\n${note}\n</note>\n` : ""}
<plan>
${plan}
</plan>

The check command the plan proposes: ${checkCommand ? `\`${checkCommand}\`` : "none"}${more}${list}`;
}

/** The plan check as Markdown: the card's text. */
export function renderPlanCheck(c: PlanCheckOutput): string {
  const rows = c.criteria.map((r) => `- ${r.covered ? "✓" : "✗"} **${r.id}**: ${r.how}`).join("\n");
  const problems = c.problems.length ? `\n\n### Problems\n\n${c.problems.map((p) => `- ${p}`).join("\n")}` : "";
  return `${c.summary}\n\n${rows || "(The spec has no acceptance criteria.)"}${problems}`;
}
