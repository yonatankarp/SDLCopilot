# Plan: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-mxzvf3ad-2096` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Add a per-ticket setting, "Planner decides", that is on by default. While it is on, the plan phase can't ask questions: the planner decides and lists each choice under "Decided without you" in the plan. The plan check judges those choices, and the PR body shows them in a "Plan" group next to the build's "Build" group. The new-ticket dialog groups its three settings into one "How this ticket runs" section.

## Changes

### 1. `src/core/store.ts`: store the setting
- `Ticket`: add `plannerAsks?: boolean`, with the doc comment "Made with "Planner decides" off: the plan phase may ask you questions. Off (the default): the planner decides."
  - The setting is stored inverted, so tickets from before the change (column default 0) count as "Planner decides" on (R2).
- `MIGRATIONS`: append migration 10: `ALTER TABLE tickets ADD COLUMN planner_asks INTEGER NOT NULL DEFAULT 0;`, with the comment "10. The plan phase may ask (Planner decides off), chosen per ticket when it's made. Older ones: it decides."
- `toTicket`: add `plannerAsks: !!r.planner_asks`.
- `createTicket`: add the `planner_asks` column and a 16th `?`, with the value `t.plannerAsks ? 1 : 0`.

### 2. `src/features/tickets/index.ts`: set it at creation
- Export `runChoices(body: Record<string, unknown>): { autoApprove: boolean; plannerAsks: boolean }`. It returns:
  - `autoApprove = body.autoApprove === true`;
  - `plannerAsks = !autoApprove && body.plannerDecides === false`.
  - A missing field (the API, issue auto-start) means on, and so does Auto-approve.
- `openTicket` draft: replace the `autoApprove: body.autoApprove === true` line with `...runChoices(body)`.

### 3. `src/features/gates/index.ts`: split parts inherit the setting
In `decideSplit`, the `start({...})` call adds `plannerDecides: !t.plannerAsks` next to `autoApprove: t.autoApprove`.

### 4. `src/core/feature.ts` and `src/core/runner.ts`: a session can drop a tool
- `SessionAdds`: add `withoutTools?: string[]`, with the doc comment "Tools taken out of the phase's own for this session (gates: AskUserQuestion when the planner decides)."
- `runner.ts`, in the `query` options: compute `const dropped = new Set(adds.flatMap((a) => a.withoutTools ?? []));`. The tools filter becomes `.filter((t) => !(ticket.autoApprove && t === "AskUserQuestion") && !dropped.has(t))`.

### 5. `src/features/gates/index.ts` and `prompts.ts`: the planner decides
- `index.ts`: export `PLANNER_NOTE`:

  > Nobody will answer questions while you plan this ticket: the person chose to let the planner decide. Where something is unclear or has real options, take the choice most consistent with the request, the spec and the code, and end the plan with a "Decided without you" section listing each such choice in one line (or "none"). The spec settles what to build: decide only how to build it. A decision about behaviour or scope that the spec should have made is reported by the plan check as a problem.

- `index.ts`: `session` becomes:

  ```ts
  session: (r) => {
    if (r.ticket.autoApprove) return r.phase.name === "spec" || r.phase.name === "plan" ? { instructions: AUTO_NOTE } : undefined;
    if (r.phase.name === "plan" && !r.ticket.plannerAsks) return { instructions: `${EXPLAIN_NOTE}\n\n${PLANNER_NOTE}`, withoutTools: ["AskUserQuestion"] };
    return { instructions: EXPLAIN_NOTE };
  }
  ```

  It applies to every plan-phase run: the first plan, the plan after spec approval, revisions, and your messages. The spec phase is untouched (R10).
- `prompts.ts`: `planPrompt(task, extra = [], decides = false)`. When `decides` is true:
  - The sections list gets one more after "## Risks and open questions": `## Decided without you\nEach choice you made without asking, in one line. Write "none" if there are none.`
  - The line "If the task is ambiguous, ask with AskUserQuestion before planning." is replaced by: `Nobody will answer questions while you plan. Where the task is unclear or has real options, take the choice most consistent with the request, the spec and the code, and list it under "Decided without you". Decide how to build it, not what to build.`
  - "Be concrete (names, not ideas) and short where the code makes the change obvious." stays in both cases.
  - When `decides` is false, the text is exactly today's.
- `prompts.ts`: `planFromSpecPrompt(note, extra = [], decides = false)` passes `decides` on to `planPrompt`.
- `index.ts` callers:
  - `begin: (ticket, { prompt, body }) => ... planPrompt(prompt, core.planOutputs(), !ticket.plannerAsks)`. Rename `_ticket` to `ticket`.
  - In `decide` (spec branch): `planFromSpecPrompt(feedback, core.planOutputs(), !t!.plannerAsks)`.
- `PLAN_TOOLS` keeps AskUserQuestion (the spec still asks). Update its comment: "the plan phase drops AskUserQuestion when the planner decides (session)."

### 6. `src/features/gates/prompts.ts`: the plan check judges the decisions
`planCheckPrompt`: after the "Also report as problems: …" paragraph, add this paragraph:

> The plan may end with a "Decided without you" section: choices the planner made without asking anyone. Judge each one. Report as a problem, quoting the decision, every one that contradicts the spec, contradicts the note the human approved the spec with, or settles what to build (behaviour, scope, a requirement) that the spec should have settled, rather than how to build it. A choice about how to build something the spec leaves open is the plan's to make: don't report it.

Nothing else changes: problems already make `passed` false (R11). The plan card and plan.md already show the plan text, which now contains the section (R12).

### 7. `src/features/ship/ship.ts` and `src/features/ship/index.ts`: two groups in the PR body
- Add a private `sectionOf(text: string): string | undefined`. It runs the existing "Decided without you" regex and returns the trimmed body, or `undefined` when the body is empty or matches `/^[-*\s]*none\.?$/i`.
- `decisions(items)` keeps its signature and behaviour (the existing tests stay), now using `sectionOf`.
- Export `planDecisions(items: { kind: string; text: string; meta?: Record<string, unknown> }[]): string`. It looks at the last `plan` item only, and only if its `meta.state === "approved"`, and returns `sectionOf(text) ?? ""`.
- Export `decidedSection(items)` with the same item type. It builds:
  - `plan = planDecisions(items)`;
  - `build = decisions(items.slice(items.findLastIndex((i) => i.kind === "plan") + 1))`, so a planning run's own assistant text is never counted as the build's. Then, if `build === plan`, `build` becomes `""`.

  It returns the non-empty groups joined by `\n\n`: `### Plan\n\n${plan}` and `### Build\n\n${build}`, or `""` if both are empty.
- `prBody`: use `const decided = decidedSection(store.listItems(t.id));`. The `## Decided without you\n\n${decided}` wrapper stays.
- `ship/index.ts`: the `decided:` field uses `decidedSection` (import it in place of `decisions`). The PR screens in `public/js/features/ship.js` render it under their "Decided without you" heading unchanged.

### 8. The new-ticket dialog and the ticket head
- `public/js/features/gates.js`:
  - Replace the two footer checkboxes (lines 10–18) with a section built by `runSetting(name, label, meaning, on)`. It returns `{ row, box }`:
    - `row` is `div.run-setting` holding a `div.run-setting-text` (a `label` with `htmlFor = "run-" + name` and the label text, then `p.muted` with id `run-${name}-note` and the meaning), followed by the box.
    - `box` is `input[type=checkbox]` with `id: "run-" + name`, `name`, `role: "switch"`, `className: "switch"`, `checked: on` and `defaultChecked: on`, and `box.setAttribute("aria-describedby", "run-" + name + "-note")`.
  - The section is `el("section", { className: "run-settings" }, el("h3", { id: "run-settings-heading" }, "How this ticket runs"), el("p", { className: "muted" }, "What stops for you, and what the agent decides on its own."), ...rows)`, with `aria-labelledby="run-settings-heading"` set by `setAttribute`. Insert it with `$("new").querySelector(".dialog-foot").before(section)`.
  - The rows, in order:
    - `specFirst`, "Spec first", "You agree on what and why before the plan. Turn off for small fixes.", on;
    - `plannerDecides`, "Planner decides", "The planner doesn't stop to ask: it decides, and lists its choices in the plan.", on;
    - `autoApprove`, "Auto-approve", "Nothing stops for you: the spec and plan are approved for you, and the agent never asks.", off.
  - Planner decides gets one more element in its text div: `p.run-setting-lock` with the text "Auto-approve: nobody is asked", `hidden: true`.
  - Lock: `let before = planner.checked;`. Add a `lock()` function, called on the auto box's `change`:
    - Auto-approve on: if the planner box isn't disabled, set `before = planner.checked`; then set `planner.checked = true`, `planner.disabled = true` and `lockNote.hidden = false`.
    - Auto-approve off: if the planner box is disabled, set `planner.checked = before`; then set `planner.disabled = false` and `lockNote.hidden = true`.
  - Reset: `$("new").addEventListener("reset", () => setTimeout(() => { planner.disabled = false; planner.checked = planner.defaultChecked; before = planner.checked; lockNote.hidden = true; }))`.
  - `registerHead` returns both pills: the existing Auto-approve pill when `t.autoApprove`, plus `el("span", { className: "pill tone-neutral", title: "The planner may stop to ask you questions on this ticket" }, "Planner asks")` when `t.plannerAsks`.
- `public/js/features/tickets/forms.js` `options`: the selector becomes `#new .run-settings input[type=checkbox]`, which reads `checked`, so a disabled, locked box sends `true`. Update its comment to "the run settings (gates: Spec first, Planner decides, Auto-approve)".
- `public/css/core/settings.css` lines 89–94: change each `#settings .switch` selector to `:is(#settings, .run-settings) .switch`. The same rules apply, and the reduced-motion line changes too.
- `public/css/features/gates.css`: add:
  - `.run-settings { display: flex; flex-direction: column; padding-top: var(--space-3); border-top: .5px solid var(--separator); }`
  - `.run-settings h3 { margin: 0; }`
  - `.run-settings > p.muted { margin: 2px 0 var(--space-2); font-size: var(--text-sm); }`
  - `.run-setting { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-2) var(--space-4); align-items: center; padding: var(--space-2) 0; }`
  - `.run-setting + .run-setting { border-top: .5px solid var(--separator); }`
  - `.run-setting label { font-weight: 600; }`
  - `.run-setting p { margin: 2px 0 0; font-size: var(--text-sm); }`
  - `.run-setting-lock { color: var(--label-2); }`
  - `.run-setting .switch:disabled { opacity: .55; cursor: not-allowed; }`
- `public/css/features/tickets.css` line 9: the comment becomes "Create ticket alone on the right: the main action."

### 9. E2E fakes (CLAUDE.md E2E rule)
- `test/e2e/serve.ts` line 86: the fake plan becomes `"## Steps\n1. Use + in add().\n\n## Decided without you\n\n- Kept add() in math.js."`.
- `test/e2e/fake-model.ts` line 45: the plan string gets the same `\n\n## Decided without you\n\n- Kept add() in math.js.` suffix.

### 10. Docs
- `docs/design-notes/steps/09-autonomy.md`:
  - In "The build decides, and says so", add a subsection "### The planner decides too". It says:
    - each ticket has "Planner decides", on by default (the dialog, API calls without the field, issue tickets; split parts inherit; older tickets count as on);
    - while it is on, the plan phase loses AskUserQuestion and ends the plan with "Decided without you";
    - the plan check reports a decision that contradicts the spec or your note, or that settles what to build;
    - the PR body groups the decisions under Plan and Build;
    - the dialog groups Spec first, Planner decides and Auto-approve under "How this ticket runs";
    - Auto-approve locks Planner decides on;
    - a "Planner asks" pill marks a ticket made with it off.
  - "Still waiting for you": replace the bullet "**A question while planning.** The plan phase still has AskUserQuestion…" with "**A question while planning**, only on a ticket made with "Planner decides" off."
- `README.md`: only if it describes the dialog's Spec first / Auto-approve boxes, add Planner decides next to them in the same style. Otherwise, no README change.

### 11. Tests (in the existing files; shared helpers in `test/lab.ts`)
- `test/lab.ts`:
  - `setup` gets the option `plannerAsks = false`, copied into the test ticket.
  - `planResult(checkCommand, tasks = [], blocker = "", plan = PLAN)` uses `plan` as the plan text.
  - `planCheck(covered, problems: string[] = [])` puts `problems` in its output.
- `test/features/gates/gates.test.ts`:
  - Edit "plan phase: read-only tools…": the default ticket's `calls[0].tools` equals `["Read", "Glob", "Grep"]`, and `systemPrompt` includes `PLANNER_NOTE`. This is the new default, required by the spec.
  - Edit "requesting changes re-runs planning…": `calls[1].tools` equals `["Read", "Glob", "Grep"]` (a revision after you send the plan back).
  - Edit "Split with no GitHub issue…": the asserted tuple adds `b.plannerDecides`, which is `true`. Then add a second test, "a split part keeps its parent's Planner decides off", using `setup(..., "spec", { start, plannerAsks: true })` and asserting each started body has `plannerDecides === false`.
  - Edit "spec first: …": `prompts[2]` matches `/## Decided without you/` and `/Nobody will answer questions while you plan/`, and doesn't match `/AskUserQuestion/`. `calls[2].tools` excludes AskUserQuestion.
  - New "who may ask: the spec always, the plan only with Planner decides off". It loops over `plannerAsks` in `[false, true]`, with spec-first runs (spec, then plan, then `planCheck(true)`, then build):
    - `calls[0].tools` includes AskUserQuestion in both cases;
    - `calls[1].tools` includes it iff `plannerAsks`;
    - `calls[1].systemPrompt` includes `PLANNER_NOTE` iff `!plannerAsks`.
  - New "the first plan without a spec decides unless Planner decides is off". It takes `runner.begin({ ...store.getTicket("t-1")!, plannerAsks }, { prompt: "p", body: { specFirst: false } })`:
    - with `false`: phase `plan`, and the prompt matches `/Nobody will answer questions while you plan/` and `/## Decided without you/`, with no `/AskUserQuestion/`;
    - with `true`: the prompt matches `/ask with AskUserQuestion before planning/`.

    Also assert `planPrompt("task")` still has the AskUserQuestion line.
  - New "a plan decision the check reports hands the plan to you, or back to the planner on auto-approve". It loops over `autoApprove` in `[false, true]`. The plan is `planResult("node --test", [], "", PLAN + "\n\n## Decided without you\n\n- add() returns a string.")`, and the check is `planCheck(true, ["'add() returns a string' contradicts AC1"])`:
    - not auto: the status reaches `plan_review` and the plan state is `pending`;
    - auto: the first plancheck item has `meta.next === "revise"`.

    In both cases, the plan-check prompt includes `- add() returns a string.` inside `<plan>` and matches `/Decided without you[\s\S]*contradicts the spec[\s\S]*note the human approved[\s\S]*should have settled/`. For the non-auto case, `renderDoc(ticket, items, "plan")` contains `## Decided without you\n\n- add() returns a string.` (AC8).
  - New "the step 09 note describes Planner decides". It reads `docs/design-notes/steps/09-autonomy.md` and asserts:
    - no match for `/plan phase still has AskUserQuestion/`;
    - matches for `/Planner decides/`, `/on by default/` and `/How this ticket runs/`.
- `test/features/gates/auto-approve.test.ts`:
  - In "a plan the check flags goes back…", assert that the revision run (`calls[prompts.indexOf(revisions[0])]`) has no AskUserQuestion.
  - New "auto-approve with Planner decides off: neither the spec nor the plan can ask". It runs the first test's script with `{ autoApprove: true, plannerAsks: true }`, and `calls[0]` and `calls[1]` have no AskUserQuestion.
- `test/features/tickets/moved.test.ts`: new "a new ticket's Planner decides: on unless turned off, and on with Auto-approve". It uses that file's `serve()` and a temporary repo set up the way the "server answers while git is slow" test does it, minus the hook. It POSTs `/api/tickets` four times and checks the returned `plannerAsks`:
  - `{ repo, prompt }` → `false`;
  - `{ repo, prompt, issue: 12 }` (the body an issue auto-start sends: no field) → `false`;
  - `{ repo, prompt, plannerDecides: false }` → `true`;
  - `{ repo, prompt, plannerDecides: false, autoApprove: true }` → `false`.
- `test/features/ship/ship.test.ts`, next to the existing decisions tests:
  - "decidedSection: the approved plan's decisions and the build's, in two groups". With an approved plan item ("- Kept the old route as an alias") and an assistant item after it ("- Used a 30 s timeout"), the result is `"### Plan\n\n- Kept the old route as an alias\n\n### Build\n\n- Used a 30 s timeout"`.
  - "decidedSection: empty groups are left out, and earlier plans and planning runs don't count", with these cases:
    - a plan saying "none" plus build items → only `### Build…`;
    - neither → `""`;
    - an earlier `changes_requested` plan with "- Old choice", and a planning assistant message (before the approved plan) with "- Old choice" → neither contains "Old choice".
  - "the PR body groups the plan's and the build's decisions". `setup()`, then `s.lab.addItem` adds a plan `{ state: "approved" }` and an assistant summary, then `write`, `afterDone` and `settled`. The `--body` contains `## Decided without you\n\n### Plan\n\n- Kept the old route as an alias\n\n### Build\n\n- Used a 30 s timeout`.
- `test/e2e/lab.spec.ts` (runs in CI's e2e job):
  - New "How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill":
    - the region named "How this ticket runs" is visible and has the note;
    - `section.locator("label").allTextContents()` equals `["Spec first", "Planner decides", "Auto-approve"]`;
    - each has its meaning text;
    - Spec first and Planner decides are checked, Auto-approve is not;
    - `.dialog-foot input[type=checkbox]` has count 0, and "Create ticket" is in `.dialog-foot`;
    - uncheck Planner decides, then check Auto-approve: Planner decides is checked and disabled, and "Auto-approve: nobody is asked" is visible;
    - uncheck Auto-approve: Planner decides is not checked, and is enabled;
    - create a Blank ticket: the request JSON has `plannerDecides: false`, and `#drawer-head` shows "Planner asks" (exact).
  - Edit "Auto-approve: off by default…": `req.postDataJSON().plannerDecides` is `true`, and `#drawer-head` has no "Planner asks" (count 0).
  - Edit "Bug form without the spec…": before "Approve and build", `#now-body` contains "Decided without you" and "Kept add() in math.js.".

## Verification
`npx tsc && npm test` is the check command. It runs the same steps as CI's test job, in the same order.

| AC | Proved by |
|---|---|
| AC1 | e2e "How this ticket runs…" (section, note, order, meanings, defaults, footer has only Create ticket) |
| AC2 | moved.test "a new ticket's Planner decides…" (dialog-off body, API without field, issue-shaped body); gates.test split tests (inherit on/off) |
| AC3 | e2e "How this ticket runs…" (lock, note, restore); moved.test 4th POST and e2e Auto-approve `plannerDecides: true` (created on) |
| AC4 | e2e "How this ticket runs…" (pill when off); edited e2e Auto-approve test (no pill when on, Auto-approve pill still there) |
| AC5 | gates.test edits (plan after spec, revision after send-back), "the first plan without a spec…", auto-approve revision assertion; prompt assertions on prompts[2] and `begin` |
| AC6 | gates.test "who may ask…" (rows 1–2); auto-approve.test "auto-approve with Planner decides off…" (row 3) |
| AC7 | gates.test "a plan decision the check reports…" (both branches, and the prompt text) |
| AC8 | the same test's renderDoc assertion (plan.md); edited e2e Bug-form test (plan card) |
| AC9 | ship.test "decidedSection: …two groups" and "the PR body groups…" |
| AC10 | ship.test "decidedSection: empty groups…" (three cases) |
| AC11 | gates.test "the step 09 note describes Planner decides" |

CI: `.github/workflows/test.yml` and `.github/workflows/dependabot.yml` were read. The macOS matrix entry of the test job (`npx tsc`, `npm test`) is what runs here. The other entries are CI-only (see ciOnly). The e2e assertions run only in CI's e2e job.

## Risks and open questions
- The new default changes two existing gates tests that asserted AskUserQuestion in plan runs. The spec requires that, so it isn't a weakened test. Each edited test now asserts the new behaviour, and the old behaviour is still asserted with `plannerAsks: true`.
- The "Build" group now counts only assistant summaries after the latest plan item. Before, it also picked up a "Decided without you" written in a spec or planning run's text, for example on Auto-approve. The plan's own decisions now come from the plan item, under "Plan".
- A split part that becomes a GitHub issue (not a lab ticket) later starts from the issue with the default (on). Only parts started as lab tickets inherit the parent's value.
- No visual check can run (see visual.skip). The dialog is covered by e2e in CI.

## Decided without you
- The setting is stored inverted (`planner_asks`, default 0), so older tickets count as "Planner decides" on without a backfill.
- The tool is removed through a new `SessionAdds.withoutTools` hook from the gates feature, so the core doesn't learn about the plan phase.
- The Auto-approve lock lives only in the dialog. The server also forces the setting on with Auto-approve (`runChoices`).
- The switch styles are shared through the existing settings.css rule (`:is(#settings, .run-settings)`) rather than copied.
- The PR groups are `### Plan` and `### Build` headings under `## Decided without you`.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the checks here run the same steps on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `node ci/audit.ts (with --base-lock on pull requests)` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch from github.com and queries the advisory database
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs Chromium from 'npx playwright install --with-deps' (Playwright's CDN isn't an allowed host) and a Linux runner set up with sudo
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT, only for Dependabot PRs

## Visual check

Skipped: The lab's page needs the random token each server start prints (randomBytes in src/core/web/guard.ts; e2e reads it from a file), so the visual check has no fixed address to open. The dialog section, lock and pill are covered by the e2e test in CI instead.

## Task list

1. **Store the setting and set it at creation**: Changes 1–3: Ticket.plannerAsks, migration 10, toTicket/createTicket; runChoices in tickets/index.ts used by openTicket; split start passes plannerDecides. Tests: lab.ts setup option plannerAsks, gates.test split assertion and inherit test, moved.test four-POST test. (AC2, AC3) Check: `npx tsc && node --test test/features/tickets/moved.test.ts test/features/gates/gates.test.ts`
2. **The plan phase decides instead of asking**: Changes 4–5: SessionAdds.withoutTools and the runner filter; PLANNER_NOTE and the gates session; planPrompt/planFromSpecPrompt decides parameter and their callers (begin, decide). Tests: gates.test edits and new 'who may ask' and 'first plan without a spec' tests; auto-approve.test revision assertion and 'Planner decides off' test. (AC5, AC6) Check: `npx tsc && node --test test/features/gates/gates.test.ts test/features/gates/auto-approve.test.ts test/core/runner.test.ts`
3. **The plan check judges the plan's decisions**: Change 6: the planCheckPrompt paragraph. Tests: lab.ts planResult plan parameter and planCheck problems parameter; gates.test 'a plan decision the check reports…' (both branches, prompt text, renderDoc). (AC7, AC8) Check: `npx tsc && node --test test/features/gates/gates.test.ts test/features/gates/auto-approve.test.ts`
4. **PR body: Plan and Build groups**: Change 7: sectionOf, planDecisions, decidedSection in ship.ts; prBody and ship/index.ts use decidedSection. Tests: the three new ship.test tests. (AC9, AC10) Check: `npx tsc && node --test test/features/ship/ship.test.ts test/features/ship/ship-pause.test.ts`
5. **Dialog section, lock, pill and e2e**: Changes 8–9: the 'How this ticket runs' section in gates.js with runSetting, the lock and reset, the Planner asks pill; the forms.js selector; the settings.css switch selector, gates.css and tickets.css; the e2e fake plan texts in serve.ts and fake-model.ts; the new and edited lab.spec.ts e2e tests (they run in CI's e2e job). (AC1, AC3, AC4, AC8) Check: `npx tsc && npm test`
6. **Design note and doc test**: Change 10: the 09-autonomy.md subsection and 'Still waiting for you' bullet; the README only if it describes the dialog boxes. Test: gates.test 'the step 09 note describes Planner decides'. (AC11) Check: `npx tsc && npm test`

## Plan check: passed, approved without you

Yes, the plan can be built as written. Every acceptance criterion is listed by a task and proved by a named test. The code it relies on works the way it assumes, and the check command `npx tsc && npm test` runs the same steps as CI's test job. No step acts outside the worktree, and the "CI only" reasons all hold.

- ✓ **AC1**: Task 5 (change 8): gates.js runSetting section placed before .dialog-foot, rows in order Spec first / Planner decides / Auto-approve, each with a visible meaning; forms.js selector changed to .run-settings. Proved by the new e2e test "How this ticket runs…": the section and note, the label order, the meanings, the defaults, no checkbox left in .dialog-foot, and Create ticket in the footer. It runs in CI's e2e job, which is listed as CI only.
- ✓ **AC2**: Task 1: Ticket.plannerAsks, migration 10 (default 0, so older tickets count as on), runChoices in openTicket, and decideSplit passing plannerDecides: !t.plannerAsks. moved.test POSTs: a body without the field and an issue-shaped body give on, plannerDecides:false gives off. The gates.test split tests cover inheriting on and off. The e2e Blank ticket with the box off checks the request JSON and the pill.
- ✓ **AC3**: Task 5: the lock() and reset logic in gates.js, and forms.js reading a disabled box's checked value. Task 1: runChoices forces the setting on when Auto-approve is on. Proved by the e2e lock, note and restore steps, moved.test's 4th POST, and the edited e2e Auto-approve test asserting plannerDecides: true.
- ✓ **AC4**: Task 5: registerHead also returns a "Planner asks" pill when t.plannerAsks. The e2e test checks the pill on a ticket with the setting off. The edited Auto-approve e2e test checks there is no Planner asks pill and that the Auto-approve pill is still there (existing line 441).
- ✓ **AC5**: Task 2: SessionAdds.withoutTools, the runner's filter, and the gates session dropping AskUserQuestion for any plan-phase run when !plannerAsks. planPrompt and planFromSpecPrompt get the decides flag. Proved by the edited gates.test runs (plan after spec, revision after you send it back), the begin test for a ticket without a spec, the auto-approve.test revision assertion, and the prompt assertions on prompts[2] and begin.
- ✓ **AC6**: Task 2: gates.test "who may ask…" loops plannerAsks over false and true: the spec always has AskUserQuestion, the plan has it only when the setting is off, and PLANNER_NOTE is in the system prompt only when it is on. The begin test with plannerAsks:true checks the prompt still invites questions. auto-approve.test "Planner decides off" covers row 3.
- ✓ **AC7**: Task 3: a new planCheckPrompt paragraph naming the "Decided without you" items and the three kinds of problem. gates.test "a plan decision the check reports…" checks both branches (non-auto ends in plan_review with the plan pending; auto gets next=revise) and the prompt text.
- ✓ **AC8**: Tasks 3 and 5: the plan text already carries the section into the card and plan.md. Proved by the renderDoc assertion in gates.test and the edited e2e Bug-form test checking #now-body before "Approve and build".
- ✓ **AC9**: Task 4: sectionOf, planDecisions and decidedSection, used by prBody and the ship detail. ship.test "decidedSection: …two groups" and "the PR body groups…" check the exact Plan-then-Build text.
- ✓ **AC10**: Task 4: ship.test "decidedSection: empty groups are left out…" covers three cases: plan says none so only Build shows; neither has items so the result is empty; earlier sent-back plans and planning-run text are left out.
- ✓ **AC11**: Task 6: rewrite 09-autonomy.md (new subsection, replaced line 137 bullet). gates.test "the step 09 note describes Planner decides" checks that the old sentence is gone and the new terms are there.
