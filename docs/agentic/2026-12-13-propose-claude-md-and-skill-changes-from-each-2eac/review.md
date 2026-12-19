# Review: Propose CLAUDE.md and skill changes from each merged ticket

| | |
|---|---|
| Ticket | `t-mxlx6jlt-2eac` |
| Rounds | 7 |

## Round 1: 1 blocking, sent back to the build

2026-12-13 20:12:05 UTC · strong (high), opus

The change follows the plan closely, and every acceptance criterion and named test is there. It adds the retro feature (record, instructions, prompts, index), moves ticket creation into openTicket, uses the proposal as the PR body, and adds the RETRO setting, UI, docs and tests. One bug blocks: if a revision fails or proposes nothing, the ticket returns to proposal_review but has no pending proposal item left. The UI then shows no Approve, Send back or Reject buttons, so the proposal can't be decided.

### Acceptance criteria

- ✓ **AC1**: retro on.status starts retroFor when the status becomes merged, frictionOf counts review findings; test 'merged with friction starts one retro (AC1)'
- ✓ **AC2**: retroFor returns before any query when there are no signals; test 'merged without friction: no query, no cost, no ticket (AC2)'
- ✓ **AC3**: on.status checks s.enabled; app.ts sets RETRO (on/off, validated); test 'RETRO=off: no query on merge (AC3)'
- ✓ **AC4**: Only st === 'merged' triggers a retro; test 'pr_closed / cancelled: no retro (AC4)' also covers failed and interrupted
- ✓ **AC5**: on.status skips tickets that have a retro_proposal row; test 'merged proposal ticket: no retro (AC5)'
- ✓ **AC6**: renderProposal shows the file and action, the reason, a fenced text block and the evidence with a 'CI failure on <sha>' ref; test 'CI-fix evidence shown with file, text, reason, CI ref (AC6)…'
- ✓ **AC7**: validate: MAX_CHANGES=3, allowedTarget, evidence that must match a signal ref, 8-line and 600-character limits; test 'validate drops: >3, disallowed file…'
- ✓ **AC8**: validate drops text whose normalized form is already in the instruction files; test 'validate drops text already in CLAUDE.md (AC8)'
- ✓ **AC9**: pendingTexts (proposal_review/proposing rows for the same repo) feeds the prompt and validate; test 'validate drops text pending in another proposal… (AC9)'
- ✓ **AC10**: retroFor adds a 'Proposed nothing.' retro item to the source and returns without opening a ticket; test 'empty changes → retro item…'
- ✓ **AC11**: The reject route sets proposal_rejected and removes the worktree; test 'reject → proposal_rejected, files unchanged (AC11)'
- ✓ **AC12**: The revise route plus revise(), which reruns with feedback, adds a new proposal item and returns to proposal_review; test 'revise with "drop change 2"…'. The failure path is broken, though (see finding)
- ✓ **AC13**: approve → applyChanges, setStatus done, ship afterDone → PR; prBody uses retro prNote (proposal and evidence); test 'approve on GitHub repo…' checks the branch diff is CLAUDE.md only, the body has the evidence, and main is unchanged
- ✓ **AC14**: approve leaves a non-GitHub ticket in done (afterDone returns without shipping), which offers the Merge button; test 'approve on local repo…'
- ✓ **AC15**: redact is applied in renderRecord and in validate (text, find, reason, quotes) and on the summary; test 'redact: token in CI log absent…'
- ✓ **AC16**: retroFor's catch adds an error item with meta.retro to the source and leaves its status alone; test 'query throws → source stays merged…'
- ✓ **AC17**: allowedTarget rejects ~, absolute paths, .., backslashes, and files that are not CLAUDE.md, imported or existing skill files; validate test cases ~/.claude/CLAUDE.md, src/x.ts, .claude/settings.json

### Planned tests

- ✓ **frictionOf: clean record → []**: retro.test.ts, same name
- ✓ **frictionOf: one signal each (approvals and first prompt not signals)**: retro.test.ts, same name; covers the first prompt, 'Approved the spec.' and spec feedback
- ✓ **merged with friction starts one retro**: retro.test.ts (AC1)
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4)
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts (AC6)
- ✓ **validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir**: retro.test.ts (AC7, AC17)
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9), checked end to end through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts 'reject → proposal_rejected, files unchanged (AC11)'
- ✓ **revise with "drop change 2"**: retro.test.ts (AC12)
- ✓ **approve on GitHub repo**: retro.test.ts (AC13); its wait loop has a precedence bug (suggestion)
- ✓ **approve on local repo**: retro.test.ts (AC14)
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15)
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: Folded into the AC6 test: assert s.store.spentSince(0) >= 0.02
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts (R19)

### Blocking

- **A failed or empty revision leaves the proposal stuck under Needs you with no buttons** (`src/features/retro/index.ts`): In the revise route, setProposalState(id, "changes_requested", note) rewrites the latest proposal item in place before revise() runs. If revise() throws (it returns 0 changes or the model fails), it adds an error item and goes back to proposal_review, but it never adds a new pending proposal item. public/js/features/retro.js only shows the buttons when `s === "pending"` and the status is proposal_review. So after that error, the ticket shows no Approve, Send back or Reject buttons, even though the error text says "reject it or send feedback again". The same happens after a restart while proposing, since afterRestart returns the ticket to proposal_review. The plan says this path must "keep the previous changes, and return to proposal_review" so the user can decide again. Fix: in the catch, re-add (or restore to `pending`) the previous proposal item for the changes kept in retro_proposal. Alternatively, have the UI show the buttons on the latest proposal item whenever the ticket is in proposal_review. Add a test for revise returning no changes.

### Suggestions

- **The wait loop in the AC13 test can spin forever** (`test/features/retro/retro.test.ts`): `for (let i = 0; i < 100 && status === "shipping" || status === "done"; i++)` parses as `(i < 100 && shipping) || done`. If the ticket stays in `done` (for example, afterDone returns early because the diff is empty), the loop never ends and the test hangs instead of failing. Use parentheses: `i < 100 && (status === "shipping" || status === "done")`.
- **Evidence refs are checked with a two-way prefix match** (`src/features/retro/index.ts`): validate keeps an evidence entry when either the entry's ref or a signal's ref is a prefix of the other. So a vague ref like "review" or "C" passes for "review round 1 finding 1" or "CI failure on abc123". The plan says "no ref matches a signal ref (prefix match)". Matching only in the direction where the evidence ref starts with a signal ref would hold R8 more tightly.

## Round 2: 1 blocking, sent back to the build

2026-12-13 20:15:06 UTC · strong (high), opus

The change follows the plan closely. There is an openTicket refactor, plus record, instructions, prompts and the retro feature, and the trigger, validation, redaction, approve/revise/reject route, PR note, UI, docs and tests are all present. Every acceptance criterion and every planned test has code behind it. One real bug blocks: proposal tickets are opened in phase "retro", and that phase has no tools. So any later CI-fix, PR-comment, conflict or follow-up run on an approved proposal PR runs in that phase and can't do anything. That breaks R15's "later review comments or CI handling follow the existing ship rules".

### Acceptance criteria

- ✓ **AC1**: retro on.status ('merged' + enabled + not a proposal) → retroFor; test 'merged with friction starts one retro (AC1)'
- ✓ **AC2**: retroFor returns before ask when frictionOf is empty; test 'merged without friction: no query, no cost, no ticket (AC2)'
- ✓ **AC3**: `!s.enabled` guard; app.ts checks that RETRO is on or off; test 'RETRO=off: no query on merge (AC3)'
- ✓ **AC4**: Only `st === "merged"` triggers; test 'pr_closed / cancelled: no retro (AC4)' also covers failed and interrupted
- ✓ **AC5**: `row(t.id)` (retro_proposal row) skips proposal tickets; test 'merged proposal ticket: no retro (AC5)'
- ✓ **AC6**: renderProposal shows file, action, reason, fenced text, Evidence list; ref 'CI failure on <sha>' from frictionOf; test 'CI-fix evidence shown… (AC6)'
- ✓ **AC7**: validate: MAX_CHANGES 3, allowedTarget, evidence must match a signal ref, 8-line/600-char limit; test 'validate drops… (AC7, AC17)'
- ✓ **AC8**: validate drops normalized text already in existing instruction files; test 'validate drops text already in CLAUDE.md (AC8)'
- ✓ **AC9**: pendingTexts (proposal_review/proposing, same repo) fed to prompt and validate; test '…pending in another proposal… (AC9)'
- ✓ **AC10**: retro item 'Proposed nothing.' on source, no open() when 0 changes; test 'empty changes → … (AC10)'
- ✓ **AC11**: route decision 'reject' → proposal_rejected, worktree removed, no writes; test 'reject → proposal_rejected, files unchanged (AC11)'
- ✓ **AC12**: revise(): new proposal item, back to proposal_review, feedback in prompt; test 'revise with "drop change 2"… (AC12)'
- ✓ **AC13**: approve → applyChanges, done, ship afterDone; ship.ts prBody uses retro prNote; test 'approve on GitHub repo… (AC13)' (later CI handling is broken; see the phase finding)
- ✓ **AC14**: approve sets status done (Merge button) without merging; test 'approve on local repo… (AC14)'
- ✓ **AC15**: redact in renderRecord and validate; test 'redact: token in CI log absent… (AC15)'
- ✓ **AC16**: retroFor catch adds error item with meta.retro and leaves status alone; test 'query throws → … (AC16)'
- ✓ **AC17**: allowedTarget rejects ~, absolute, .., and non-instruction files; validate test covers src/x.ts, ~/.claude/CLAUDE.md, ../x, /etc/x, settings.json

### Planned tests

- ✓ **frictionOf: clean record → []**: retro.test.ts
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts; also checks that approvals, the first prompt, pending questions and non-run ship items are not signals
- ✓ **merged with friction starts one retro**: retro.test.ts (AC1)
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4)
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts (AC6), combined with the R21 cost check
- ✓ **validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir**: retro.test.ts (AC7, AC17)
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9), tested through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts (AC11), checks the repo's CLAUDE.md and a clean status
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review**: retro.test.ts (AC12)
- ✓ **approve on GitHub repo → only instruction files changed, PR body contains evidence, base branch unchanged**: retro.test.ts (AC13); its wait loop has a precedence bug (suggestion)
- ✓ **approve on local repo → status done, base branch unchanged until ship()**: retro.test.ts (AC14)
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15)
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: retro.test.ts, asserted inside the AC6 test (`spentSince(0) >= 0.02`)
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts (R19)

### Blocking

- **Proposal tickets keep phase "retro", so ship's CI/comment/conflict runs and follow-ups run a tool-less retro phase** (`src/features/retro/index.ts`): retroFor opens the proposal with `phase: "retro"` and approve never changes it. Ship's fix runs call `core.enqueue(t.id, prompt, { resume: true, label })` without a phase (ship.ts:198). The runner then picks `job.phase ?? ticket.phase` (runner.ts:169), which is the registered `retro` phase: `tools: []` and the RETRO_SCHEMA output. A CI failure, a review comment or a base-branch conflict on the proposal PR would start an agent that can't read or edit files and answers with the retro JSON. The plan says the runner never enqueues this phase. R15 requires later CI and comment handling to follow the existing ship rules. Fix: open the proposal ticket in phase "build" (keep "retro" only for the model picker), or set the phase to "build" on approve before `afterDone`. Add a test that enqueues a ship CI run on an approved proposal and asserts the job's phase.

### Suggestions

- **Evidence ref matching is two-way prefix, so vague refs like "CI" or "r" pass** (`src/features/retro/index.ts`): The plan says an evidence ref must prefix-match a signal ref. The code also accepts any ref that is itself a prefix of a signal ref (`s.ref.startsWith(e.ref)`). So `"C"` or `"review"` counts as evidence, which weakens R8. Matching only `e.ref.startsWith(s.ref)` (or an exact match) would keep refs as precise as the Friction headings ask.
- **AC13 wait loop has an operator-precedence bug that can hang the test** (`test/features/retro/retro.test.ts`): `i < 100 && status === "shipping" || status === "done"` parses as `(i < 100 && shipping) || done`. If the ticket stays in `done`, the loop never ends and the test hangs instead of failing. Wrap the status checks in parentheses.
- **Second test file copies the whole setup and has unused imports** (`test/features/retro/retro-revise.test.ts`): retro-revise.test.ts repeats `setup`, `change`, `git` and the other helpers from retro.test.ts word for word. It also imports `validate`, `frictionOf`, `redact` and `Item`, none of which it uses. Its two tests belong in retro.test.ts, or the setup could move to a shared helper.
- **Source ticket is named but not linked; proposal also appears twice in the conversation** (`public/js/features/retro.js`): R13 asks for a link to the source ticket. The proposal only ends with "From ticket `<id>`" as code text, and the UI never uses the `retroSource` field. Separately, openTicket adds the proposal Markdown as the first `user` item, so it shows once as a user bubble and again as the proposal card. Rendering a clickable link from `retroSource`, and using a short prompt for the user item, would make the card clearer.
- **Reject copies ship's removeWorktree instead of reusing it** (`src/features/retro/index.ts`): The plan says to remove the worktree "with the same helper ship uses after pr_closed". The code repeats ship's `removeWorktree` body inline. It behaves the same, but the two copies can drift apart.

## Round 3: 3 blocking, sent back to the build

2026-12-13 20:17:47 UTC · strong (high), opus

The change mostly does what the spec and plan ask: merge-triggered retro gated on friction, a single redacted model call, validation to instruction files only, proposal tickets with approve/send back/reject, and shipping through the normal ship flow (PR or Merge button). Every AC and planned test has code and a test behind it. One gap: the plan, the new guide page and AC10/AC16 say the retro result or failure shows in the source ticket's Debug tab, but the Debug tab only renders runs, tool calls and checks, so the `retro` and `error` items appear only in the conversation.

### Acceptance criteria

- ✓ **AC1**: retro on.status 'merged' → retroFor; frictionOf maps review findings; test 'merged with friction starts one retro (AC1)'
- ✓ **AC2**: retroFor returns before ask when there are no signals; test 'merged without friction: no query, no cost, no ticket (AC2)'
- ✓ **AC3**: `!s.enabled` guard; app.ts RETRO validated on/off; test 'RETRO=off: no query on merge (AC3)'
- ✓ **AC4**: Only st === 'merged' triggers; test 'pr_closed / cancelled: no retro (AC4)' also covers failed/interrupted
- ✓ **AC5**: The hook skips tickets that have a retro_proposal row; test 'merged proposal ticket: no retro (AC5)'
- ✓ **AC6**: renderProposal shows file/action, reason, fenced text and evidence ref: quote; test 'CI-fix evidence shown…'. The ref names only the commit; the job comes from the quote (see suggestion)
- ✓ **AC7**: validate: MAX_CHANGES 3, MAX_LINES 8, allowedTarget, evidence required; test 'validate drops: >3, disallowed file…'
- ✓ **AC8**: validate compares normalized text with existing files; test 'validate drops text already in CLAUDE.md (AC8)'
- ✓ **AC9**: pendingTexts (proposal_review/proposing, same repo) in the prompt and in validate; test 'validate drops text pending in another proposal…(AC9)'
- ≠ **AC10**: retroFor adds a `retro` item 'Proposed nothing.' and opens no ticket, but the Debug tab (debug.js/buildTree) doesn't render retro items; they appear only in the conversation
- ✓ **AC11**: The reject route sets proposal_rejected and removes the worktree without writing files; test 'reject → proposal_rejected, files unchanged (AC11)'
- ✓ **AC12**: The revise route → proposing → revise() with feedback in the prompt → new pending proposal item → proposal_review; test 'revise with "drop change 2"…(AC12)'
- ✓ **AC13**: approve → applyChanges → done → ship afterDone; ship.ts prBody uses retro prNote; test checks branch diff is CLAUDE.md only, PR body has evidence, main unchanged
- ✓ **AC14**: For a local repo, approve leaves the ticket in done (Merge button); test 'approve on local repo → status done, base unchanged…(AC14)'
- ✓ **AC15**: renderRecord and validate run redact; test 'redact: token in CI log absent from prompt record and from proposal (AC15)'
- ≠ **AC16**: The catch in retroFor adds an error item with meta.retro and leaves the status merged (test 'query throws…'), but the Debug tab doesn't render error items, so the failure isn't visible there as the plan and docs say
- ✓ **AC17**: allowedTarget rejects ~, absolute, .., backslash and non-instruction paths; validate test covers ~/.claude/CLAUDE.md, src/x.ts, ../x, /etc/x, .claude/settings.json

### Planned tests

- ✓ **frictionOf: clean record → []**: retro.test.ts same name
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts same name; the first prompt, the approval, the pending question and the non-run ship item produce no signal
- ✓ **merged with friction starts one retro**: retro.test.ts (AC1)
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4)
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts 'CI-fix evidence shown…(AC6) and cost is logged (R21)'
- ✓ **validate drops: >3, disallowed file (src/x.ts, ~/.claude/CLAUDE.md, ../x), no evidence, unknown ref, new skill dir**: retro.test.ts (AC7, AC17)
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9), end to end through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts (AC11): checks repo CLAUDE.md and git status
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review**: retro.test.ts (AC12); retro-revise.test.ts covers the failure paths
- ✓ **approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged**: retro.test.ts (AC13); its wait loop has a precedence bug (suggestion)
- ✓ **approve on local repo → status done, base branch unchanged until ship()**: retro.test.ts (AC14)
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15)
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: Folded into the AC6 test: spentSince(0) >= 0.02
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts (R19)

### Blocking

- **The retro's result and failure don't appear in the Debug tab** (`public/js/features/debug.js`): AC10 and AC16 (and R17) say the source ticket's Debug record shows that the retro ran and proposed nothing, or that it failed. The plan's manual check and docs/guide/instruction-proposals.md ('the source ticket's Debug tab shows "Proposed nothing."', 'its Debug tab shows the error') say the same. The Debug tab is built only from `run`/`tool`/`check` items (public/js/features/debug/model.js buildTree/nodesOf), so the `retro` item and the `error` item with meta.retro never appear there. The cost card also leaves the retro's cost out. The items are stored and `retro` gets a conversation card, but neither the docs nor the plan's manual check hold. Fix: show retro items (and errors with meta.retro) as a row or card in the Debug tab, or correct the docs and get agreement that the conversation counts as the Debug record.
- **AC10 is changed**: retroFor adds a `retro` item 'Proposed nothing.' and opens no ticket, but the Debug tab (debug.js/buildTree) doesn't render retro items; they appear only in the conversation
- **AC16 is changed**: The catch in retroFor adds an error item with meta.retro and leaves the status merged (test 'query throws…'), but the Debug tab doesn't render error items, so the failure isn't visible there as the plan and docs say

### Suggestions

- **The retro item can describe changes that validation then dropped** (`src/features/retro/index.ts`): In retroFor the item text is `clean(out.summary) || ...`, so when the model says e.g. 'One rule.' but validate drops every change (as in the AC9 test), the source ticket shows 'Retro: One rule.' with proposed: 0. Use 'Proposed nothing.' (or append a note) whenever `changes.length === 0`, so the record clearly shows nothing was proposed.
- **Evidence ref matching accepts vague prefixes** (`src/features/retro/index.ts`): The match is two-way (`s.ref.startsWith(e.ref)`), so an evidence ref like 'CI', 'review' or even 'c' matches a real signal and passes R8's check. Matching only `e.ref.startsWith(s.ref)` (the plan's prefix match) would hold evidence to the names in the record's Friction headings.
- **The CI signal ref names the commit but not the failing job** (`src/features/retro/record.ts`): The ref is `CI failure on <sha>`. AC6 and R8's example want the job named too ('CI failure on commit abc123: <job>'). The job appears only in the item text ('CI failed (windows): …'), so naming it depends on the model's quote, and the AC6 test doesn't assert it. Consider adding the job names to meta when ship records the run, and putting them in the ref.
- **The AC13 wait loop has an operator-precedence bug** (`test/features/retro/retro.test.ts`): `i < 100 && status === "shipping" || status === "done"` parses as `(i < 100 && shipping) || done`, so if the ticket stayed `done` the loop would never end. Add parentheses: `i < 100 && (… === "shipping" || … === "done")`.
- **The test setup is copied into three files, with unused imports** (`test/features/retro/retro-phase.test.ts`): retro-phase.test.ts and retro-revise.test.ts each copy the ~60-line setup() from retro.test.ts and import things they never use (Item, validate, frictionOf, redact). A shared helper module would keep the three in step.

## Round 1: 3 blocking, sent back to the build

2026-12-13 21:45:40 UTC · strong (high), opus

I found one blocking problem. AC10 and AC16 say the result must show in the source ticket's Debug record, but the retro's result and any failure only show in the conversation. The rest of the spec is met. The retro feature, the `openTicket` refactor, the ship PR body hook, the `RETRO` setting, the UI and the docs all follow the plan, and every test the plan names is in place. One departure from the plan is justified: proposal tickets open in phase `build`, not `retro`, and `retro-phase.test.ts` explains why.

### Acceptance criteria

- ✓ **AC1**: retro `on.status` starts `retroFor` on `merged`; `frictionOf` turns review findings into signals; test "merged with friction starts one retro (AC1)"
- ✓ **AC2**: `retroFor` returns before `ask` when there are no signals; test "merged without friction: no query, no cost, no ticket (AC2)" checks prompts, costUsd and proposals
- ✓ **AC3**: app.ts `enabled: retroSetting === "on"`, checked in `on.status`; test "RETRO=off: no query on merge (AC3)"
- ✓ **AC4**: `on.status` reacts only to `merged`; test "pr_closed / cancelled: no retro (AC4)" also covers failed and interrupted
- ✓ **AC5**: `on.status` skips tickets with a `retro_proposal` row; test "merged proposal ticket: no retro (AC5)"
- ✓ **AC6**: `renderProposal` shows file and action, reason, a fenced text block, and evidence as `ref: quote`; the ref is "CI failure on <sha>". Test "CI-fix evidence shown with file, text, reason, CI ref (AC6)"
- ✓ **AC7**: `validate` has a MAX_CHANGES=3 cap, an `allowedTarget` check (CLAUDE.md, imported files, existing skill files only), and drops changes with no evidence. Test "validate drops: >3, disallowed file, …"
- ✓ **AC8**: `validate` drops normalized text already in the existing files; test "validate drops text already in CLAUDE.md (AC8)"
- ✓ **AC9**: `pendingTexts` (status proposal_review or proposing, same repo) goes to the prompt and `validate`; test "validate drops text pending in another proposal for the same repo (AC9)"
- ≠ **AC10**: No ticket is created and a `retro` item "Proposed nothing." is added (test AC10). But it appears only in the conversation: debug.js draws runs, checks and the timeline, and there is no milestone, so the Debug tab doesn't show that the retro ran.
- ✓ **AC11**: reject branch of the `/proposal` route: state `rejected`, status `proposal_rejected`, worktree removed; test "reject → proposal_rejected, files unchanged (AC11)"
- ✓ **AC12**: `revise()` sends the previous proposal and the note to the model, adds a new pending `proposal` item, then status `proposal_review`; test "revise with \"drop change 2\" … (AC12)"
- ✓ **AC13**: approve → `applyChanges`, `done`, ship `afterDone` opens the PR; `prBody` uses the retro `prNote`. Test "approve on GitHub repo …" checks the branch diff is only CLAUDE.md, the body has the evidence, and main is unchanged
- ✓ **AC14**: approve leaves the ticket `done` (shippable, Merge button) for a non-GitHub repo; test "approve on local repo → status done, base unchanged until ship() (AC14)"
- ✓ **AC15**: `redact` runs in `renderRecord` and on every field in `validate`; test "redact: token in CI log absent from prompt record and from proposal (AC15)"
- ≠ **AC16**: The source stays merged, no proposal is created, and an `error` item with `meta.retro` is added (test AC16). The failure is not in the Debug tab: debug.js doesn't draw error items and there is no milestone.
- ✓ **AC17**: `allowedTarget` rejects `~`, absolute paths, `..`, backslashes, src and settings files; covered by the cases in the `validate drops` test

### Planned tests

- ✓ **frictionOf: clean record → []**: retro.test.ts, same name
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts, same name; the expected kinds list leaves out the approval, the first prompt, the pending question and the non-run ship item
- ✓ **merged with friction starts one retro (AC1)**: retro.test.ts
- ✓ **merged without friction: no query, no cost, no ticket (AC2)**: retro.test.ts
- ✓ **RETRO=off: no query on merge (AC3)**: retro.test.ts
- ✓ **pr_closed / cancelled: no retro (AC4)**: retro.test.ts
- ✓ **merged proposal ticket: no retro (AC5)**: retro.test.ts
- ✓ **CI-fix evidence shown with file, text, reason, CI ref (AC6)**: retro.test.ts "CI-fix evidence … (AC6) and cost is logged (R21)"
- ✓ **validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17)**: retro.test.ts; covers src/x.ts, ~/.claude/CLAUDE.md, ../x, /etc/x, a new skill dir, settings.json and >8 lines
- ✓ **validate drops text already in CLAUDE.md (AC8)**: retro.test.ts
- ✓ **validate drops text pending in another proposal for the same repo (AC9)**: retro.test.ts; end to end through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket (AC10)**: retro.test.ts
- ✓ **reject → proposal_rejected, worktree files unchanged (AC11)**: retro.test.ts "reject → proposal_rejected, files unchanged (AC11)"; checks the repo's CLAUDE.md and that git status is clean
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12)**: retro.test.ts; retro-revise.test.ts adds the empty-revision and failed-revision cases
- ✓ **approve on GitHub repo → only instruction files changed, PR body contains evidence, base branch unchanged (AC13)**: retro.test.ts; the wait loop's precedence bug can hang the test (see findings)
- ✓ **approve on local repo → status done, base branch unchanged until ship() (AC14)**: retro.test.ts
- ✓ **redact: token in CI log absent from prompt record and from proposal (AC15)**: retro.test.ts; also checks that a 40-hex SHA survives
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal (AC16)**: retro.test.ts
- ✓ **cost of retro logged to spentSince (R21)**: Folded into the AC6 test: `assert.ok(s.store.spentSince(0) >= 0.02)`
- ✓ **no CLAUDE.md → append creates it (R19)**: retro.test.ts

### Blocking

- **The retro's result and failure don't show in the source ticket's Debug tab (AC10, AC16, R17)** (`public/js/features/debug.js`): `retroFor` records its result as a `retro` item and a failure as an `error` item with `meta.retro`. `public/js/features/retro.js` draws the `retro` item in the conversation only. `renderDebug` in debug.js only draws runs, checks rows and the status timeline, and `retroFor` adds no milestone to the source ticket. So the Debug tab shows nothing for either case. The spec asks for this in AC10 ("Debug record shows the retro ran and proposed nothing"), AC16 and R17. The plan's manual check ("the source ticket's Debug tab shows the `retro` item") would fail. docs/guide/instruction-proposals.md says the Debug tab shows "Proposed nothing." and the error, which is not true. The retro's cost also isn't in the Debug cost card. The tests only check that the items exist in the store. Fix: add a `milestone(source.id, …)` for each outcome ("retro: proposed nothing", "retro: N changes proposed", "retro failed") so it appears in the timeline, or teach debug.js to draw `retro` and `error`+`meta.retro` items.
- **AC10 is changed**: No ticket is created and a `retro` item "Proposed nothing." is added (test AC10). But it appears only in the conversation: debug.js draws runs, checks and the timeline, and there is no milestone, so the Debug tab doesn't show that the retro ran.
- **AC16 is changed**: The source stays merged, no proposal is created, and an `error` item with `meta.retro` is added (test AC16). The failure is not in the Debug tab: debug.js doesn't draw error items and there is no milestone.

### Suggestions

- **The AC13 wait loop can spin forever** (`test/features/retro/retro.test.ts`): `for (let i = 0; i < 100 && status === "shipping" || status === "done"; i++)` is parsed as `(i < 100 && shipping) || done`. If the ticket stays `done` (for example `afterDone` returns early because the diff is empty), the loop never ends and the test hangs instead of failing. Add brackets: `i < 100 && (status === "shipping" || status === "done")`.
- **The evidence ref check matches in both directions and is too loose** (`src/features/retro/index.ts`): `validate` accepts an evidence ref when it is a prefix of a signal ref, not only the other way round. A ref like "c", "check" or "review" therefore matches `check (fix round 0)`, `conflict resolution` or `review round 1 finding 1`. That weakens R8's "names the record entries". The plan asked for one direction only: the model's ref must start with a signal ref. Consider requiring that `e.ref` starts with `s.ref`.
- **The retro item can show the model's summary when nothing was proposed** (`src/features/retro/index.ts`): The `retro` item's text is `clean(out.summary) || …`. When `validate` drops every change (already stated, already pending, no evidence), the card still shows the model's summary, e.g. "One rule." (the AC9 test produces exactly this), while `meta.proposed` is 0. The UI card shows only the text and the cost, so the user is told a rule was proposed when none was. When `changes.length === 0`, use "Proposed nothing." or add the count ("… — proposed nothing").
- **The proposal ticket shows the proposal twice** (`src/features/tickets/index.ts`): `openTicket` always adds a `user` item with `prompt`. For a proposal ticket the prompt is the full proposal Markdown, so the conversation shows it once as a user message and again as the `proposal` card. Consider a short prompt (e.g. "Instruction proposal from ticket <id>") or skipping the user item when `status` is given.
- **The test setup is copied into three files** (`test/features/retro/retro-phase.test.ts`): retro.test.ts, retro-revise.test.ts and retro-phase.test.ts each have an identical ~70-line `setup()`, plus imports they don't use (`Item`, `validate`, `frictionOf`, `redact`). A shared helper in test/features/retro/ (as test/lab.ts does for the lab) would keep the three in step.

## Round 1: passed

2026-12-13 21:51:00 UTC · strong (high), opus

The change does what the spec and plan ask. When a ticket merges with friction in its record, one model call proposes changes to the repo's instructions. Proposals are validated, redacted, delivered as Needs-you tickets with Approve, Send back and Reject, and shipped through the normal ship flow. Each acceptance criterion and each planned test is covered by code and a test. There is one deliberate departure: proposal tickets are opened in phase "build" instead of "retro". It is justified and tested, so later CI or comment runs on the proposal PR get normal tools. I found only non-blocking suggestions.

### Acceptance criteria

- ✓ **AC1**: retro `on.status` starts `retroFor` on "merged" when enabled; `frictionOf` turns a review finding into a signal. Test "merged with friction starts one retro (AC1)".
- ✓ **AC2**: `retroFor` returns before `ask` when `frictionOf` is empty. Test "merged without friction: no query, no cost, no ticket (AC2)".
- ✓ **AC3**: app.ts: RETRO must be on or off; `enabled: retroSetting === "on"`; `on.status` returns when `!s.enabled`. Test "RETRO=off: no query on merge (AC3)".
- ✓ **AC4**: `on.status` acts only on `st === "merged"`. Test "pr_closed / cancelled: no retro (AC4)" also covers failed and interrupted.
- ✓ **AC5**: `on.status` returns when the ticket has a `retro_proposal` row (`row(t.id)`). Test "merged proposal ticket: no retro (AC5)".
- ✓ **AC6**: prompts.ts `renderProposal` shows file/action, reason, fenced text and an Evidence list of `ref: quote`; the CI signal ref is "CI failure on <sha>". Test "CI-fix evidence shown with file, text, reason, CI ref (AC6)".
- ✓ **AC7**: `validate`: MAX_CHANGES 3, `allowedTarget` (CLAUDE.md, imports, existing skill files), and at least one evidence entry matching a signal ref. Test "validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir".
- ✓ **AC8**: `validate` drops normalized text already in `inst.files`. Test "validate drops text already in CLAUDE.md (AC8)".
- ✓ **AC9**: `pendingTexts(repo)` covers proposal_review and proposing rows; the texts go into the prompt's "do not repeat these" and into `validate`. Test "validate drops text pending in another proposal for the same repo (AC9)".
- ✓ **AC10**: `retroFor` adds a `retro` item ("Proposed nothing." when there is no summary, meta.proposed 0) and returns before `open`; debug.js `retroCard` shows it. Tests "empty changes → retro item…" and retro-debug.test.ts.
- ✓ **AC11**: The reject route sets proposal_rejected, marks the item rejected and removes the worktree; nothing is written. Test "reject → proposal_rejected, files unchanged (AC11)".
- ✓ **AC12**: The revise route moves to proposing, then `revise()` calls `ask` with `{previous, note}`, adds a new pending proposal item and returns to proposal_review. Test "revise with \"drop change 2\"…" plus retro-revise.test.ts for the empty and failure paths.
- ✓ **AC13**: Approve runs `applyChanges` in the worktree, then setStatus done and `ship.afterDone`, which pushes and opens the PR. ship.ts `prBody` uses retro `prNote` (proposal with evidence). Test "approve on GitHub repo…" checks the branch diff is only CLAUDE.md, the body has the evidence, and main is unchanged.
- ✓ **AC14**: For a non-GitHub repo `afterDone` returns early, leaving the ticket `done` (Merge button). Test "approve on local repo → status done, base unchanged until ship() (AC14)".
- ✓ **AC15**: record.ts `redact` runs on `renderRecord`; `validate` redacts text, find, reason and quotes, and the summary is cleaned. Test "redact: token in CI log absent from prompt record and from proposal (AC15)".
- ✓ **AC16**: The `retroFor` catch adds an error item with meta.retro and leaves the status alone; debug.js `retroCard` shows it as failed. Test "query throws → source stays merged…" and retro-debug.test.ts.
- ✓ **AC17**: `allowedTarget` rejects ~, absolute, drive-letter, backslash, `..` and `.` paths, and anything not in `inst.files` (except CLAUDE.md). The "validate drops" test covers src/x.ts, ~/.claude/CLAUDE.md, ../x, /etc/x and .claude/settings.json.

### Planned tests

- ✓ **frictionOf: clean record → []**: retro.test.ts, same name
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts, same name; includes the first prompt, "Approved the spec.", sent-back feedback text, a pending question and a non-run ship item that must not count
- ✓ **merged with friction starts one retro**: retro.test.ts "merged with friction starts one retro (AC1)"
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4), also failed and interrupted
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts "CI-fix evidence shown … (AC6) and cost is logged (R21)"
- ✓ **validate drops: >3, disallowed file (src/x.ts, ~/.claude/CLAUDE.md, ../x), no evidence, unknown ref, new skill dir**: retro.test.ts "validate drops: … (AC7, AC17)", also too many lines and settings.json
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9), end to end through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts "reject → proposal_rejected, files unchanged (AC11)"; checks the repo's CLAUDE.md and a clean git status
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review**: retro.test.ts (AC12); retro-revise.test.ts adds the empty-revision and failure cases
- ✓ **approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged**: retro.test.ts (AC13); wait-loop precedence noted as a suggestion
- ✓ **approve on local repo → status done, base branch unchanged until ship()**: retro.test.ts (AC14)
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15), also SHA kept and API_KEY/Bearer redacted
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: Folded into the AC6 test: `assert.ok(s.store.spentSince(0) >= 0.02)`
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts "no CLAUDE.md → append creates it (R19)"

### Suggestions

- **Evidence ref matching also accepts a prefix in the other direction, so very short refs count as evidence** (`src/features/retro/index.ts`): `validate` keeps an evidence entry when `s.ref.startsWith(e.ref)` as well as when `e.ref.startsWith(s.ref)`. A model ref like "c" or "re" therefore matches "CI failure on …", "check (…)" or "review round …". The ref "review round 1 finding 1" also matches "review round 1 finding 12". The plan asked for a prefix match on the signal ref. Matching only `e.ref.startsWith(s.ref)` (or exact matches) would hold R8 more tightly.
- **A non-success result's cost isn't charged** (`src/features/retro/index.ts`): `ask` throws on `msg.subtype !== "success"` before it adds `total_cost_usd` to the ticket. A model error after spending tokens (for example error_max_turns) therefore never reaches cost_log or the header spend (R21). Recording the cost before throwing would fix this.
- **The AC13 wait loop has an operator-precedence bug** (`test/features/retro/retro.test.ts`): The loop is `for (let i = 0; i < 100 && status === "shipping" || status === "done"; i++)`, which parses as `(i<100 && shipping) || done`. If the ticket ever stays in `done`, the loop never ends and the test hangs instead of failing. It should be `i < 100 && (… === "shipping" || … === "done")`.
- **The test setup is copied into three files, with unused imports** (`test/features/retro/retro-phase.test.ts`): retro.test.ts, retro-phase.test.ts and retro-revise.test.ts each carry an identical ~70-line `setup()`. The latter two also import `Item`, `validate`, `frictionOf`, `redact` and `MODELS` without using them. Moving `setup` into a shared helper (as `test/lab.ts` does) would keep the three in sync.
- **The proposal ticket's conversation shows the proposal twice** (`src/features/retro/index.ts`): `openTicket` adds the prompt as the first `user` item, and here the prompt is the full rendered proposal. `retroFor` then adds a `proposal` item with the same text. `repeatsAssistant` only de-duplicates `assistant` items, so the user sees the proposal once as a plain message and again as the decision card. A short prompt such as "Instruction proposal from ticket X" would avoid the repeat.
- **The source ticket is named but not linked** (`public/js/features/retro.js`): R13 says the proposal links to the source ticket. The proposal text ends with "From ticket `t-…`: title", as the plan specifies, and `fields.retroSource` is exposed, but the UI does not use it to make a clickable link. Rendering a link from `retroSource` (via drawer `select`) would satisfy R13 literally.
- **Reject re-implements ship's removeWorktree** (`src/features/retro/index.ts`): The plan said to use the same helper ship uses after pr_closed. The reject branch repeats the `labGit(t.repo)("worktree","remove","--force", …)` logic inline because `removeWorktree` isn't exported. The behaviour is the same, but exposing it on ship's `api` would avoid drift.

## Round 1: 1 blocking, sent back to the build

2026-12-13 21:56:24 UTC · strong (high), opus

The server side is complete and well tested. It covers the trigger, the friction signals, redaction, validation, the proposal ticket, the approve, send back and reject routes, the PR body and the RETRO setting. Every acceptance criterion and every planned test is there. One departure from the plan is justified: proposal tickets use phase "build", and retro-phase.test.ts shows why (later CI runs must be build runs). The UI is the blocker. The drawer now opens on the Now screen, and retro.js registers no Now screen for proposal_review. So a proposal shows an empty "Approve proposal" screen with no buttons, and its text and buttons appear only under History.

### Acceptance criteria

- ✓ **AC1**: retro on.status on "merged" → retroFor (src/features/retro/index.ts); test "merged with friction starts one retro (AC1)"
- ✓ **AC2**: retroFor returns early when frictionOf is empty: no query, no item; test "merged without friction: no query, no cost, no ticket (AC2)"
- ✓ **AC3**: `!s.enabled` guard in on.status; RETRO validated in src/app.ts; test "RETRO=off: no query on merge (AC3)"
- ✓ **AC4**: Only st === "merged" triggers; test "pr_closed / cancelled: no retro (AC4)" also covers failed and interrupted
- ✓ **AC5**: `row(t.id)` guard (the proposal ticket has a retro_proposal row); test "merged proposal ticket: no retro (AC5)"
- ✓ **AC6**: renderProposal shows file/action, reason, fenced text and Evidence refs; the CI ref is `CI failure on <sha>` and the record includes the job names from the ship item text; test "CI-fix evidence shown with file, text, reason, CI ref (AC6)". In the UI it is only visible under History (see finding).
- ✓ **AC7**: validate: MAX_CHANGES=3, allowedTarget, evidence filtered against signal refs; test "validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir"
- ✓ **AC8**: validate drops normalized text contained in existing instruction files; test "validate drops text already in CLAUDE.md (AC8)"
- ✓ **AC9**: pendingTexts (proposal_review/proposing rows of the same repo) are sent to the prompt and checked in validate; test "validate drops text pending in another proposal for the same repo (AC9)"
- ✓ **AC10**: A retro item "Proposed nothing." with meta.proposed 0 is added and no ticket is opened; debug.js retroCard shows it; test "empty changes → retro item \"Proposed nothing.\", no ticket (AC10)"
- ✓ **AC11**: Reject route → proposal_rejected and worktree removed; test "reject → proposal_rejected, files unchanged (AC11)"
- ✓ **AC12**: Revise route → proposing, ask with feedback, new pending proposal item, back to proposal_review; test "revise with \"drop change 2\" …(AC12)"
- ✓ **AC13**: Approve → applyChanges in the worktree, done, ship afterDone → PR; ship.ts prBody uses retro prNote (evidence included); test "approve on GitHub repo … (AC13)" checks the branch diff is CLAUDE.md only and main is unchanged. The audit trail goes into the PR too, as the plan flagged.
- ✓ **AC14**: Approve leaves the status done (Merge button), nothing merged; test "approve on local repo → status done, base unchanged until ship() (AC14)"
- ✓ **AC15**: redact is applied in renderRecord and to every validated field; test "redact: token in CI log absent from prompt record and from proposal (AC15)"
- ✓ **AC16**: The catch in retroFor adds an error item with meta.retro and leaves the status alone; debug.js retroCard lists it; test "query throws → source stays merged … (AC16)"
- ✓ **AC17**: allowedTarget rejects ~, absolute, .., backslash and anything not CLAUDE.md, an imported file or an existing skill file; applyChanges rechecks the path; validate test covers src/x.ts, ~/.claude/CLAUDE.md, ../x, /etc/x and .claude/settings.json

### Planned tests

- ✓ **frictionOf: clean record → []**: test/features/retro/retro.test.ts
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts: an exact kind list also shows that approvals, the first prompt, the pending question and non-run ship items are not signals
- ✓ **merged with friction starts one retro**: retro.test.ts (AC1)
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4)
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts "CI-fix evidence shown … (AC6) and cost is logged (R21)"
- ✓ **validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir**: retro.test.ts (AC7, AC17)
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9): end-to-end through a second merge
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts (AC11)
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review**: retro.test.ts (AC12)
- ✓ **approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged**: retro.test.ts (AC13). The wait loop has a precedence bug (see finding).
- ✓ **approve on local repo → status done, base branch unchanged until ship()**: retro.test.ts (AC14)
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15)
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: Folded into the AC6 test: `s.store.spentSince(0) >= 0.02`
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts "no CLAUDE.md → append creates it (R19)"

### Blocking

- **The proposal and its buttons are missing from the Now screen, which is where the ticket opens** (`public/js/features/retro.js`): In the current drawer (public/js/core/drawer.js), a ticket always opens on Now. Decisions are shown there through registerNow; for example, gates.js docNow renders the spec with Approve and Send back in #now-bar. History no longer pins cards with the `decision` class. retro.js copied the old gates pattern: it calls registerItem("proposal") and adds `decision`, but never calls registerNow("proposal_review", …). As a result, clicking a proposal in Needs you shows only the generic "Your turn: Approve proposal" with an empty body. The proposal text and the Approve, Send back and Reject buttons are only under History. That is not 'the way a spec is shown' (R13), and it departs from plan step 8, which says to model the pinned decision on gates.js. Fix: register a Now screen for proposal_review that renders the latest proposal item's Markdown, with the feedback box and the three buttons in `bar`. Optionally also register one for `proposing`, using activityNow or a short line.

### Suggestions

- **A wait loop in the AC13 test can spin forever** (`test/features/retro/retro.test.ts`): `for (let i = 0; i < 100 && status === "shipping" || status === "done"; i++)` parses as `(i < 100 && shipping) || done`. If the ticket stays in `done`, for example because afterDone never opens the PR, the loop never ends and the test hangs instead of failing. Add parentheses: `i < 100 && (status === "shipping" || status === "done")`.
- **The evidence-ref check accepts very short refs** (`src/features/retro/index.ts`): validate keeps evidence when either ref is a prefix of the other (`s.ref.startsWith(e.ref)`). A ref like "C" or "r" therefore matches "CI failure on abc123" or "review round 1 finding 1", which weakens R8 ('names the record entries'). Matching only `e.ref.startsWith(s.ref)` would be stricter, as would requiring the full signal ref to appear.
- **The reason is not held to one line** (`src/features/retro/index.ts`): R13 asks for a one-line reason. validate trims the reason but does not collapse newlines or cap its length, so a multi-line reason would be shown as is. Replacing newlines with spaces, or dropping or truncating long reasons, would enforce it.

## Round 2: passed

2026-12-13 21:59:46 UTC · strong (high), opus

The retro feature does what the spec and plan ask. A merge with friction makes one redacted model call. The proposal is validated (allowed targets, evidence, length, dedup against existing and pending text, at most 3 changes) and arrives as a Needs-you ticket with Approve / Send back / Reject. Approving writes exactly the approved changes on the ticket's own branch, then ships it the normal way. Every acceptance criterion has code and a test behind it. The one departure from the plan (proposal tickets use phase "build", not "retro") is deliberate and has its own test. What's left are robustness suggestions; none of them blocks.

### Acceptance criteria

- ✓ **AC1**: retro on.status starts retroFor on "merged" when enabled (src/features/retro/index.ts); frictionOf maps each review finding to a signal; test "merged with friction starts one retro (AC1)"
- ✓ **AC2**: retroFor returns before any query when frictionOf is empty; test "merged without friction: no query, no cost, no ticket (AC2)" checks prompts, costUsd and proposals
- ✓ **AC3**: on.status checks s.enabled; app.ts sets enabled from RETRO and rejects values other than on/off; test "RETRO=off: no query on merge (AC3)"
- ✓ **AC4**: Only st === "merged" triggers; test "pr_closed / cancelled: no retro (AC4)" also covers failed and interrupted
- ✓ **AC5**: on.status skips tickets that have a retro_proposal row; test "merged proposal ticket: no retro (AC5)"
- ✓ **AC6**: renderProposal shows `### N. file (action)`, the reason, the fenced text and an Evidence list; the CI signal ref is `CI failure on <sha>` and renderRecord adds what came next; test "CI-fix evidence shown with file, text, reason, CI ref (AC6)"
- ✓ **AC7**: validate keeps at most MAX_CHANGES=3 and drops changes that fail allowedTarget or have no evidence matching a signal ref; test "validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir"
- ✓ **AC8**: validate drops text whose normalized form is contained in the existing instruction files; test "validate drops text already in CLAUDE.md (AC8)"
- ✓ **AC9**: pendingTexts reads proposals in proposal_review/proposing for the same repo; they go into the prompt under "do not repeat these" and validate filters them; test "validate drops text pending in another proposal for the same repo (AC9)"
- ✓ **AC10**: A retro item "Proposed nothing." is added and no ticket is opened when changes is empty; debug.js retroCard shows it; test "empty changes → retro item..."
- ✓ **AC11**: The reject branch of POST /api/tickets/:id/proposal sets proposal_rejected and removes the worktree; test "reject → proposal_rejected, files unchanged (AC11)"
- ✓ **AC12**: revise() reruns ask with {previous, note}, validates, adds a new pending proposal item and returns to proposal_review; test "revise with \"drop change 2\"..."
- ✓ **AC13**: approve runs applyChanges, sets done, then ship.afterDone opens the PR; ship.ts prBody uses retro prNote with the evidence; test "approve on GitHub repo..." checks diff = CLAUDE.md only, evidence in the body and main unchanged
- ✓ **AC14**: afterDone does nothing for non-GitHub repos, so the ticket rests in done (Merge button in ship.js); test "approve on local repo..." checks status done and the base checkout unchanged
- ✓ **AC15**: renderRecord redacts the whole record; validate redacts text, find, reason and quotes; test "redact: token in CI log absent from prompt record and from proposal (AC15)"
- ✓ **AC16**: retroFor's catch adds an error item with meta.retro and leaves the status alone; debug.js retroCard shows it; test "query throws → source stays merged..."
- ✓ **AC17**: allowedTarget rejects ~, absolute, .., backslash and any file that isn't CLAUDE.md, an import or an existing skill file; the validate test covers ~/.claude/CLAUDE.md, src/x.ts and .claude/settings.json

### Planned tests

- ✓ **frictionOf: clean record → []**: test/features/retro/retro.test.ts
- ✓ **frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each**: retro.test.ts; also checks that the first prompt, the approvals, the pending question and the non-run ship item are not signals
- ✓ **merged with friction starts one retro**: retro.test.ts (AC1)
- ✓ **merged without friction: no query, no cost, no ticket**: retro.test.ts (AC2)
- ✓ **RETRO=off: no query on merge**: retro.test.ts (AC3)
- ✓ **pr_closed / cancelled: no retro**: retro.test.ts (AC4)
- ✓ **merged proposal ticket: no retro**: retro.test.ts (AC5)
- ✓ **CI-fix evidence shown with file, text, reason, CI ref**: retro.test.ts "CI-fix evidence ... (AC6) and cost is logged (R21)"
- ✓ **validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir**: retro.test.ts (AC7, AC17), including ~/.claude/CLAUDE.md, src/x.ts, ../x and .claude/skills/new
- ✓ **validate drops text already in CLAUDE.md**: retro.test.ts (AC8)
- ✓ **validate drops text pending in another proposal for the same repo**: retro.test.ts (AC9), as an integration test through two merges
- ✓ **empty changes → retro item "Proposed nothing.", no ticket**: retro.test.ts (AC10)
- ✓ **reject → proposal_rejected, worktree files unchanged**: retro.test.ts (AC11)
- ✓ **revise with "drop change 2" → new proposal item without it, back in proposal_review**: retro.test.ts (AC12)
- ✓ **approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged**: retro.test.ts (AC13); its wait loop has a precedence bug (see findings)
- ✓ **approve on local repo → status done, base branch unchanged until ship()**: retro.test.ts (AC14): status done, base CLAUDE.md unchanged, worktree changed
- ✓ **redact: token in CI log absent from prompt record and from proposal**: retro.test.ts (AC15)
- ✓ **query throws → source stays merged, error item with meta.retro, no proposal**: retro.test.ts (AC16)
- ✓ **cost of retro logged to spentSince**: Folded into the AC6 test: assert s.store.spentSince(0) >= 0.02
- ✓ **no CLAUDE.md → append creates it**: retro.test.ts "no CLAUDE.md → append creates it (R19)"

### Suggestions

- **applyChanges follows symlinks, so an instruction file linked outside the repo would be written through** (`src/features/retro/index.ts`): applyChanges calls fs.readFileSync/fs.writeFileSync on path.join(worktree, file). If a repo's CLAUDE.md (or an imported file) is a symlink to something outside the worktree, for example the user's ~/.claude/CLAUDE.md, an approved append would write through the link. That would break R6/AC17. The case is rare but cheap to rule out: lstat the target, or check that fs.realpathSync of its parent stays inside the worktree, and refuse otherwise.
- **Evidence ref matching works in both directions, so very short refs pass** (`src/features/retro/index.ts`): validate keeps an evidence entry when e.ref starts with a signal ref OR a signal ref starts with e.ref. A ref like "c" or "CI" then matches "check (fix round 1)", "conflict resolution" or "CI failure on …", which weakens R8's "names the record entries". Matching one way only (e.ref.startsWith(signal.ref)) or requiring a minimum length would keep the rule strict.
- **renderProposal uses a fixed ``` fence instead of core/markdown's fenced()** (`src/features/retro/prompts.ts`): If a proposed text or find string contains ``` (for example a command example in a skill), the fixed fence closes early and the proposal renders wrong on the ticket and in the PR body. src/core/markdown.ts already exports fenced() for agent output; the same applies to the instruction files in retroPrompt.
- **Lab-generated user items such as "Continue: build" count as follow-up friction** (`src/features/retro/record.ts`): frictionOf leaves out only the first user item, items starting with "Approved the ", and sent-back feedback. The runner's continueHeld adds a `user` item "Continue: <label>" after the cost cap, and that becomes a follow-up signal, so a retro runs (and costs money) for a ticket whose only "friction" was a cost-cap continue. Consider leaving those out too.
- **The AC13 wait loop can hang instead of failing** (`test/features/retro/retro.test.ts`): `for (let i = 0; i < 100 && status === "shipping" || status === "done"; i++)` parses as `(i < 100 && shipping) || done`. If afterDone ever fails to ship, so the ticket stays "done", the loop never ends and the test hangs rather than failing. Bracket the status check: `i < 100 && (… === "shipping" || … === "done")`.
- **The diff carries many changes unrelated to the retro; confirm the base**: Besides the retro, the diff includes the Now/History drawer redesign, the MAX_TICKET_USD cost cap, `npm run link`, `gh run view` branch lookups, tableCell, the checks retry route and docs for all of these. The retro UI relies on registerNow/activityNow, so these probably came from main after the plan was written. If so the diff base is just stale; if not, they are out of scope for this ticket.
