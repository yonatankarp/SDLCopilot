# Plan: Propose CLAUDE.md and skill changes from each merged ticket

| | |
|---|---|
| Ticket | `t-mxlx6jlt-2eac` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 2 |

## Plan

## Goal
Add a `retro` feature. When a ticket merges, it reads that ticket's record. If the record has friction in it, a single model call proposes at most 3 changes to the repo's own instructions, each with evidence. A proposal arrives as a new ticket under **Needs you**. On approval the lab writes exactly the approved changes and ships them through the normal ship flow. Nothing reaches the default branch except through that ship.

## Changes

1. **`src/features/tickets/index.ts`**: move the body of the `POST /api/tickets` handler, from `fetchClone` through `lab.core.milestone(id, "ticket created")`, into an exported function:
   ```ts
   openTicket(deps: { lab, repos, worktreeRoot }, input: { repo, title, prompt, body, status?: string, phase?: string }): Ticket
   ```
   - When `status` is given, the function skips `lab.begin`. It creates the ticket in that status and phase, and does not enqueue anything or install dependencies.
   - Otherwise it behaves exactly as today. The POST handler then calls `openTicket` and does the install-and-enqueue part.
   - Models are `ticketModels(undefined, lab.core.models)` when none are given.

2. **`src/features/retro/record.ts`** (new). Everything here is pure.
   - `type Signal = { kind: "review" | "check" | "ci" | "comments" | "conflict" | "question" | "followup" | "sentback"; ref: string; text: string }`.
   - `frictionOf(items: Item[]): Signal[]` turns each record item into a signal as follows:

     | Record item | Signal | ref |
     |---|---|---|
     | `review` item with `meta.findings.length > 0` | one `review` per finding | `review round R finding N` |
     | `check` with `meta.passed === false` | `check` | `check (fix round N)` |
     | `ship` with `meta.run && meta.watch === "ci"` | `ci` | `CI failure on <meta.sha>` |
     | `ship` with `meta.run && meta.watch === "comments"` | `comments` | `PR comments` |
     | `ship` with `meta.run && meta.watch === "conflict"` | `conflict` | `conflict resolution` |
     | `request` with `meta.tool === "AskUserQuestion"` and `meta.state !== "pending"` | `question` | `question` |
     | `spec`/`plan` with `meta.state === "changes_requested"` | `sentback` | `spec sent back` (or `plan sent back`), using `meta.feedback` |
     | `user` item that is not the first `user` item, does not start with `"Approved the "`, and whose text is not some `changes_requested` doc's `meta.feedback` | `followup` | `follow-up` |

   - `renderRecord(ticket, items, signals): string` builds Markdown. It contains the ticket title and prompt, then the spec and plan text, then one section per signal. Each section is followed by the next build, `ship` or `check` item, which shows the fix. Each item is cut to 2,000 characters and the whole record to 40,000. Everything goes through `redact`.
   - `redact(text: string): string` replaces each of these with `[redacted]`:
     - `ghp_|gho_|ghs_|ghu_|github_pat_` tokens;
     - `sk-[A-Za-z0-9_-]{16,}`;
     - `AKIA[0-9A-Z]{16}`;
     - `xox[abprs]-[\w-]+`;
     - `Bearer\s+[\w.~+/-]+`;
     - PEM private-key blocks;
     - the value after `(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*` (case-insensitive);
     - any `[A-Za-z0-9_-]{32,}` run that has an uppercase letter, a lowercase letter and a digit. This rule leaves 40-hex SHAs intact.

3. **`src/features/retro/instructions.ts`** (new).
   - `readInstructions(repo: string, ref: string): { files: { path: string; text: string }[]; hasClaudeMd: boolean; skills: string[] }`. It uses `git -C repo show ref:<path>` and `git ls-tree -r --name-only ref .claude/skills`, with errors meaning "absent". It reads:
     - `CLAUDE.md`;
     - each `@path` line it imports, one level deep and relative to the repo root;
     - every file under `.claude/skills/<name>/`.

     `skills` holds the skill names.
   - `allowedTarget(path, inst): boolean` returns true for:
     - `CLAUDE.md`;
     - an imported path;
     - a path under `.claude/skills/<existing name>/` that exists.

     It never allows `~`, absolute paths, or `..`.

4. **`src/features/retro/prompts.ts`** (new).
   - `RETRO_SCHEMA`: `{ summary: string, changes: [{ file, action: "append"|"replace", find: string, text, reason, evidence: [{ ref, quote }] }] }`.
   - `retroPrompt(record, inst, pending: string[], feedback?: { previous: string; note: string })` gives the model the rules from R5 to R11. It contains:
     - the current instruction files, verbatim;
     - the pending proposals' change texts, under "do not repeat these";
     - the record.

     It asks for at most 3 changes of at most 8 lines each. Every change must have evidence refs taken from the record. Changes may not repeat existing or pending text, skills may not be created, and secrets may not appear. An empty `changes` list is a valid answer.
   - `renderProposal(changes, sourceTitle, sourceId): string` is Markdown. For each change it shows:
     - `### N. <file> (append|replace)`;
     - the reason;
     - a fenced block with the text (and the `find` text, for a replace);
     - an `Evidence` list of `ref: quote`.

     It ends with "From ticket `<id>`: <title>".

5. **`src/features/retro/index.ts`** (new). `retro({ enabled, query, open, readInstructions, baseRef }): FeatureFactory` returns a feature named `"retro"`:
   - **Migration:** `CREATE TABLE retro_proposal (ticket_id TEXT PRIMARY KEY, source_id TEXT NOT NULL, repo TEXT NOT NULL, changes TEXT NOT NULL)`.
   - **Phase:** `{ name: "retro", order: 60, tools: [], model: { tier: "balanced", effort: "medium" }, schema: RETRO_SCHEMA }`. It exists for the model picker and `TIER_RETRO` only; the runner never enqueues it.
   - **Statuses:**
     - `proposal_review`: `status("Needs you", "Approve proposal", "attention", { cancellable: true, resting: true })`.
     - `proposing`: `status("Running", "Revising proposal", "active", { afterRestart: "proposal_review" })`.
     - `proposal_rejected`: `status("Stopped", "Rejected", "neutral", {})`.
   - **summary:** `proposal_review` gives `{ line: "an instruction proposal is ready: N changes", action: "Review proposal" }`. `proposing` gives `{ phase: "Revising proposal" }`.
   - **`on.status(ticket, s)`:** when `s === "merged"`, `enabled` is true, and the ticket has no `retro_proposal` row, it calls `void retroFor(ticket).catch(...)`.
   - **`retroFor(source)`:**
     1. Compute `signals = frictionOf(items)`. If there are none, return; no item is added.
     2. Read `inst = readInstructions(repo, baseRef(repo))`, and `pending` = the `changes` of `retro_proposal` rows whose ticket status is `proposal_review` or `proposing` for the same repo.
     3. Call `ask(prompt, source)`.
     4. Filter the result with `validate(changes, inst, pending)`.
     5. Add an item to the **source** ticket: `{ kind: "retro", text: summary or "Proposed nothing.", meta: { costUsd, proposed: n, signals: signals.length } }`.
     6. If `n > 0`, call `open({ repo, title: "Instructions from: " + source.title (cut to 80), prompt: renderProposal(...), body: { retro: source.id }, status: "proposal_review", phase: "retro" })`. Then insert the `retro_proposal` row, add item `{ kind: "proposal", text: renderProposal(...), meta: { state: "pending", changes } }`, and call `milestone(id, "proposal ready")`.
     7. On any throw, add `{ kind: "error", text: "The retro failed: <message>", meta: { retro: true } }` to the source ticket and leave its status alone.
   - **`ask(prompt, ticket)`:** a single `query({ prompt, options: { model, tools: [], maxTurns: 2, outputFormat: { type: "json_schema", schema: RETRO_SCHEMA }, settingSources: [] } })`. `model` comes from `core.models.defaults.retro` and `core.models.tiers`. It reads the `result` message's `structured_output` and `total_cost_usd`, then adds the cost to the charged ticket via `store.updateTicket(id, { costUsd: t.costUsd + cost })`, which logs to `cost_log` for the header spend. It throws if there is no success result.
   - **`validate`:** first runs `redact` on `text`, `find`, `reason` and each quote. It then drops a change when any of these holds:
     - `!allowedTarget(file)`;
     - `file === "CLAUDE.md"` is missing and the action is `replace`;
     - `evidence.length === 0`, or no `ref` matches a signal ref (prefix match);
     - `text` is empty, longer than 600 characters, or longer than 8 lines;
     - the normalized `text` (lowercased, whitespace collapsed) is contained in the normalized existing instruction files or in pending texts;
     - for a `replace`, `find` does not occur exactly once in the current file.

     It keeps the first 3 changes that survive.
   - **Route `POST /api/tickets/:id/proposal`** with body `{ decision: "approve" | "revise" | "reject", feedback?: string }`. It returns 409 unless the status is `proposal_review`, and 400 for `revise` with empty feedback.
     - **reject:** set the proposal item's state to `rejected`, add a `user` item, `setStatus(id, "proposal_rejected")`, and remove the worktree with the same helper ship uses after `pr_closed`.
     - **revise:** set the item's state to `changes_requested` with the feedback, add a `user` item, `setStatus("proposing")`, and rerun `ask`/`validate`. The rerun's prompt gets `feedback: { previous: item text, note }` and is charged to the proposal ticket. Afterwards add a new `proposal` item, update `retro_proposal.changes` and `setStatus("proposal_review")`. If that leaves 0 changes, add an `error` item ("The revision proposed nothing; reject it or send feedback again"), keep the previous changes, and return to `proposal_review`. Any failure also returns to `proposal_review` with an `error` item.
     - **approve:** `applyChanges(worktree, changes)`. An append adds `"\n" + text + "\n"` to the file, creating `CLAUDE.md` if it is absent; a replace swaps the single `find` for `text`. It writes nothing else. Then mark the item `approved`, add a `user` item "Approved the proposal.", call `milestone(id, "proposal approved")` and `setStatus(id, "done")`, then `core.feature("ship")?.afterDone(id)`. If applying throws (a file changed since), add an `error` item and stay in `proposal_review`.
   - **`artifacts`:** `{ "proposal.md": the latest proposal item text plus its state, or null }`.
   - **`fields`:** `{ retroSource: source_id | null }`.
   - **`api`:** `{ prNote(ticketId): string | undefined }`, which returns the latest `proposal` item's text for a proposal ticket.

6. **`src/features/ship/ship.ts`**: in `prBody(t)`, use `core.feature("retro")?.prNote(t.id)` when it is defined, before falling back to `issues()?.prNote(t)` and the cut prompt. The full proposal, evidence included, then lands in the PR description. For a local merge, `afterDone` already leaves the ticket in `done`, which shows the Merge button.

7. **`src/app.ts`**:
   - Declare `let open` before `createLab`.
   - Insert `retro({ enabled: env.RETRO !== "off", query, open: (x) => open(x), readInstructions, baseRef: (repo) => baseRef(repo, repos) })` after `shipping(...)`.
   - After `createLab`, assign `open = (x) => openTicket({ lab, repos, worktreeRoot }, x)`.
   - Validate `RETRO`: it must be unset, `on` or `off`; anything else throws "RETRO must be on or off".

8. **UI**: add a new `public/js/features/retro.js`, modeled on `public/js/features/gates.js` (copy its structure for the pinned spec decision), and add `import "./features/retro.js";` to `public/js/main.js` after the gates import.
   - For status `proposal_review`, it renders the latest `proposal` item's Markdown as the pinned decision, with three buttons that post to `/api/tickets/:id/proposal`: **Approve**, **Send back** (which needs feedback text) and **Reject**.
   - It renders `proposal` items in the conversation like `spec` items.
   - It renders `retro` items as a short card: the summary text and its cost.

   If `gates.js` loads its own stylesheet, reuse `/css/features/gates.css` classes rather than adding a new stylesheet.

9. **Docs:**
   - Add `docs/guide/instruction-proposals.md` with the guide's four sections: What it does, When it happens, What you see and do, and Settings (`RETRO`).
   - Link it in `docs/guide/README.md`.
   - Mention `RETRO` in `docs/guide/configuration.md`.

   `test/docs/docs.test.ts` may check these.

10. **Tests:** `test/features/retro/retro.test.ts`, using `test/lab.ts`'s fakes and the pattern in `test/features/ship/ship.test.ts`. The fake `query` returns a scripted `structured_output`.
    - `frictionOf: clean record → []`
    - `frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each`, which also asserts that approvals and the first prompt are not signals
    - `merged with friction starts one retro` (AC1)
    - `merged without friction: no query, no cost, no ticket` (AC2)
    - `RETRO=off: no query on merge` (AC3)
    - `pr_closed / cancelled: no retro` (AC4)
    - `merged proposal ticket: no retro` (AC5)
    - `CI-fix evidence shown with file, text, reason, CI ref` (AC6)
    - `validate drops: >3, disallowed file (src/x.ts, ~/.claude/CLAUDE.md, ../x), no evidence, unknown ref, new skill dir` (AC7, AC17)
    - `validate drops text already in CLAUDE.md` (AC8)
    - `validate drops text pending in another proposal for the same repo` (AC9)
    - `empty changes → retro item "Proposed nothing.", no ticket` (AC10)
    - `reject → proposal_rejected, worktree files unchanged` (AC11)
    - `revise with "drop change 2" → new proposal item without it, back in proposal_review` (AC12)
    - `approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged` (AC13)
    - `approve on local repo → status done, base branch unchanged until ship()` (AC14)
    - `redact: token in CI log absent from prompt record and from proposal` (AC15)
    - `query throws → source stays merged, error item with meta.retro, no proposal` (AC16)
    - `cost of retro logged to spentSince` (R21)
    - `no CLAUDE.md → append creates it` (R19)

## Verification
- Run `npm run check && npm test`. All new tests in `test/features/retro/retro.test.ts` must pass, and the existing tests (architecture, ship, docs, tickets, ui-style) must still pass.
- Acceptance criteria and the test that proves each:

  | AC | Test |
  |---|---|
  | AC1 | `merged with friction starts one retro` |
  | AC2 | `merged without friction…` |
  | AC3 | `RETRO=off…` |
  | AC4 | `pr_closed / cancelled…` |
  | AC5 | `merged proposal ticket…` |
  | AC6 | `CI-fix evidence…` |
  | AC7 | `validate drops…` |
  | AC8 | `validate drops text already in CLAUDE.md` |
  | AC9 | `…pending in another proposal` |
  | AC10 | `empty changes…` |
  | AC11 | `reject…` |
  | AC12 | `revise…` |
  | AC13 | `approve on GitHub repo…` |
  | AC14 | `approve on local repo…` |
  | AC15 | `redact…` |
  | AC16 | `query throws…` |
  | AC17 | `validate drops` (the `~/.claude` and `src` cases) |

- Manual check: merge a ticket that had a review finding, then confirm three things:
  - the proposal appears in Needs you with the Approve, Send back and Reject buttons;
  - approving it opens a PR;
  - the source ticket's Debug tab shows the `retro` item.

## Risks and open questions
- **The retro is a direct model call, not a runner run.** It needs no worktree (R18) and leaves the merged ticket's status alone (AC16). The catch is that it has no tool calls and no session in the Debug tab, only the `retro` item and its cost. The record and instructions go into the prompt instead.
- **The proposal PR also carries the audit trail.** Like every ticket, it contains `docs/agentic/<…>/` alongside the instruction changes. AC13's "only the approved instruction-file changes" holds for the reviewed diff, which already excludes the audit trail, but not for the raw PR file list. The reviewer should confirm that is acceptable.
- **Approval skips the build, checks and review phases.** It writes the approved text directly, which is how R15's "exactly the approved changes" is guaranteed. CI on the PR still runs.
- **Secret redaction is pattern-based.** Unusual secret formats can slip through it, which is a best-effort limit on R11.

## Plan check: handed to you

Not buildable as is. The hooks, statuses, cost logging and check command match the code, but the plan assumes the record holds CI failure logs and PR comment text, and it doesn't. So R5, R8, AC15 and part of AC6 can't really be met. Reject also relies on a ship helper that isn't exposed.

- ✓ **AC1**: Step 5: on.status('merged') calls retroFor when frictionOf finds a review signal (review items do carry meta.findings). Test 'merged with friction starts one retro'.
- ✓ **AC2**: retroFor returns before any query when there are no signals. Test 'merged without friction: no query, no cost, no ticket'.
- ✓ **AC3**: enabled is env.RETRO !== 'off' in app.ts. Test 'RETRO=off: no query on merge'.
- ✓ **AC4**: Only status 'merged' triggers it; pr_closed and cancelled don't. Test 'pr_closed / cancelled: no retro'.
- ✓ **AC5**: A ticket with a retro_proposal row is skipped. Test 'merged proposal ticket: no retro'.
- ✓ **AC6**: renderProposal shows file, text, reason and evidence. Test 'CI-fix evidence shown with file, text, reason, CI ref'. The job name is only in the ship item text and the fix is only in assistant/tool items, which the plan's 'next build item' doesn't pick up (see problems).
- ✓ **AC7**: validate caps changes at 3, checks allowedTarget and requires an evidence ref that matches a signal. Test 'validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir'.
- ✓ **AC8**: validate drops text already in the normalized instruction files. Test 'validate drops text already in CLAUDE.md'.
- ✓ **AC9**: Pending retro_proposal changes for the same repo go into the prompt and into validate. Test 'validate drops text pending in another proposal'.
- ✓ **AC10**: When nothing is proposed, a retro item 'Proposed nothing.' is added to the source ticket and no ticket is opened. Test 'empty changes → retro item, no ticket'.
- ✓ **AC11**: The reject decision moves the ticket to proposal_rejected and writes no files. Test 'reject → proposal_rejected, worktree files unchanged'. The worktree-removal helper it names isn't reachable (see problems).
- ✓ **AC12**: Revise reruns ask/validate with the feedback, adds a new proposal item and returns to proposal_review. Test 'revise with "drop change 2"'.
- ✓ **AC13**: applyChanges, then done, then ship.afterDone opens a PR; prBody uses retro.prNote for the evidence. Test 'approve on GitHub repo'. The audit-trail files are also in the PR, which the plan flags.
- ✓ **AC14**: Approve leaves the ticket in done, which is shippable and shows the Merge button; mergeLocally runs only on ship(). Test 'approve on local repo'.
- ✗ **AC15**: redact() and its test exist, but the record never holds a CI log: ship stores only job names and sha, and the log goes only into the fix prompt. The test can't set up a real CI log with a token, so it proves nothing about real logs.
- ✓ **AC16**: retroFor catches errors, adds an error item with meta.retro to the source ticket and leaves its status alone. Test 'query throws → source stays merged, error item, no proposal'.
- ✓ **AC17**: allowedTarget rejects ~, absolute paths, .., code files and new skill dirs. Test 'validate drops' with the ~/.claude/CLAUDE.md and src/x.ts cases.

### Problems

- R5/R8: the record doesn't hold what the retro must read. The CI failure log is passed only in the fix run's prompt (ciFixPrompt) and never stored; the 'ci' ship item has only the job names in its text and {watch, sha, run} in meta. PR comment bodies and authors aren't stored either; meta.comments holds only ids. So the retro can't read 'the CI failures' or 'the PR comments the agent addressed', and evidence like 'PR comment by @user' has nothing to point at. The plan needs to store these (for example on the ship items in ship.ts) or read them some other way.
- renderRecord follows each signal with 'the next build, ship or check item' to show the fix, but there is no 'build' item kind. The agent's fix is in assistant/tool/tool_result items, so as written the fix (for example the Windows path change in AC6) won't reach the record.
- The reject path removes the worktree 'with the same helper ship uses after pr_closed'. removeWorktree is private inside createShipper and not in ship's api (ship, afterDone, poll). The architecture test stops retro from importing ship, so ship has to expose it, or retro removes the worktree itself.
- R21: ask() passes only `model` to query() and drops the retro phase's effort from core.models.defaults.retro, so the effort setting isn't followed.

## Earlier versions

### Version 1: checking, 2026-12-13 14:16:11 UTC

<details><summary>Plan text</summary>

## Goal
Add a `retro` feature. When a ticket merges, it reads that ticket's record. If the record has friction in it, a single model call proposes at most 3 changes to the repo's own instructions, each with evidence. A proposal arrives as a new ticket under **Needs you**. On approval the lab writes exactly the approved changes and ships them through the normal ship flow. Nothing reaches the default branch except through that ship.

## Changes

1. **`src/features/tickets/index.ts`**: move the body of the `POST /api/tickets` handler, from `fetchClone` through `lab.core.milestone(id, "ticket created")`, into an exported function:
   ```ts
   openTicket(deps: { lab, repos, worktreeRoot }, input: { repo, title, prompt, body, status?: string, phase?: string }): Ticket
   ```
   - When `status` is given, the function skips `lab.begin`. It creates the ticket in that status and phase, and does not enqueue anything or install dependencies.
   - Otherwise it behaves exactly as today. The POST handler then calls `openTicket` and does the install-and-enqueue part.
   - Models are `ticketModels(undefined, lab.core.models)` when none are given.

2. **`src/features/retro/record.ts`** (new). Everything here is pure.
   - `type Signal = { kind: "review" | "check" | "ci" | "comments" | "conflict" | "question" | "followup" | "sentback"; ref: string; text: string }`.
   - `frictionOf(items: Item[]): Signal[]` turns each record item into a signal as follows:

     | Record item | Signal | ref |
     |---|---|---|
     | `review` item with `meta.findings.length > 0` | one `review` per finding | `review round R finding N` |
     | `check` with `meta.passed === false` | `check` | `check (fix round N)` |
     | `ship` with `meta.run && meta.watch === "ci"` | `ci` | `CI failure on <meta.sha>` |
     | `ship` with `meta.run && meta.watch === "comments"` | `comments` | `PR comments` |
     | `ship` with `meta.run && meta.watch === "conflict"` | `conflict` | `conflict resolution` |
     | `request` with `meta.tool === "AskUserQuestion"` and `meta.state !== "pending"` | `question` | `question` |
     | `spec`/`plan` with `meta.state === "changes_requested"` | `sentback` | `spec sent back` (or `plan sent back`), using `meta.feedback` |
     | `user` item that is not the first `user` item, does not start with `"Approved the "`, and whose text is not some `changes_requested` doc's `meta.feedback` | `followup` | `follow-up` |

   - `renderRecord(ticket, items, signals): string` builds Markdown. It contains the ticket title and prompt, then the spec and plan text, then one section per signal. Each section is followed by the next build, `ship` or `check` item, which shows the fix. Each item is cut to 2,000 characters and the whole record to 40,000. Everything goes through `redact`.
   - `redact(text: string): string` replaces each of these with `[redacted]`:
     - `ghp_|gho_|ghs_|ghu_|github_pat_` tokens;
     - `sk-[A-Za-z0-9_-]{16,}`;
     - `AKIA[0-9A-Z]{16}`;
     - `xox[abprs]-[\w-]+`;
     - `Bearer\s+[\w.~+/-]+`;
     - PEM private-key blocks;
     - the value after `(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*` (case-insensitive);
     - any `[A-Za-z0-9_-]{32,}` run that has an uppercase letter, a lowercase letter and a digit. This rule leaves 40-hex SHAs intact.

3. **`src/features/retro/instructions.ts`** (new).
   - `readInstructions(repo: string, ref: string): { files: { path: string; text: string }[]; hasClaudeMd: boolean; skills: string[] }`. It uses `git -C repo show ref:<path>` and `git ls-tree -r --name-only ref .claude/skills`, with errors meaning "absent". It reads:
     - `CLAUDE.md`;
     - each `@path` line it imports, one level deep and relative to the repo root;
     - every file under `.claude/skills/<name>/`.

     `skills` holds the skill names.
   - `allowedTarget(path, inst): boolean` returns true for:
     - `CLAUDE.md`;
     - an imported path;
     - a path under `.claude/skills/<existing name>/` that exists.

     It never allows `~`, absolute paths, or `..`.

4. **`src/features/retro/prompts.ts`** (new).
   - `RETRO_SCHEMA`: `{ summary: string, changes: [{ file, action: "append"|"replace", find: string, text, reason, evidence: [{ ref, quote }] }] }`.
   - `retroPrompt(record, inst, pending: string[], feedback?: { previous: string; note: string })` gives the model the rules from R5 to R11. It contains:
     - the current instruction files, verbatim;
     - the pending proposals' change texts, under "do not repeat these";
     - the record.

     It asks for at most 3 changes of at most 8 lines each. Every change must have evidence refs taken from the record. Changes may not repeat existing or pending text, skills may not be created, and secrets may not appear. An empty `changes` list is a valid answer.
   - `renderProposal(changes, sourceTitle, sourceId): string` is Markdown. For each change it shows:
     - `### N. <file> (append|replace)`;
     - the reason;
     - a fenced block with the text (and the `find` text, for a replace);
     - an `Evidence` list of `ref: quote`.

     It ends with "From ticket `<id>`: <title>".

5. **`src/features/retro/index.ts`** (new). `retro({ enabled, query, open, readInstructions, baseRef }): FeatureFactory` returns a feature named `"retro"`:
   - **Migration:** `CREATE TABLE retro_proposal (ticket_id TEXT PRIMARY KEY, source_id TEXT NOT NULL, repo TEXT NOT NULL, changes TEXT NOT NULL)`.
   - **Phase:** `{ name: "retro", order: 60, tools: [], model: { tier: "balanced", effort: "medium" }, schema: RETRO_SCHEMA }`. It exists for the model picker and `TIER_RETRO` only; the runner never enqueues it.
   - **Statuses:**
     - `proposal_review`: `status("Needs you", "Approve proposal", "attention", { cancellable: true, resting: true })`.
     - `proposing`: `status("Running", "Revising proposal", "active", { afterRestart: "proposal_review" })`.
     - `proposal_rejected`: `status("Stopped", "Rejected", "neutral", {})`.
   - **summary:** `proposal_review` gives `{ line: "an instruction proposal is ready: N changes", action: "Review proposal" }`. `proposing` gives `{ phase: "Revising proposal" }`.
   - **`on.status(ticket, s)`:** when `s === "merged"`, `enabled` is true, and the ticket has no `retro_proposal` row, it calls `void retroFor(ticket).catch(...)`.
   - **`retroFor(source)`:**
     1. Compute `signals = frictionOf(items)`. If there are none, return; no item is added.
     2. Read `inst = readInstructions(repo, baseRef(repo))`, and `pending` = the `changes` of `retro_proposal` rows whose ticket status is `proposal_review` or `proposing` for the same repo.
     3. Call `ask(prompt, source)`.
     4. Filter the result with `validate(changes, inst, pending)`.
     5. Add an item to the **source** ticket: `{ kind: "retro", text: summary or "Proposed nothing.", meta: { costUsd, proposed: n, signals: signals.length } }`.
     6. If `n > 0`, call `open({ repo, title: "Instructions from: " + source.title (cut to 80), prompt: renderProposal(...), body: { retro: source.id }, status: "proposal_review", phase: "retro" })`. Then insert the `retro_proposal` row, add item `{ kind: "proposal", text: renderProposal(...), meta: { state: "pending", changes } }`, and call `milestone(id, "proposal ready")`.
     7. On any throw, add `{ kind: "error", text: "The retro failed: <message>", meta: { retro: true } }` to the source ticket and leave its status alone.
   - **`ask(prompt, ticket)`:** a single `query({ prompt, options: { model, tools: [], maxTurns: 2, outputFormat: { type: "json_schema", schema: RETRO_SCHEMA }, settingSources: [] } })`. `model` comes from `core.models.defaults.retro` and `core.models.tiers`. It reads the `result` message's `structured_output` and `total_cost_usd`, then adds the cost to the charged ticket via `store.updateTicket(id, { costUsd: t.costUsd + cost })`, which logs to `cost_log` for the header spend. It throws if there is no success result.
   - **`validate`:** first runs `redact` on `text`, `find`, `reason` and each quote. It then drops a change when any of these holds:
     - `!allowedTarget(file)`;
     - `file === "CLAUDE.md"` is missing and the action is `replace`;
     - `evidence.length === 0`, or no `ref` matches a signal ref (prefix match);
     - `text` is empty, longer than 600 characters, or longer than 8 lines;
     - the normalized `text` (lowercased, whitespace collapsed) is contained in the normalized existing instruction files or in pending texts;
     - for a `replace`, `find` does not occur exactly once in the current file.

     It keeps the first 3 changes that survive.
   - **Route `POST /api/tickets/:id/proposal`** with body `{ decision: "approve" | "revise" | "reject", feedback?: string }`. It returns 409 unless the status is `proposal_review`.
     - **reject:** set the proposal item's state to `rejected`, add a `user` item, `setStatus(id, "proposal_rejected")`, and remove the worktree with the same helper ship uses after `pr_closed`.
     - **revise:** set the item's state to `changes_requested` with the feedback, add a `user` item, `setStatus("proposing")`, and rerun `ask`/`validate`. The rerun's prompt gets `feedback: { previous: item text, note }` and is charged to the proposal ticket. Afterwards add a new `proposal` item, update `retro_proposal.changes` and `setStatus("proposal_review")`. If that leaves 0 changes, add an `error` item ("The revision proposed nothing; reject it or send feedback again"), keep the previous changes, and return to `proposal_review`. Any failure also returns to `proposal_review` with an `error` item.
     - **approve:** `applyChanges(worktree, changes)`. An append adds `"\n" + text + "\n"` to the file, creating `CLAUDE.md` if it is absent; a replace swaps the single `find` for `text`. It writes nothing else. Then mark the item `approved`, add a `user` item "Approved the proposal.", call `milestone(id, "proposal approved")` and `setStatus(id, "done")`, then `core.feature("ship")?.afterDone(id)`. If applying throws (a file changed since), add an `error` item and stay in `proposal_review`.
   - **`artifacts`:** `{ "proposal.md": the latest proposal item text plus its state, or null }`.
   - **`fields`:** `{ retroSource: source_id | null }`.

6. **`src/features/ship/ship.ts`**: in `prBody(t)`, when `core.feature("retro")` reports `t` as a proposal, use the latest `proposal` item's text as the request in place of `t.prompt`, uncut, so the evidence lands in the PR description. Expose this as `retro.api.prNote(ticketId): string | undefined`, mirroring `issues()?.prNote`. For a local merge, `afterDone` already leaves the ticket in `done`, which shows the Merge button.

7. **`src/app.ts`**:
   - Declare `let open` before `createLab`.
   - Insert `retro({ enabled: env.RETRO !== "off", query, open: (x) => open(x), readInstructions, baseRef: (repo) => baseRef(repo, repos) })` after `shipping(...)`.
   - After `createLab`, assign `open = (x) => openTicket({ lab, repos, worktreeRoot }, x)`.
   - Validate `RETRO`: it must be unset, `on` or `off`; anything else throws "RETRO must be on or off".

8. **UI:** in the public JS that renders the pinned decision for `spec_review` (find the code that posts the spec approval), add the `proposal_review` case. It renders the latest `proposal` item's Markdown with three buttons, **Approve**, **Send back** (which needs feedback text) and **Reject**, each posting to `/api/tickets/:id/proposal`. In the Debug/History views, render `retro` items like `review` items: text plus cost.

9. **Docs:**
   - Add `docs/guide/instruction-proposals.md` with the guide's four sections: What it does, When it happens, What you see and do, and Settings (`RETRO`).
   - Link it in `docs/guide/README.md`.
   - Mention `RETRO` in `docs/guide/configuration.md`.

   `test/docs/docs.test.ts` may check these.

10. **Tests:** `test/features/retro/retro.test.ts`, using `test/lab.ts`'s fakes and the pattern in `test/features/ship/ship.test.ts`. The fake `query` returns a scripted `structured_output`.
    - `frictionOf: clean record → []`
    - `frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each`, which also asserts that approvals and the first prompt are not signals
    - `merged with friction starts one retro` (AC1)
    - `merged without friction: no query, no cost, no ticket` (AC2)
    - `RETRO=off: no query on merge` (AC3)
    - `pr_closed / cancelled: no retro` (AC4)
    - `merged proposal ticket: no retro` (AC5)
    - `CI-fix evidence shown with file, text, reason, CI ref` (AC6)
    - `validate drops: >3, disallowed file (src/x.ts, ~/.claude/CLAUDE.md, ../x), no evidence, unknown ref, new skill dir` (AC7, AC17)
    - `validate drops text already in CLAUDE.md` (AC8)
    - `validate drops text pending in another proposal for the same repo` (AC9)
    - `empty changes → retro item "Proposed nothing.", no ticket` (AC10)
    - `reject → proposal_rejected, worktree files unchanged` (AC11)
    - `revise with "drop change 2" → new proposal item without it, back in proposal_review` (AC12)
    - `approve on GitHub repo → only instruction files changed in the worktree diff, PR body contains evidence, base branch unchanged` (AC13)
    - `approve on local repo → status done, base branch unchanged until ship()` (AC14)
    - `redact: token in CI log absent from prompt record and from proposal` (AC15)
    - `query throws → source stays merged, error item with meta.retro, no proposal` (AC16)
    - `cost of retro logged to spentSince` (R21)
    - `no CLAUDE.md → append creates it`

## Verification
- Run `npm run check && npm test`. All new tests in `test/features/retro/retro.test.ts` must pass, and the existing tests (architecture, ship, docs, tickets) must still pass.
- Acceptance criteria and the test that proves each:

  | AC | Test |
  |---|---|
  | AC1 | `merged with friction starts one retro` |
  | AC2 | `merged without friction…` |
  | AC3 | `RETRO=off…` |
  | AC4 | `pr_closed / cancelled…` |
  | AC5 | `merged proposal ticket…` |
  | AC6 | `CI-fix evidence…` |
  | AC7 | `validate drops…` |
  | AC8 | `validate drops text already in CLAUDE.md` |
  | AC9 | `…pending in another proposal` |
  | AC10 | `empty changes…` |
  | AC11 | `reject…` |
  | AC12 | `revise…` |
  | AC13 | `approve on GitHub repo…` |
  | AC14 | `approve on local repo…` |
  | AC15 | `redact…` |
  | AC16 | `query throws…` |
  | AC17 | `validate drops` (the `~/.claude` and `src` cases) |

- Manual check: merge a ticket that had a review finding, then confirm three things:
  - the proposal appears in Needs you with the Approve, Send back and Reject buttons;
  - approving it opens a PR;
  - the source ticket's Debug tab shows the `retro` item.

## Risks and open questions
- **The retro is a direct model call, not a runner run.** It needs no worktree (R18) and leaves the merged ticket's status alone (AC16). The catch is that it has no tool calls and no session in the Debug tab, only the `retro` item and its cost. The record and instructions go into the prompt instead.
- **The proposal PR also carries the audit trail.** Like every ticket, it contains `docs/agentic/<…>/` alongside the instruction changes. AC13's "only the approved instruction-file changes" holds for the reviewed diff, which already excludes the audit trail, but not for the raw PR file list. The reviewer should confirm that is acceptable.
- **Approval skips the build, checks and review phases.** It writes the approved text directly, which is how R15's "exactly the approved changes" is guaranteed. CI on the PR still runs.
- **The UI file is not named.** I didn't locate the public JS that renders the spec decision; the builder must find it in step 8 by searching for the spec approval call.
- **Secret redaction is pattern-based.** Unusual secret formats can slip through it, which is a best-effort limit on R11.

</details>

