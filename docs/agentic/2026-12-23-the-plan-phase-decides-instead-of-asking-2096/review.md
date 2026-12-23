# Review: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-mxzvf3ad-2096` |
| Rounds | 4 |

## Round 1: 1 blocking, sent back to the build

2026-12-23 13:51:27 UTC · strong (high), opus

The change does what the spec and plan ask, and every named test is there. It adds the stored and inherited setting, drops AskUserQuestion from plan-phase sessions through `withoutTools`, adds the decide prompts and the plan-check paragraph, builds the PR body from Plan/Build groups, adds the sectioned dialog with the lock and the "Planner asks" pill, updates the e2e fakes and the step 09 note. One thing departs from the plan without a stated reason: the switch CSS is copied into gates.css instead of shared through settings.css, which the plan itself records as a decision.

### Acceptance criteria

- ✓ **AC1**: public/js/features/gates.js runSetting/section, inserted before .dialog-foot. The three rows are in order, each with a label, p.muted meaning and switch. e2e "How this ticket runs…" checks the region, note, label order, meanings, defaults, no footer checkbox, and Create ticket in .dialog-foot.
- ✓ **AC2**: runChoices in src/features/tickets/index.ts, and plannerDecides: !t.plannerAsks in decideSplit. Tests: moved.test "a new ticket's Planner decides…" (no field, issue body, plannerDecides:false); gates.test split edit ([true,true]) and "a split part keeps its parent's Planner decides off"; e2e request body plannerDecides:false.
- ✓ **AC3**: gates.js lock() with `before` restore and lockNote. e2e checks checked+disabled+note, then unchecked+enabled+note hidden. runChoices forces on with autoApprove (moved.test 4th POST); e2e Auto-approve test checks plannerDecides true.
- ✓ **AC4**: registerHead returns the Auto-approve pill and the Planner asks pill. e2e checks the pill when the setting is off, count 0 on the Auto-approve ticket, and that the Auto-approve pill is still visible.
- ✓ **AC5**: gates session() returns withoutTools:["AskUserQuestion"] for the plan phase when !plannerAsks. Tests: "plan phase: read-only tools…" (first plan, no spec), spec-first calls[2] plus prompt assertions, the "requesting changes…" calls[1], the auto-approve revision assertion, and the begin test for the first-plan prompt.
- ✓ **AC6**: gates.test "who may ask…" covers rows 1–2 (spec always has the tool; plan has it only when plannerAsks). The begin test covers the prompt still inviting questions. auto-approve.test "auto-approve with Planner decides off…" covers row 3.
- ✓ **AC7**: The planCheckPrompt paragraph in prompts.ts. gates.test "a plan decision the check reports…" covers both branches (plan_review/pending, and next=revise) and the prompt text.
- ✓ **AC8**: renderDoc assertion in the same gates test (plan.md). The edited e2e Bug-form test checks that #now-body contains "Decided without you" and "Kept add() in math.js.".
- ✓ **AC9**: decidedSection in ship.ts. ship.test "decidedSection: … two groups" and "the PR body groups…" (via --body).
- ✓ **AC10**: ship.test "decidedSection: empty groups are left out…": plan "none" plus build gives only Build; neither gives ""; an earlier changes_requested plan and a planning assistant text are excluded.
- ✓ **AC11**: 09-autonomy.md has the new subsection "The planner decides too", and the Still-waiting bullet is replaced. gates.test "the step 09 note describes Planner decides".

### Planned tests

- ✓ **test/lab.ts setup plannerAsks / planResult plan / planCheck problems**: test/lab.ts diff
- ✓ **gates.test edit "plan phase: read-only tools…"**: tools [Read,Glob,Grep]; systemPrompt includes PLANNER_NOTE
- ✓ **gates.test edit "requesting changes re-runs planning…"**: calls[1].tools equals [Read,Glob,Grep]
- ✓ **gates.test edit "Split with no GitHub issue…" plus new "a split part keeps its parent's Planner decides off"**: The plannerDecides [true,true] assertion and the new test with plannerAsks:true
- ✓ **gates.test edit "spec first: …"**: prompts[2] matches Decided/Nobody, no AskUserQuestion; calls[2].tools excludes it
- ✓ **gates.test "who may ask: the spec always, the plan only with Planner decides off"**: Loops plannerAsks [false,true]; asserts calls[0], calls[1] tools and PLANNER_NOTE
- ✓ **gates.test "the first plan without a spec decides unless Planner decides is off"**: runner.begin for both values, plus planPrompt("task") still has the AskUserQuestion line
- ✓ **gates.test "a plan decision the check reports hands the plan to you, or back to the planner on auto-approve"**: Both branches, prompt assertions, and renderDoc for the non-auto case
- ✓ **gates.test "the step 09 note describes Planner decides"**: Reads 09-autonomy.md with all four assertions
- ✓ **auto-approve.test revision run has no AskUserQuestion**: Added assert in "a plan the check flags goes back…"
- ✓ **auto-approve.test "auto-approve with Planner decides off: neither the spec nor the plan can ask"**: New test; calls[0] and calls[1] have no AskUserQuestion
- ✓ **moved.test "a new ticket's Planner decides: on unless turned off, and on with Auto-approve"**: Four POSTs with the expected plannerAsks values
- ✓ **ship.test "decidedSection: the approved plan's decisions and the build's, in two groups"**: Exact string equality
- ✓ **ship.test "decidedSection: empty groups are left out, and earlier plans and planning runs don't count"**: All three cases
- ✓ **ship.test "the PR body groups the plan's and the build's decisions"**: Checks the --body content via setup/afterDone/settled
- ✓ **e2e "How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill"**: test/e2e/lab.spec.ts new test, covering every listed step
- ✓ **e2e edit "Auto-approve: off by default…"**: plannerDecides true; no Planner asks pill
- ✓ **e2e edit "Bug form without the spec…"**: #now-body contains Decided without you and Kept add() in math.js.
- ✓ **E2E fakes serve.ts / fake-model.ts plan text**: Both plan strings get the Decided without you suffix

### Blocking

- **Switch styles copied into gates.css instead of shared through settings.css as the plan decided** (`public/css/features/gates.css`): Plan §8 says to change each `#settings .switch` selector in public/css/core/settings.css (lines 89–94) to `:is(#settings, .run-settings) .switch`. The plan's "Decided without you" also says: "The switch styles are shared through the existing settings.css rule … rather than copied." Instead, the diff leaves settings.css unchanged and pastes the six rules into gates.css as `.run-settings .switch …`. Nothing forced this: settings.css is always loaded, because main.js imports core/settings.js, which calls `stylesheet("/css/core/settings.css")`. The two copies will drift apart. Fix: delete gates.css lines 38–44 and widen the selectors in settings.css as planned. Keep the `.run-setting .switch:disabled` rule and add `flex: none` there only if it is needed.

### Suggestions

- **runChoices is placed between tickets()'s doc comment and tickets()** (`src/features/tickets/index.ts`): `runChoices` and its `/** … */` were inserted right after the existing JSDoc block for `tickets()` ("Tickets: the board's list, …"). That block now documents nothing, and `tickets()` has no doc. Move `runChoices` above that comment, for example after `startTicket`.
- **Unplanned change to retro tests' merge wait** (`test/features/retro/retro.test.ts`): The plan doesn't mention this. `merge()` now polls up to 5 s for a proposal ticket when friction is present, and a new `expectProposal` flag skips the poll for tests that expect no proposal. The edit doesn't weaken any test (those tests keep the same 150 ms wait and the same assertions), but it is unrelated to this ticket and the handoff should say why it was needed (flakiness).
- **The note still names decisions() as the PR copier** (`docs/design-notes/steps/09-autonomy.md`): Line 48 says "Ship copies those sections into the pull request (`decisions()` in `ship.ts`)". prBody now uses `decidedSection()`. The new subsection describes the grouping, but the function name in that line is now stale.

## Round 2: passed

2026-12-23 13:56:40 UTC · strong (high), opus

The change does what the spec and plan ask. The only blocking finding from last round is fixed: the switch styles now live once in base.css as `.switch …`, settings.css no longer has its own copy, and gates.css keeps only the `:disabled` rule. That is not the plan's `:is(#settings, .run-settings)` selector, but it keeps the decision that the styles are shared and not copied. I checked the cascade and both screens render the same. The three earlier suggestions are still open, and I found nothing new that blocks.

### Acceptance criteria

- ✓ **AC1**: public/js/features/gates.js: a runSetting() section with the 'How this ticket runs' heading and note, the three rows in order with visible meanings and switches, inserted before .dialog-foot. tickets.css comment updated. The e2e test 'How this ticket runs…' checks the order, the meanings, the defaults, that the footer has 0 checkboxes, and that Create ticket is in the footer.
- ✓ **AC2**: tickets/index.ts runChoices: plannerAsks = !autoApprove && plannerDecides === false. store.ts migration 10, defaulting to 0. decideSplit passes plannerDecides: !t.plannerAsks. Covered by moved.test (4 POSTs), the gates split tests, store.test (older tickets) and the e2e dialog-off case.
- ✓ **AC3**: gates.js lock() and the reset handler. The e2e test checks the lock, the note and the restore. moved.test's 4th POST gives plannerAsks false with Auto-approve, and the e2e Auto-approve test sends plannerDecides true.
- ✓ **AC4**: gates.js registerHead returns the Auto-approve pill and a 'Planner asks' pill when t.plannerAsks. The e2e tests check that the pill shows when the setting is off, is absent on the Auto-approve ticket, and that the Auto-approve pill is still there.
- ✓ **AC5**: gates session() returns withoutTools: ['AskUserQuestion'] for plan-phase runs when !plannerAsks, and runner.ts filters out the dropped tools. planPrompt/planFromSpecPrompt take the decides flag. Covered by the edits to gates.test (calls[0], calls[1] and prompts[2]), 'the first plan without a spec…', and the auto-approve revision assertion.
- ✓ **AC6**: gates.test 'who may ask…' covers rows 1–2, and auto-approve.test 'auto-approve with Planner decides off…' covers row 3. With the setting off, the prompt still has the AskUserQuestion line (the begin test).
- ✓ **AC7**: prompts.ts planCheckPrompt adds the Decided-without-you paragraph covering all three kinds of problem. gates.test 'a plan decision the check reports…' covers both branches (plan_review/pending, and revise on auto).
- ✓ **AC8**: The plan text carries the section. The renderDoc assertion in gates.test covers plan.md, and the edited e2e Bug-form test checks #now-body for the plan card.
- ✓ **AC9**: ship.ts decidedSection and planDecisions, used in prBody and detail. Tested by ship.test 'decidedSection: … two groups' and 'the PR body groups…'.
- ✓ **AC10**: ship.test 'decidedSection: empty groups are left out…' covers the 'none' plan with only Build, the case with nothing in either group, and earlier plans or planning runs being excluded.
- ✓ **AC11**: 09-autonomy.md has a new 'The planner decides too' subsection and the 'Still waiting for you' bullet is rewritten. Checked by gates.test 'the step 09 note describes Planner decides'.

### Planned tests

- ✓ **test/lab.ts setup plannerAsks / planResult plan / planCheck problems**: test/lab.ts diff: setup option plannerAsks, planResult(…, plan = PLAN), planCheck(covered, problems = [])
- ✓ **gates.test edit "plan phase: read-only tools…"**: tools [Read,Glob,Grep]; systemPrompt includes PLANNER_NOTE
- ✓ **gates.test edit "requesting changes re-runs planning…"**: calls[1].tools equals [Read,Glob,Grep]
- ✓ **gates.test edit "Split with no GitHub issue…" plus new "a split part keeps its parent's Planner decides off"**: The plannerDecides [true,true] assertion and the new test with plannerAsks:true that asserts every started body has plannerDecides false
- ✓ **gates.test edit "spec first: …"**: prompts[2] matches Decided/Nobody, no AskUserQuestion; calls[2].tools excludes it
- ✓ **gates.test "who may ask: the spec always, the plan only with Planner decides off"**: Loops over plannerAsks [false,true]; asserts the tools for calls[0] and calls[1], and PLANNER_NOTE
- ✓ **gates.test "the first plan without a spec decides unless Planner decides is off"**: runner.begin for both values, plus planPrompt("task") still has the AskUserQuestion line
- ✓ **gates.test "a plan decision the check reports hands the plan to you, or back to the planner on auto-approve"**: Both branches, the prompt assertions, and renderDoc for the non-auto case
- ✓ **gates.test "the step 09 note describes Planner decides"**: Reads 09-autonomy.md and makes all four assertions
- ✓ **auto-approve.test revision run has no AskUserQuestion**: Assertion added in "a plan the check flags goes back…"
- ✓ **auto-approve.test "auto-approve with Planner decides off: neither the spec nor the plan can ask"**: New test; calls[0] and calls[1] have no AskUserQuestion
- ✓ **moved.test "a new ticket's Planner decides: on unless turned off, and on with Auto-approve"**: Four POSTs, each returning the expected plannerAsks value
- ✓ **ship.test "decidedSection: the approved plan's decisions and the build's, in two groups"**: Checks the exact string
- ✓ **ship.test "decidedSection: empty groups are left out, and earlier plans and planning runs don't count"**: Covers all three cases
- ✓ **ship.test "the PR body groups the plan's and the build's decisions"**: Checks the --body content via setup/afterDone/settled
- ✓ **e2e "How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill"**: New test in test/e2e/lab.spec.ts, covering every step the plan lists
- ✓ **e2e edit "Auto-approve: off by default…"**: plannerDecides true; no Planner asks pill
- ✓ **e2e edit "Bug form without the spec…"**: #now-body contains 'Decided without you' and 'Kept add() in math.js.'
- ✓ **E2E fakes serve.ts / fake-model.ts plan text**: Both plan strings get the Decided without you suffix

### Previous round

- ✓ fixed: **Switch styles copied into gates.css instead of shared through settings.css as the plan decided**: The six switch rules now exist once, as `.switch …` in public/css/core/base.css, which index.html loads on every page. settings.css no longer has its copy, and gates.css keeps only `.run-setting .switch:disabled`. This is a different mechanism from the plan's `:is(#settings, .run-settings)`, but it meets the plan's decision (shared, not copied). I checked the specificity: `.switch` still overrides the base `input` rules, `.switch:focus-visible` comes after the `:is(...):focus-visible` rule and wins, and `.run-setting .switch:disabled` beats `input:disabled`. Settings renders as before.
- ● still open (suggestion): **runChoices is placed between tickets()'s doc comment and tickets()**: Not changed: src/features/tickets/index.ts lines 103–111 still have the tickets() JSDoc followed directly by runChoices' own doc and function.
- ● still open (suggestion): **Unplanned change to retro tests' merge wait**: Not changed. The `expectProposal` poll is still in test/features/retro/retro.test.ts. It doesn't weaken any test, but the handoff should say it was added for flakiness.
- ● still open (suggestion): **The note still names decisions() as the PR copier**: Not changed: docs/design-notes/steps/09-autonomy.md line 48 still says `decisions()` in `ship.ts`, while prBody now uses `decidedSection()`.

### Suggestions

- **runChoices is placed between tickets()'s doc comment and tickets()** (`src/features/tickets/index.ts`): `runChoices` and its `/** … */` were inserted right after the existing JSDoc block for `tickets()` ("Tickets: the board's list, …"). That block now documents nothing, and `tickets()` has no doc. Move `runChoices` above that comment, for example after `startTicket`.
- **Unplanned change to retro tests' merge wait** (`test/features/retro/retro.test.ts`): The plan doesn't mention this. `merge()` now polls up to 5 s for a proposal ticket when friction is present, and a new `expectProposal` flag skips the poll for tests that expect no proposal. The edit doesn't weaken any test (those tests keep the same 150 ms wait and the same assertions), but it is unrelated to this ticket and the handoff should say why it was needed (flakiness).
- **The note still names decisions() as the PR copier** (`docs/design-notes/steps/09-autonomy.md`): Line 48 says "Ship copies those sections into the pull request (`decisions()` in `ship.ts`)". prBody now uses `decidedSection()`. The new subsection describes the grouping, but the function name in that line is now stale.

## Round 1: passed

2026-12-23 15:02:56 UTC · strong (high), opus

The change does what the spec and plan ask. I found nothing new that blocks. The newly changed part is mostly a merge of main (docs, runner cancel and cost handling, sandbox kill, and others), and none of it touches the Planner decides paths. The one change of this ticket's own is that the switch styles moved from `#settings`-scoped rules in settings.css to a shared global `.switch` in base.css. The plan said to share them through an `:is(#settings, .run-settings)` selector in settings.css instead. The effect is the same, nothing is copied, and only Settings and the dialog use `.switch`. All three suggestions from the last round are still open.

### Acceptance criteria

- ✓ **AC1**: public/js/features/gates.js: a section.run-settings above .dialog-foot, with the heading, the note and three runSetting rows in order. Each row has a label, a visible meaning and a switch. forms.js reads #new .run-settings. e2e test 'How this ticket runs…'
- ✓ **AC2**: tickets/index.ts runChoices; gates decideSplit passes plannerDecides: !t.plannerAsks. Tested by moved.test 'a new ticket's Planner decides…' and the gates split tests
- ✓ **AC3**: gates.js lock() and the reset handler, plus the lockNote; runChoices forces it on with Auto-approve. Tested by the e2e lock/restore steps and the 4th POST in moved.test
- ✓ **AC4**: gates.js registerHead returns the Auto-approve and Planner asks pills. Tested by the e2e new test and the edited Auto-approve test
- ✓ **AC5**: gates session() returns withoutTools [AskUserQuestion] for every plan-phase run; runner.ts filters on dropped. planPrompt/planFromSpecPrompt take decides. Tested by the gates.test edits, 'the first plan without a spec…' and the auto-approve revision assertion
- ✓ **AC6**: gates.test 'who may ask…' covers rows 1–2; auto-approve.test 'auto-approve with Planner decides off…' covers row 3
- ✓ **AC7**: The planCheckPrompt paragraph is added. Tested by gates.test 'a plan decision the check reports…', both branches
- ✓ **AC8**: The plan text carries the section; the renderDoc assertion covers plan.md and the e2e Bug-form #now-body assertion covers the plan card
- ✓ **AC9**: ship.ts decidedSection/planDecisions, used in prBody and in ship/index.ts detail. Tested by ship.test two-groups and the PR body test
- ✓ **AC10**: ship.test 'decidedSection: empty groups are left out…' covers all three cases
- ✓ **AC11**: 09-autonomy.md has the new 'The planner decides too' subsection and the updated 'Still waiting for you' bullet. Tested by gates.test 'the step 09 note…'

### Planned tests

- ✓ **test/lab.ts setup plannerAsks / planResult plan / planCheck problems**: test/lab.ts diff: setup option plannerAsks, planResult(…, plan = PLAN), planCheck(covered, problems = [])
- ✓ **gates.test edit "plan phase: read-only tools…"**: tools [Read,Glob,Grep]; systemPrompt includes PLANNER_NOTE
- ✓ **gates.test edit "requesting changes re-runs planning…"**: calls[1].tools equals [Read,Glob,Grep]
- ✓ **gates.test edit "Split with no GitHub issue…" plus new "a split part keeps its parent's Planner decides off"**: The plannerDecides [true,true] assertion and the new test with plannerAsks:true that asserts every started body has plannerDecides false
- ✓ **gates.test edit "spec first: …"**: prompts[2] matches Decided/Nobody, no AskUserQuestion; calls[2].tools excludes it
- ✓ **gates.test "who may ask: the spec always, the plan only with Planner decides off"**: Loops over plannerAsks [false,true]; asserts the tools for calls[0] and calls[1], and PLANNER_NOTE
- ✓ **gates.test "the first plan without a spec decides unless Planner decides is off"**: runner.begin for both values, plus planPrompt("task") still has the AskUserQuestion line
- ✓ **gates.test "a plan decision the check reports hands the plan to you, or back to the planner on auto-approve"**: Both branches, the prompt assertions, and renderDoc for the non-auto case
- ✓ **gates.test "the step 09 note describes Planner decides"**: Reads 09-autonomy.md and makes all four assertions
- ✓ **auto-approve.test revision run has no AskUserQuestion**: Assertion added in "a plan the check flags goes back…"
- ✓ **auto-approve.test "auto-approve with Planner decides off: neither the spec nor the plan can ask"**: New test; calls[0] and calls[1] have no AskUserQuestion
- ✓ **moved.test "a new ticket's Planner decides: on unless turned off, and on with Auto-approve"**: Four POSTs, each returning the expected plannerAsks value
- ✓ **ship.test "decidedSection: the approved plan's decisions and the build's, in two groups"**: Checks the exact string
- ✓ **ship.test "decidedSection: empty groups are left out, and earlier plans and planning runs don't count"**: Covers all three cases
- ✓ **ship.test "the PR body groups the plan's and the build's decisions"**: Checks the --body content via setup/afterDone/settled
- ✓ **e2e "How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill"**: New test in test/e2e/lab.spec.ts, covering every step the plan lists
- ✓ **e2e edit "Auto-approve: off by default…"**: plannerDecides true; no Planner asks pill
- ✓ **e2e edit "Bug form without the spec…"**: #now-body contains 'Decided without you' and 'Kept add() in math.js.'
- ✓ **E2E fakes serve.ts / fake-model.ts plan text**: Both plan strings get the Decided without you suffix

### Previous round

- ● still open (suggestion): **runChoices is placed between tickets()'s doc comment and tickets()**
- ● still open (suggestion): **Unplanned change to retro tests' merge wait**
- ● still open (suggestion): **The note still names decisions() as the PR copier**

### Suggestions

- **runChoices is placed between tickets()'s doc comment and tickets()** (`src/features/tickets/index.ts`): `runChoices` and its `/** … */` were inserted right after the existing JSDoc block for `tickets()` ("Tickets: the board's list, …"). That block now documents nothing, and `tickets()` has no doc. Move `runChoices` above that comment, for example after `startTicket`.
- **Unplanned change to retro tests' merge wait** (`test/features/retro/retro.test.ts`): The plan doesn't mention this. `merge()` now polls up to 5 s for a proposal ticket when friction is present, and a new `expectProposal` flag skips the poll for tests that expect no proposal. The edit doesn't weaken any test (those tests keep the same 150 ms wait and the same assertions), but it is unrelated to this ticket and the handoff should say why it was needed (flakiness).
- **The note still names decisions() as the PR copier** (`docs/design-notes/steps/09-autonomy.md`): Line 48 says "Ship copies those sections into the pull request (`decisions()` in `ship.ts`)". prBody now uses `decidedSection()`. The new subsection describes the grouping, but the function name in that line is now stale.

## Round 1: passed

2026-12-23 15:14:10 UTC · strong (high), opus

This round's diff is a merge from main, and it doesn't touch this ticket's code. It brings CI workflow timeouts and a nightly report job, free e2e ports and temp folders (servers.ts, tmp.ts), Windows test fixes, and main's version of the retro test wait. None of it breaks Planner decides: the lab.spec.ts tests that this change adds or edits still work with serverDir. Every acceptance criterion and planned test is still met. Two earlier suggestions are still open: runChoices still sits between tickets()'s doc comment and tickets(), and the step 09 note still names decisions().

### Acceptance criteria

- ✓ **AC1**: public/js/features/gates.js: the section has the heading 'How this ticket runs' and a note. The three runSetting blocks come in order, each with a label, a meaning and a switch. The section is inserted before .dialog-foot. e2e test 'How this ticket runs…' checks this.
- ✓ **AC2**: runChoices in src/features/tickets/index.ts. decideSplit passes plannerDecides: !t.plannerAsks. moved.test 'a new ticket's Planner decides…' and the gates split tests check this.
- ✓ **AC3**: lock() and the reset handler in gates.js. runChoices forces the setting on with Auto-approve. The e2e lock/restore steps and moved.test's 4th POST check this.
- ✓ **AC4**: registerHead in gates.js returns the Auto-approve and Planner asks pills. e2e checks that the pill shows when the setting is off and is absent in the Auto-approve test.
- ✓ **AC5**: gates session sets withoutTools: ['AskUserQuestion'] for plan-phase runs. The runner filters it out. planPrompt and planFromSpecPrompt take decides. The gates and auto-approve tests check the tools and the prompts.
- ✓ **AC6**: gates.test 'who may ask…' covers rows 1–2. auto-approve.test 'auto-approve with Planner decides off…' covers row 3.
- ✓ **AC7**: A new paragraph in planCheckPrompt. gates.test 'a plan decision the check reports…' checks both branches.
- ✓ **AC8**: The renderDoc assertion in gates.test. The e2e Bug-form test checks the #now-body text.
- ✓ **AC9**: decidedSection in ship.ts and prBody. ship.test checks the two groups and the PR body.
- ✓ **AC10**: ship.test 'decidedSection: empty groups are left out…' covers all three cases.
- ✓ **AC11**: 09-autonomy.md has the new subsection and the updated 'Still waiting for you' bullet. gates.test 'the step 09 note describes Planner decides' checks it.

### Planned tests

- ✓ **test/lab.ts setup plannerAsks / planResult plan / planCheck problems**: test/lab.ts diff: setup option plannerAsks, planResult(…, plan = PLAN), planCheck(covered, problems = [])
- ✓ **gates.test edit "plan phase: read-only tools…"**: tools [Read,Glob,Grep]; systemPrompt includes PLANNER_NOTE
- ✓ **gates.test edit "requesting changes re-runs planning…"**: calls[1].tools equals [Read,Glob,Grep]
- ✓ **gates.test edit "Split with no GitHub issue…" plus new "a split part keeps its parent's Planner decides off"**: The plannerDecides [true,true] assertion and the new test with plannerAsks:true that asserts every started body has plannerDecides false
- ✓ **gates.test edit "spec first: …"**: prompts[2] matches Decided/Nobody, no AskUserQuestion; calls[2].tools excludes it
- ✓ **gates.test "who may ask: the spec always, the plan only with Planner decides off"**: Loops over plannerAsks [false,true]; asserts the tools for calls[0] and calls[1], and PLANNER_NOTE
- ✓ **gates.test "the first plan without a spec decides unless Planner decides is off"**: runner.begin for both values, plus planPrompt("task") still has the AskUserQuestion line
- ✓ **gates.test "a plan decision the check reports hands the plan to you, or back to the planner on auto-approve"**: Both branches, the prompt assertions, and renderDoc for the non-auto case
- ✓ **gates.test "the step 09 note describes Planner decides"**: Reads 09-autonomy.md and makes all four assertions
- ✓ **auto-approve.test revision run has no AskUserQuestion**: Assertion added in "a plan the check flags goes back…"
- ✓ **auto-approve.test "auto-approve with Planner decides off: neither the spec nor the plan can ask"**: New test; calls[0] and calls[1] have no AskUserQuestion
- ✓ **moved.test "a new ticket's Planner decides: on unless turned off, and on with Auto-approve"**: Four POSTs, each returning the expected plannerAsks value
- ✓ **ship.test "decidedSection: the approved plan's decisions and the build's, in two groups"**: Checks the exact string
- ✓ **ship.test "decidedSection: empty groups are left out, and earlier plans and planning runs don't count"**: Covers all three cases
- ✓ **ship.test "the PR body groups the plan's and the build's decisions"**: Checks the --body content via setup/afterDone/settled
- ✓ **e2e "How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill"**: New test in test/e2e/lab.spec.ts, covering every step the plan lists. It still works after the merge's serverDir change.
- ✓ **e2e edit "Auto-approve: off by default…"**: plannerDecides true; no Planner asks pill
- ✓ **e2e edit "Bug form without the spec…"**: #now-body contains 'Decided without you' and 'Kept add() in math.js.'
- ✓ **E2E fakes serve.ts / fake-model.ts plan text**: Both plan strings get the Decided without you suffix

### Previous round

- ● still open (suggestion): **runChoices is placed between tickets()'s doc comment and tickets()**
- – no longer applies: **Unplanned change to retro tests' merge wait**: The merge from main replaced the expectProposal version with main's own merge wait. retro.test.ts no longer differs from main because of this ticket, and expectProposal is gone.
- ● still open (suggestion): **The note still names decisions() as the PR copier**

### Suggestions

- **runChoices is placed between tickets()'s doc comment and tickets()** (`src/features/tickets/index.ts`): `runChoices` and its `/** … */` were inserted right after the existing JSDoc block for `tickets()` ("Tickets: the board's list, …"). That block now documents nothing, and `tickets()` has no doc. Move `runChoices` above that comment, for example after `startTicket`.
- **The note still names decisions() as the PR copier** (`docs/design-notes/steps/09-autonomy.md`): Line 48 says "Ship copies those sections into the pull request (`decisions()` in `ship.ts`)". prBody now uses `decidedSection()`. The new subsection describes the grouping, but the function name in that line is now stale.
