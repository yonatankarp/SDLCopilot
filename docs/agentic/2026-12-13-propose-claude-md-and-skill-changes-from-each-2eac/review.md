# Review: Propose CLAUDE.md and skill changes from each merged ticket

| | |
|---|---|
| Ticket | `t-mxlx6jlt-2eac` |
| Rounds | 3 |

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
