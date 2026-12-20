# Plan: The lab's checks run what CI runs

| | |
|---|---|
| Ticket | `t-mxvzr5c4-44c0` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal

The planner reads the repo's CI config and proposes a check command that runs every CI verification step that can run on the lab's machine. It also returns a structured "CI only" list of the steps it can't run, with the trigger and reason for each. That list appears in the plan text (the plan review card and plan.md) and in verification.md, and the plan check enforces it.

## Changes

The CI-only list is a new **plan output** (`PlanOutputDef`, the mechanism the visual check already uses) owned by the checks feature. Gates already adds a plan output's schema to the plan schema, its instructions to the plan prompt, and its rendered Markdown to the plan text. So the plan card, plan.md and the plan check all see it without UI changes, and the raw value is kept in the plan item's `meta.ciOnly`.

1. **`src/core/feature.ts`**: add an optional field `checkInstructions?: string` to `PlanOutputDef`, with the doc comment "What the plan check is told to verify about this output". Visual doesn't set it.

2. **`src/features/checks/ci.ts`** (new):
   - Types:
     - `CiReason = "different OS" | "needs secrets" | "network" | "needs root" | "other"`
     - `CiOnlyStep { step: string; where: string; triggers: string[]; reason: CiReason; why: string }`
     - `CiOnly { found: boolean; steps: CiOnlyStep[] }`
   - `CI_ONLY_SCHEMA`: an object with required `found` (boolean, "Whether the repo has any CI configuration") and `steps` (array, `additionalProperties: false`), each step with required:
     - `step` ("What it runs, e.g. `npm run e2e`");
     - `where` ("Workflow and job, with the matrix entry, e.g. `test.yml / test (macos-latest)`");
     - `triggers` (string[], "What runs it: pull request, push, nightly, manual");
     - `reason` (enum of the five `CiReason` values);
     - `why` ("A short explanation, e.g. the host it needs").
   - `osName(platform: NodeJS.Platform): string`: `linux` gives "Linux", `darwin` gives "macOS", `win32` gives "Windows", anything else is returned as is.
   - `parseCiOnly(v: unknown): CiOnly`: tolerant parsing. A non-object gives `{ found: false, steps: [] }`. Only steps whose `step` is a string are kept. Missing string fields become `""`, a missing `triggers` becomes `[]`, and an unknown `reason` becomes `"other"`.
   - `renderCiOnly(c: CiOnly): string`: Markdown starting with `### CI only`, then one of:
     - `found === false`: "No CI config found: the check command comes from the build files or README."
     - no steps: "None: the check command covers every CI verification step."
     - otherwise one line per step: `` - `<step>` (<where>; <triggers joined ", " or "any trigger">): <reason>, <why> ``.

     Step text goes through `tableCell`-like escaping only for backticks (replace `` ` `` with `'`).
   - `ciInstructions(platform: NodeJS.Platform, allowedDomains: string[]): string`: what the planner is told. It must state:
     - Read every CI config in the repo (`.github/workflows/*`, `.gitlab-ci.yml`, `.circleci/config.yml`, others): every workflow, job and matrix entry, whatever the trigger (pull request, push, schedule, manual).
     - Split the steps into setup steps and verification steps. Setup steps are checkout, toolchain setup, dependency installs, OS packages, browser downloads, system settings (sysctl), caches and artifact uploads. Verification steps are tests, type-check, lint, build and e2e. Setup steps go in neither `checkCommand` nor `ciOnly`.
     - "Checks run on `<osName>`." A step on a matrix of operating systems runs once here, and each other OS is a `ciOnly` entry with reason "different OS". A job pinned to another OS is CI only.
     - "Checks may reach: `<domains joined ", ">`", or "Checks have no network" when the list is empty. A step needing other hosts is "network", naming the host.
     - Steps referencing secrets or tokens (`secrets.*`, credentials) are "needs secrets" and are never put in the check command. Steps needing root or system changes are "needs root". Any other reason is "other", with a stated reason.
     - `checkCommand` runs every verification step that can run here, in CI order, joined with `&&`.
     - With no CI config, set `found: false` and `steps: []`, and say in the plan that no CI config was found. If no CI step can run here, say why in the plan.
   - `ciCheckInstructions(platform, allowedDomains): string`: what the plan check is told, with the same OS and hosts line. Read the repo's CI config and report as a problem, naming the step:
     - (a) a CI verification step that could run here but is in neither the check command nor the plan's "CI only" list;
     - (b) a "CI only" entry whose reason doesn't hold, e.g. "different OS" for a step that runs on `<osName>`;
     - (c) a check command that runs a step needing secrets, or hosts outside the allowed list.
     - Setup steps are not problems.
   - `ciPlanOutput(platform: NodeJS.Platform, allowedDomains: string[]): PlanOutputDef` returns:
     - `key: "ciOnly"`
     - `schema: CI_ONLY_SCHEMA`
     - `instructions: ciInstructions(...)`
     - `checkInstructions: ciCheckInstructions(...)`
     - `render: (v) => renderCiOnly(parseCiOnly(v))`

3. **`src/features/checks/index.ts`**:
   - `CheckSettings` gets `allowedDomains?: string[]` (default `[]`) and `platform?: NodeJS.Platform` (default `process.platform`). They are destructured in `checks`.
   - The returned feature gets `planOutput: ciPlanOutput(platform, allowedDomains)`.
   - `renderVerification(t, items)`:
     1. Find `approved = items.findLast((i) => i.kind === "plan" && i.meta.state === "approved")` and `ci = parseCiOnly(approved?.meta.ciOnly)`.
     2. If there are no checks and `ci.steps` is empty, return `null`, as today.
     3. If there are no checks, output `# Verification: <title>`, the line "No check ran for this ticket.", then the CI-only section.
     4. Otherwise output today's table and runs, then, if `ci.steps.length`, a blank line and the CI-only section.
     5. The CI-only section is `## CI only`, the line "Steps CI runs that the lab's checks can't:", then the same step lines `renderCiOnly` writes. Factor the step-line formatting into an exported `ciStepLines(steps): string[]` in ci.ts, used by both.

4. **`src/app.ts`**: pass `allowedDomains` (already computed at line 121) to `checks({ ..., allowedDomains })`.

5. **`src/features/gates/prompts.ts`**: `planCheckPrompt` gets a 6th parameter `extra: { checkInstructions?: string }[] = []`. It appends each non-empty `checkInstructions` after the "The check command the plan proposes" line, separated by blank lines.

6. **`src/features/gates/index.ts`**: at the `enqueue(... planCheckPrompt(spec.text, spec.note, text, checkCommand, tasks) ...)` call, pass `core.planOutputs()` as the 6th argument. Nothing else changes: the rendered CI-only section is already part of `text`, and an edited check command at approval leaves `meta.ciOnly` untouched (R13).

7. **`test/e2e/fake-model.ts`** (line 45): add `ciOnly: { found: true, steps: [] }` to the fake plan output. The plan schema now requires it (CLAUDE.md E2E rule).

8. **Docs**:
   - `docs/guide/checks.md`: a "What CI runs" paragraph. The plan reads the CI config, the check runs the CI verification steps that can run locally, the others are listed as "CI only" with a reason in the plan and in verification.md, and setup steps are not listed.
   - `docs/guide/gates.md` Plan bullet: one sentence that the plan shows the CI-only list and the plan check flags CI steps missed by both.

**Tests to add**

`test/features/checks/checks.test.ts`, importing from `../../../src/features/checks/ci.ts` and `renderVerification` from index.ts:
- "ciInstructions: tells the planner the lab's OS, that it has no network, every trigger, and to skip setup and secrets": `ciInstructions("linux", [])` contains "Linux", "no network", "schedule", "secrets", "npm ci" or "dependency installs", "different OS", "&&".
- "ciInstructions: macOS and allowed hosts": `ciInstructions("darwin", ["registry.npmjs.org"])` contains "macOS" and "registry.npmjs.org", and not "no network".
- "ciCheckInstructions: flags missed steps, wrong reasons and secrets in the check command": `ciCheckInstructions("linux", [])` contains "Linux", "neither", "reason", "secrets".
- "renderCiOnly: no CI config, none, and listed steps": checks the three outputs, including a step line with "different OS", "nightly, manual" and the `where`.
- "parseCiOnly: tolerates junk": `null` gives `{found:false,steps:[]}`, a step with a bad reason gets "other", and a step without `step` is dropped.
- "ciPlanOutput: key ciOnly, schema requires found and steps, render matches renderCiOnly".
- "verification.md lists CI-only steps after the check runs": one check item plus an approved plan item with `meta.ciOnly` holding two steps. The output has the table, `## CI only` and both steps.
- "verification.md exists with only the CI-only list when no check ran": an approved plan with ciOnly steps and no check items. The output has "No check ran" and `## CI only`.
- "verification.md is absent with no checks and no CI-only steps": a plan with `{found:false,steps:[]}` and no checks gives `null`.
- "verification.md uses the approved plan's CI-only list, not a pending revision's".

`test/features/gates/gates.test.ts`:
- "planCheckPrompt appends each plan output's check instructions": `planCheckPrompt(spec, "", plan, "npm test", [], [{ checkInstructions: "CI RULES" }, {}])` contains "CI RULES" once, and the existing call without the argument doesn't.
- "the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check". Use the same harness as "planning returns structured output: the plan and a proposed check command", with an extra feature whose `planOutput` is `ciPlanOutput("linux", [])`. Wire it the way the existing visual plan-output tests do; see test/features/visual for how a planOutput feature is installed. Return structured output with `ciOnly: { found: true, steps: [{ step: "npm test", where: "test.yml / test (windows-latest)", triggers: ["nightly"], reason: "different OS", why: "Windows runner" }] }` and an approved spec. Check that:
  - the plan item's text contains "### CI only" and "windows-latest";
  - `meta.ciOnly` equals the input;
  - the enqueued plan-check prompt contains "CI only" and the check instructions' "neither".
- "editing the check command at approval keeps the CI-only list": same setup without a spec, `reviewPlan(id, true, "", "npx tsc")`. The approved plan's `meta.ciOnly` is unchanged and `meta.checkCommand` is "npx tsc".
- "plan.md shows the CI-only list": `renderDoc` of a plan item whose text came from the plan plus `renderCiOnly(...)` contains "### CI only".

## Verification

Full check: `npx tsc && npm test`.

The e2e job (`npm run e2e`) is CI only for this lab: CI runs it on Linux only, while this lab runs on macOS, and it needs Playwright's downloaded browser. The macOS and Windows test-job runs (nightly / manual) are CI only for the same reason, different OS.

How each acceptance criterion is proved:
- **AC1–AC5** depend on the model's judgement. The tests prove the planner is given what decides them: the lab's OS (Linux in AC1, macOS in AC2), the matrix rule, every trigger, secrets, the allowed hosts, and the setup-step exclusion. Covered by the `ciInstructions` tests (both), the `ciPlanOutput` test, and the gates "CI-only list is shown in the plan text…" test.
- **AC6**: the `renderCiOnly` test ("No CI config found") and the "verification.md is absent…" test.
- **AC7**: the gates test showing the section in the plan item's text, which the plan review card renders directly above the task list and the Checks field. Plus the `renderCiOnly` "None" case.
- **AC8**: the "plan.md shows the CI-only list" test.
- **AC9**: the "verification.md lists CI-only steps after the check runs" test.
- **AC10**: the "verification.md exists with only the CI-only list when no check ran" test.
- **AC11–AC13**: the `ciCheckInstructions` test and the `planCheckPrompt` test. The plan check is told to flag missed steps, wrong reasons and secrets. Its problems then follow the existing flow (R15), already covered by the gates and auto-approve tests.
- **AC14**: the "editing the check command at approval keeps the CI-only list" test. A revision returns ciOnly again because the plan schema requires it (`ciPlanOutput` test).
- **AC15**: the whole existing suite passes unchanged under `npm test`.

## Risks and open questions

- Whether the planner and the plan check classify steps correctly is model behaviour. Tests can only prove the instructions, not the verdicts.
- The CI-only list appears in the plan text above the Checks field, not as a separate widget, so no frontend change is needed. If you want it inside the Checks label itself, that's a small `public/js/features/gates.js` change.
- Old plan items have no `meta.ciOnly`. `parseCiOnly` turns that into an empty list, so verification.md for old tickets is unchanged.

## Visual check

Skipped: No UI file changes: the CI-only list is shown as part of the plan text the existing plan card already renders, and seeing a plan review needs a model run to reach that state.

## Task list

1. **CI-only plan output in the checks feature**: Changes 1-4: PlanOutputDef.checkInstructions, new src/features/checks/ci.ts (types, schema, parse/render, instructions, ciPlanOutput, ciStepLines), checks feature planOutput + allowedDomains/platform settings, app.ts passes allowedDomains; ci tests in checks.test.ts (AC1, AC2, AC3, AC4, AC5, AC6, AC7) Check: `npx tsc && node --test test/features/checks/checks.test.ts`
2. **verification.md lists CI-only steps**: Change 3 (renderVerification): CI-only section after the runs, a file with only that section when no check ran, null when neither; the four verification.md tests (AC6, AC9, AC10) Check: `npx tsc && node --test test/features/checks/checks.test.ts`
3. **Plan check enforces CI coverage; plan text and plan.md show it**: Changes 5-6: planCheckPrompt takes plan outputs' checkInstructions, gates passes core.planOutputs(); gates tests for the prompt, the plan text/meta/plan check, editing the command, and plan.md (AC7, AC8, AC11, AC12, AC13, AC14) Check: `npx tsc && node --test test/features/gates/gates.test.ts`
4. **E2E fake model and docs**: Changes 7-8: fake-model plan output gains ciOnly; checks.md and gates.md describe the CI-only list; full suite (AC15) Check: `npx tsc && npm test`

## Plan check: handed to you

The plan can't be built as written. Adding `planOutput` to the checks feature makes an existing gates test fail: `makeLab` always installs checks. The plan says the existing suite passes unchanged and doesn't deal with this. Most criteria have a named test or check. AC1–AC5 and AC11–AC13 are proved only through the wording of the model's instructions.

- ✓ **AC1**: Task 1: ciInstructions tells the planner the lab's OS (Linux), the matrix rule, every trigger (including schedule and manual) and that setup steps are excluded. Tested by the 'ciInstructions: tells the planner the lab's OS…' test and the ciPlanOutput test. The planner's actual choices are left to the model, as the spec allows (R1: the planner does the reading). No test runs against the real test.yml.
- ✓ **AC2**: Task 1: the 'ciInstructions: macOS and allowed hosts' test checks that the instructions say macOS when platform is darwin. The checks feature defaults to process.platform.
- ✓ **AC3**: Task 1: ciInstructions says steps that reference secrets get the reason 'needs secrets' and never go in the check command. The test asserts the text contains 'secrets'.
- ✓ **AC4**: Task 1: ciInstructions lists the allowed hosts, or says there is no network when the list is empty, and tells the planner to name the host for the 'network' reason. app.ts passes allowedDomains (step 4). Covered by both ciInstructions tests.
- ✓ **AC5**: Task 1: ciInstructions lists the setup steps and says they go in neither checkCommand nor ciOnly. The test asserts 'npm ci' or 'dependency installs'.
- ✓ **AC6**: Tasks 1 and 2: renderCiOnly writes 'No CI config found' when found is false (renderCiOnly test). The 'verification.md is absent with no checks and no CI-only steps' test covers the empty case.
- ✓ **AC7**: Tasks 1 and 3: the CI-only section is rendered into the plan text, which the plan card shows. A gates test checks that the plan item's text contains '### CI only' and the step. The renderCiOnly test checks the 'None' line.
- ✓ **AC8**: Task 3: the 'plan.md shows the CI-only list' test calls renderDoc on a plan item whose text includes the rendered CI-only section.
- ✓ **AC9**: Task 2: renderVerification adds the CI-only section after the runs. Tested by 'verification.md lists CI-only steps after the check runs'.
- ✓ **AC10**: Task 2: when no check ran, renderVerification returns the title, 'No check ran' and the CI-only section. Tested by 'verification.md exists with only the CI-only list when no check ran'.
- ✓ **AC11**: Task 3: planCheckPrompt adds ciCheckInstructions, which ask the plan check to report steps in neither the check command nor the CI-only list, and gates passes core.planOutputs(). Tested by the planCheckPrompt and ciCheckInstructions tests and the gates plan-check-prompt test. Not auto-starting the build relies on the existing plan-check flow.
- ✓ **AC12**: Task 3: ciCheckInstructions item (b), wrong reason. The ciCheckInstructions test asserts the text contains 'reason'.
- ✓ **AC13**: Task 3: ciCheckInstructions item (c), secrets in the check command. The ciCheckInstructions test asserts the text contains 'secrets'.
- ✓ **AC14**: Task 3: the 'editing the check command at approval keeps the CI-only list' test covers the edit. A revision returns ciOnly again because the plan schema requires it (ciPlanOutput test).
- ✓ **AC15**: Task 4 runs the full `npx tsc && npm test`. But this suite won't pass unchanged: see problems.

### Problems

- Step 3 (checks feature gets planOutput) breaks an existing test, and the plan doesn't account for it. test/lab.ts makeLab always installs checks(), so after the change every lab has the ciOnly plan output. In test/features/gates/gates.test.ts, 'plan schema and prompt include feature outputs' asserts `lab.core.planOutputs().length === 1` (line 297). It also asserts the schema properties and required list are exactly ["plan","checkCommand","tasks","visual"] (lines 302–303). These checks will fail: there will be 2 outputs, and ciOnly will come before visual. The plan says the existing suite passes unchanged (AC15). Changing the test would weaken it, which CLAUDE.md forbids. The plan needs a way to keep this test valid, for example a setting so makeLab's checks has no planOutput, or wiring ciOnly so the test still holds.
- The new gates test ('the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check') adds an extra feature whose planOutput is ciPlanOutput("linux", []). makeLab already installs checks, which after step 3 provides a ciOnly output itself. The lab would then have two plan outputs with key 'ciOnly'. That repeats 'ciOnly' in the schema's required list, renders the section twice, and adds the check instructions twice. Also, the built-in one uses process.platform, not the test's "linux". The test should use the checks feature's own output, or say how it avoids the duplicate.
