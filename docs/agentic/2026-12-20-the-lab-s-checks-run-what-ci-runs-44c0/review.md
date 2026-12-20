# Review: The lab's checks run what CI runs

| | |
|---|---|
| Ticket | `t-mxvzr5c4-44c0` |
| Rounds | 2 |

## Round 1: passed

2026-12-20 15:37:26 UTC · strong (high), opus

I found nothing blocking. The change follows the plan. A new `ci.ts` adds a CI-only plan output with planner and plan-check instructions. The checks feature registers it and receives `allowedDomains` from app.ts. `planCheckPrompt` appends each output's check instructions, `verification.md` gets a "CI only" section, the e2e fake model returns `ciOnly`, and the docs are updated. Every test the plan names is there and checks what the plan asks. AC1–AC5 and AC11–AC13 depend on how the model behaves, so they are covered only by tests on the instructions, as the plan intends.

### Acceptance criteria

- ✓ **AC1**: Depends on the model, as the plan says. `ciInstructions` tells the planner the lab's OS ("Checks run on Linux"), the matrix rule (each other OS is a "different OS" entry), every trigger, and to leave out setup steps (npm ci, sysctl, browser downloads, artifact uploads). Covered by the ciInstructions linux test and the gates CI-only test.
- ✓ **AC2**: `osName('darwin')` gives macOS, and the instructions say a job pinned to another OS is CI only. Covered by the 'ciInstructions: macOS and allowed hosts' test.
- ✓ **AC3**: `ciInstructions` says a step that references secrets is "needs secrets" and never goes in the check command. The linux test asserts "secrets".
- ✓ **AC4**: `lab()` puts the allowed hosts (or "Checks have no network") in the instructions, and the instructions say "network" must name the host. Covered by both ciInstructions tests.
- ✓ **AC5**: `ciInstructions` says setup steps go in neither `checkCommand` nor `ciOnly`. The test asserts "npm ci".
- ✓ **AC6**: `renderCiOnly` with `found: false` gives "No CI config found" (tested). `renderVerification` returns null when there are no checks and no steps (tested).
- ✓ **AC7**: gates/index.ts already adds each plan output's rendered Markdown to the plan text, which the card shows. The gates test asserts "### CI only" and windows-latest in the plan text, and the renderCiOnly test covers "None".
- ✓ **AC8**: The 'plan.md shows the CI-only list' test runs `renderDoc` and asserts "### CI only".
- ✓ **AC9**: `renderVerification` adds `## CI only` after the table and runs. Covered by the 'verification.md lists CI-only steps after the check runs' test.
- ✓ **AC10**: With no checks and some CI-only steps, `renderVerification` writes "No check ran for this ticket." and the section. Covered by the 'verification.md exists with only the CI-only list when no check ran' test.
- ✓ **AC11**: `ciCheckInstructions` item (a) ('neither the check command nor the "CI only" list') reaches the plan-check prompt through `planCheckPrompt(..., outputs)`. Tested in the planCheckPrompt and gates CI-only tests. Problems follow the existing flow.
- ✓ **AC12**: `ciCheckInstructions` item (b) covers a wrong "different OS" reason. The ciCheckInstructions test asserts "reason".
- ✓ **AC13**: `ciCheckInstructions` item (c) covers secrets in the check command. The test asserts "secrets".
- ✓ **AC14**: The schema requires `ciOnly`, so every revision returns it (the 'plan schema' test now expects ciOnly in `required`). The 'editing the check command at approval keeps the CI-only list' test confirms `meta.ciOnly` is unchanged and `checkCommand` is npx tsc.
- ✓ **AC15**: No code that runs checks changed. Existing tests change only where the plan schema gained `ciOnly` (the properties/required lists and the `planOutputs` count). `npm test` passes.

### Planned tests

- ✓ **ciInstructions: tells the planner the lab's OS, that it has no network, every trigger, and to skip setup and secrets**: checks.test.ts asserts Linux, no network, schedule, secrets, npm ci, different OS, &&
- ✓ **ciInstructions: macOS and allowed hosts**: checks.test.ts asserts macOS and registry.npmjs.org, and that "no network" is absent
- ✓ **ciCheckInstructions: flags missed steps, wrong reasons and secrets in the check command**: checks.test.ts asserts Linux, neither, reason, secrets
- ✓ **renderCiOnly: no CI config, none, and listed steps**: checks.test.ts covers all three outputs, including different OS, 'nightly, manual' and the `where`
- ✓ **parseCiOnly: tolerates junk**: checks.test.ts covers null → empty, a bad reason → other, and a step with no `step` being dropped
- ✓ **ciPlanOutput: key ciOnly, schema requires found and steps, render matches renderCiOnly**: checks.test.ts
- ✓ **verification.md lists CI-only steps after the check runs**: checks.test.ts asserts the table, ## CI only and both steps
- ✓ **verification.md exists with only the CI-only list when no check ran**: checks.test.ts asserts "No check ran", ## CI only and no table
- ✓ **verification.md is absent with no checks and no CI-only steps**: checks.test.ts: a plan with `found: false` and no checks gives null
- ✓ **verification.md uses the approved plan's CI-only list, not a pending revision's**: checks.test.ts
- ✓ **planCheckPrompt appends each plan output's check instructions**: gates.test.ts asserts "CI RULES" appears once and is absent when the argument is left out
- ✓ **the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check**: gates.test.ts asserts ### CI only and windows-latest in the text, `meta.ciOnly` equal to the input, and 'CI only' and 'neither' in prompts[2]. It uses the checks feature already in the harness instead of adding an extra feature, which checks the same things.
- ✓ **editing the check command at approval keeps the CI-only list**: gates.test.ts: `reviewPlan(..., "npx tsc")`; `ciOnly` unchanged and `checkCommand` is npx tsc
- ✓ **plan.md shows the CI-only list**: gates.test.ts: `renderDoc` output contains ### CI only

### Suggestions

- **`agentSandbox`'s doc comment now sits above the new fields, so it no longer documents `agentSandbox`** (`src/features/checks/index.ts`): The new `allowedDomains` and `platform` fields were inserted between the existing "The agent's Bash runs sandboxed…" JSDoc and `agentSandbox`. That comment is now left above `allowedDomains`'s own comment, and `agentSandbox` has no doc comment. Fix: move the two new fields (with their comments) above that JSDoc, or put the comment back directly above `agentSandbox`.
- **`parseCiOnly` treats a missing `found` as true** (`src/features/checks/ci.ts`): `found: o.found !== false` means an object with no `found` field reads as "CI config found". The plan doesn't say what to do here, and the schema requires `found`, so this is harmless. Still, for a parser meant to tolerate junk, `o.found === true` would be the safer default, in line with how a non-object gives `found: false`.

## Round 1: passed

2026-12-20 15:43:26 UTC · strong (high), opus

The change does what the plan describes. The checks feature adds a `ciOnly` plan output (schema, planner instructions, plan-check instructions and rendering). The plan text, plan.md and the plan-check prompt all carry it, and verification.md lists the CI-only steps whether or not a check ran. Every test the plan names is there and checks what the plan asks. AC1–AC5 and AC11–AC13 depend on the model's judgement, so the tests prove the instructions it gets, not its verdicts; the plan says so. The only finding is a misplaced doc comment.

### Acceptance criteria

- ✓ **AC1**: ci.ts ciInstructions: tells the planner the lab's OS (Linux), the matrix rule (other OS gives "different OS"), every trigger including schedule/manual, and that setup steps (npm ci, OS packages, sysctl, browser downloads, artifact uploads) are excluded; the check command must run every local step in CI order. Whether the planner gets AC1 right is model behaviour, as the plan states. Tested in the ciInstructions tests.
- ✓ **AC2**: ciInstructions("darwin", …) says "Checks run on macOS"; a job pinned to another OS is CI only. The checks feature defaults platform to process.platform. Tested in "ciInstructions: macOS and allowed hosts".
- ✓ **AC3**: ciInstructions: steps that reference secrets.* or credentials are "needs secrets" and never go in the check command. The schema's reason enum includes "needs secrets".
- ✓ **AC4**: The lab() line "Checks may reach: <domains>" (or "Checks have no network") plus the "network" reason naming the host. app.ts passes allowedDomains to checks().
- ✓ **AC5**: ciInstructions: setup steps go in neither `checkCommand` nor `ciOnly`. ciCheckInstructions: setup steps are not problems.
- ✓ **AC6**: renderCiOnly with found false gives "No CI config found…"; renderVerification returns null when there are no checks and no steps. Tested in the renderCiOnly test and "verification.md is absent…".
- ✓ **AC7**: The gates planning code appends each output's rendered Markdown to the plan text, which the plan card shows. renderCiOnly writes the "None: …" line for an empty list and step/where/triggers/reason/why for each entry. Tested in the gates test "the plan's CI-only list is shown in the plan text…".
- ✓ **AC8**: Gates test "plan.md shows the CI-only list": renderDoc output contains "### CI only" and windows-latest.
- ✓ **AC9**: renderVerification appends the "## CI only" section after the table and runs. Tested in "verification.md lists CI-only steps after the check runs".
- ✓ **AC10**: renderVerification writes "No check ran for this ticket." plus the CI-only section when there are no checks; the artifacts hook writes the file whenever the result isn't null. Tested in "verification.md exists with only the CI-only list when no check ran".
- ✓ **AC11**: ciCheckInstructions (a) is passed into planCheckPrompt through `outputs` (gates/index.ts line 82). Problems follow the existing plan-check flow.
- ✓ **AC12**: ciCheckInstructions (b): a "different OS" entry for a step that runs on <osName>.
- ✓ **AC13**: ciCheckInstructions (c): a check command that runs a step needing secrets or disallowed hosts.
- ✓ **AC14**: The schema requires ciOnly, so a revised plan returns it again. Test "editing the check command at approval keeps the CI-only list" checks that meta.ciOnly is unchanged and checkCommand is "npx tsc".
- ✓ **AC15**: No existing check, fix-round, blocked-host or task-list assertion changed. The only edits to existing tests extend the expected plan-schema keys and planOutputs count with the new ciOnly output.

### Planned tests

- ✓ **ciInstructions: tells the planner the lab's OS, that it has no network, every trigger, and to skip setup and secrets**: checks.test.ts: checks for Linux, no network, schedule, secrets, npm ci, different OS and &&.
- ✓ **ciInstructions: macOS and allowed hosts**: checks.test.ts: checks for macOS and "Checks may reach: registry.npmjs.org.", and that "no network" is absent.
- ✓ **ciCheckInstructions: flags missed steps, wrong reasons and secrets in the check command**: checks.test.ts: checks for Linux, neither, reason and secrets.
- ✓ **renderCiOnly: no CI config, none, and listed steps**: checks.test.ts: covers all three outputs, including different OS, "nightly, manual" and the where field.
- ✓ **parseCiOnly: tolerates junk**: checks.test.ts: null gives {found:false, steps:[]}; a bad reason becomes "other"; a step without `step` is dropped.
- ✓ **ciPlanOutput: key ciOnly, schema requires found and steps, render matches renderCiOnly**: checks.test.ts
- ✓ **verification.md lists CI-only steps after the check runs**: checks.test.ts: checks for the table, ## CI only and both steps.
- ✓ **verification.md exists with only the CI-only list when no check ran**: checks.test.ts: checks for "No check ran" and ## CI only, and that there is no table.
- ✓ **verification.md is absent with no checks and no CI-only steps**: checks.test.ts: returns null.
- ✓ **verification.md uses the approved plan's CI-only list, not a pending revision's**: checks.test.ts
- ✓ **planCheckPrompt appends each plan output's check instructions**: gates.test.ts: "CI RULES" appears exactly once, and is absent when the argument is left out.
- ✓ **the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check**: gates.test.ts: checks plan text for ### CI only and windows-latest, meta.ciOnly deepEqual to the input, and the plan-check prompt for "CI only" and "neither". The test relies on the checks feature that setup() already installs, rather than a separately added ciPlanOutput("linux", []) feature; it checks the same things.
- ✓ **editing the check command at approval keeps the CI-only list**: gates.test.ts: reviewPlan("t-1", true, "", "npx tsc"); checks that state is approved, ciOnly is unchanged and checkCommand is npx tsc.
- ✓ **plan.md shows the CI-only list**: gates.test.ts: renderDoc(…, "plan") contains ### CI only.

### Suggestions

- **New CheckSettings fields were inserted between agentSandbox and its doc comment** (`src/features/checks/index.ts`): The comment "The agent's Bash runs sandboxed, without asking…" now sits directly above the `allowedDomains` doc comment, and `agentSandbox` has no doc comment of its own. Fix: move the two new fields (with their comments) above that comment, so it sits on `agentSandbox` again.
