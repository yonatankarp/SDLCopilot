# Security review: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-mxzvf3ad-2096` |
| Rounds | 3 |

## Round 1: passed

2026-12-23 13:56:54 UTC · strong (high), opus

Safe to ship, security-wise. The new `withoutTools` hook in runner.ts (line 283) can only remove tools from a session's `tools` list. It never adds tools or allowedTools, and it doesn't touch the sandbox or canUseTool. The only feature that uses it is gates, which drops AskUserQuestion from plan-phase sessions, so plan runs get fewer tools than before. The rest of the change (the plannerAsks flag, the stricter default in runChoices, the plan's "Decided without you" text in the PR body) adds no new way for input to get in: the PR body already carried model-written build decisions, and it is still passed to gh as a single argument, not through a shell.

### Trigger

- public/js/features/gates.js: -// asking, and a command outside the sandbox is denied. Failures still stop for you; a GitHub PR merges when green.
- public/js/features/gates.js: -specFirst.after(el("label", { title: "Run the whole pipeline without stopping for your approval: the spec and plan are 
- src/features/ship/ship.ts: +  const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(text);
- src/features/ship/ship.ts: -    const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(it.text);
- test/features/gates/gates.test.ts: -import { planCheckPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: -import { EXPLAIN_NOTE, PLAN_TOOLS, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: +import { planCheckPrompt, planPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: +import { EXPLAIN_NOTE, PLAN_TOOLS, PLANNER_NOTE, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: -  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep", "AskUserQuestion"], "no Edit, Write or Bash while planning"
- test/features/gates/gates.test.ts: +  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep"], "no Edit, Write or Bash while planning, and the planner de
- reviewer: Changes which tools an agent session gets: a new SessionAdds.withoutTools hook in runner.ts that removes AskUserQuestion per phase.

No findings.

## Round 1: passed

2026-12-23 15:03:09 UTC · strong (high), opus

From a security view this change is safe to ship. The new `withoutTools` option in runner.ts can only take tools away from a session. It removes AskUserQuestion from plan-phase runs and cannot add tools, `allowedTools` entries, sandbox access or environment variables. The new per-ticket field is a plain boolean (stored as 0 or 1 through a parameterized query), and the pull request body now also includes the plan's "Decided without you" text. That text is agent output, like the build summaries that already went into the body, so this adds no new kind of input.

### Trigger

- public/js/features/gates.js: -// asking, and a command outside the sandbox is denied. Failures still stop for you; a GitHub PR merges when green.
- public/js/features/gates.js: -specFirst.after(el("label", { title: "Run the whole pipeline without stopping for your approval: the spec and plan are 
- src/features/ship/ship.ts: +  const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(text);
- src/features/ship/ship.ts: -    const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(it.text);
- test/features/gates/gates.test.ts: -import { planCheckPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: -import { EXPLAIN_NOTE, PLAN_TOOLS, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: +import { planCheckPrompt, planPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: +import { EXPLAIN_NOTE, PLAN_TOOLS, PLANNER_NOTE, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: -  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep", "AskUserQuestion"], "no Edit, Write or Bash while planning"
- test/features/gates/gates.test.ts: +  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep"], "no Edit, Write or Bash while planning, and the planner de
- reviewer: It changes which tools an agent session gets (the new SessionAdds.withoutTools filter in runner.ts), and the merged-in diff touches the runner's cancel path, the check sandbox's kill and the agent env for side calls.

No findings.

## Round 1: passed

2026-12-23 15:14:22 UTC · strong (high), opus

Nothing in this change looks exploitable, so it is safe to ship from a security view. The new `withoutTools` option in the runner (src/core/runner.ts:296,310) can only take tools out of what a phase already has; it adds no tools, permissions, sandbox settings or allow-rules. When "Planner decides" is off, the plan phase behaves exactly as it did before. The other changes are a migration, prompt text, a PR-body section filled from the approved plan's text (the build's text already went into the PR body), and a dialog layout change; none adds new reach for commands, files, the network or secrets.

### Trigger

- public/js/features/gates.js: -// asking, and a command outside the sandbox is denied. Failures still stop for you; a GitHub PR merges when green.
- public/js/features/gates.js: -specFirst.after(el("label", { title: "Run the whole pipeline without stopping for your approval: the spec and plan are 
- src/features/ship/ship.ts: +  const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(text);
- src/features/ship/ship.ts: -    const m = /(?:^|\n)#*\s*\**Decided without you\**:?\s*\n+([\s\S]*?)(?=\n#|(?![\s\S]))/i.exec(it.text);
- test/features/gates/gates.test.ts: -import { planCheckPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: -import { EXPLAIN_NOTE, PLAN_TOOLS, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: +import { planCheckPrompt, planPrompt, specPrompt } from "../../../src/features/gates/prompts.ts";
- test/features/gates/gates.test.ts: +import { EXPLAIN_NOTE, PLAN_TOOLS, PLANNER_NOTE, renderDoc } from "../../../src/features/gates/index.ts";
- test/features/gates/gates.test.ts: -  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep", "AskUserQuestion"], "no Edit, Write or Bash while planning"
- test/features/gates/gates.test.ts: +  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep"], "no Edit, Write or Bash while planning, and the planner de
- reviewer: It changes which tools an agent session gets (the runner's withoutTools filter). The merged CI work adds a workflow job with issues: write permission that runs gh.

No findings.
