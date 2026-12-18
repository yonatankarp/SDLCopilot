# Plan: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxsvctcw-5782` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
After the lab merges a PR itself, Ship watches CI on the merge commit on the PR's base branch. If CI fails, Ship opens one failure ticket that waits for you, and pauses the lab's own auto-merges into that repo and branch until the branch is green again or the failure ticket is closed. The lab never reverts anything on its own.

## Changes

1. **`src/features/ship/watch.ts`** (pure functions; nothing calls GitHub here)
   - `commitChecks(runs: {check_runs?: any[]}, status: {statuses?: any[]}): Check[]` converts GitHub's REST answers into the existing `Check` shape:
     - Each check run becomes `{__typename:"CheckRun", name, status: status.toUpperCase(), conclusion: (conclusion??"").toUpperCase(), detailsUrl: details_url ?? html_url}`.
     - Each commit status becomes `{__typename:"StatusContext", context, state: state.toUpperCase(), targetUrl: target_url}`.
     - The existing `checksOf`, `done`, `ok` and `jobId` then work on the result unchanged (R3).
   - `type Before = "also failed before" | "passed before" | "unknown"`.
   - `beforeOf(name: string, parent: Check[] | null): Before` looks up the parent commit's check with the same name or context:
     - finished and failed → `"also failed before"`
     - finished and ok → `"passed before"`
     - otherwise, or when `parent` is null → `"unknown"`.
   - `baseFailureTitle(base, mergedTitle)` returns `` `CI failed on ${base} after merging "${mergedTitle}"` ``, cut to 200 characters.
   - `baseFailurePrompt({ base, merged: {id, title}, prUrl, sha, commitUrl, failed: {name, url, log, before}[] })` returns Markdown containing:
     - the merged ticket's id and title
     - the PR link
     - the SHA with `commitUrl`
     - a "## Failed checks" section with one subsection per check: its name, URL, "Before the merge: <before>", and the log inside a fence (` ```text `)
     - a closing line: "The lab has not reverted anything. Reply to ask the agent to fix forward or to revert."

     The prompt never tells the agent to revert (R8, R9).

2. **`src/features/ship/ship.ts`**
   - `ShipDeps` gains three fields:
     - `open?: (input: {repo; title; prompt; body; status; phase}) => Ticket`
     - `ciWatchMin?: number` (default 120)
     - `now?: () => number` (default `Date.now`)
   - **New table `ship_base_watch`**, one row per lab merge. Columns:
     - `ticket_id` (primary key, the merged ticket)
     - `repo`, `base`, `pr_url`, `merged_at`
     - `merge_sha` (null until known)
     - `state` (`watching` | `passed` | `failed` | `gave_up`)
     - `failure_ticket` (null)
     - `last_error` (null)
     - `cleared_at` (null)
   - **`recordMerge(t, base)`**, called in `watch()` right after the successful `gh pr merge` and before `closed(t, true)`:
     - It runs `gh pr view <url> --json mergeCommit` and reads `mergeCommit.oid`. If that fails, `merge_sha` stays null and `last_error` is set.
     - It inserts the row with `state='watching'` and `merged_at=now()`.
     - Only the lab's own merge path calls it. The `closed()` calls that come from a PR merged on GitHub never do (R2, AC7). Local merges never do either.
   - **`watchBase(row)`** handles one `watching` row. Every gh call runs with `cwd = row.repo`, and owner/name come from `githubOrigin(row.repo)`.
     - If `merge_sha` is null, it retries `gh pr view --json mergeCommit`.
     - It reads `api repos/o/n/commits/<sha>/check-runs?per_page=100` and `api repos/o/n/commits/<sha>/status?per_page=100`, then calls `checksOf(commitChecks(...))`.
     - **`passed`:** set `state='passed'`. Add a note to the merged ticket: `CI passed on <base> after the merge (<sha7>).` with meta `{watch:"base-ci", sha, outcome:"passed"}`. Call `clearPause(repo, base)`.
     - **`failed`** (only when no check is pending, because `checksOf` returns `pending` first; AC4):
       1. Read the failed checks' logs exactly as the PR CI-fix step does. Pull that log-reading block out of `watch()` into a shared `failedLogs(gh, ref, checks.failed)` and use it in both places.
       2. Read `api repos/o/n/commits/<sha>` to get `parents[0].sha`, then that parent's checks. On any error, `parent=null`.
       3. Call `deps.open({repo, title: baseFailureTitle(...), prompt: baseFailurePrompt(...), body:{}, status:"base_red", phase:"build"})`.
       4. In one statement, set `state='failed'` and `failure_ticket=<new id>` (R4, AC3).
       5. Add a note to the merged ticket: `CI failed on <base> after the merge (<names>): opened ticket <id>.` with meta `{watch:"base-ci", sha, outcome:"failed", failure:id}`.
       6. If `deps.open` is missing, the row is not marked `failed`; it stays `watching` with `last_error` set.
     - **`pending` or `none`:** when `now()-merged_at >= ciWatchMin*60_000`, set `state='gave_up'` and add a note:
       - `none`: `No CI ran on <base> for the merge commit within <N> minutes: the lab stopped watching.`
       - `pending`: `CI on <base> didn't finish within <N> minutes: the lab stopped watching.`
       - If `last_error` is set, either note ends with ` The last error reading GitHub: <err>`.
     - **Any thrown error:** store it in `last_error`, then run the same time-limit check so a run of errors still ends in `gave_up` (R7, AC5, AC6).
   - **`pausedBy(t, base): string | undefined`** returns a `failure_ticket` from a row where:
     - `repo=t.repo`, `base=base`, `state='failed'` and `cleared_at IS NULL`
     - the failure ticket's status is not in `CLOSED = {cancelled, merged, pr_closed}`
     - the failure ticket is not `t` itself, so the failure ticket's own fix PR can still merge and nothing deadlocks.
   - **`clearPause(repo, base)`** sets `cleared_at=now()` on every row for that repo and base with `cleared_at IS NULL`.
   - **`checkHeads()`** runs for each distinct `(repo, base)` that `pausedBy` would still find. It reads `api repos/o/n/commits/<base>` to get the head SHA. When the head differs from every failed row's `merge_sha` and `checksOf(commitChecks(...))` of the head is `passed`, it calls `clearPause` (R13a, AC11). Errors are logged and skipped.
   - **Change in `watch()`:** after the line `if (view.isDraft || view.mergeable !== "MERGEABLE") return;`, add:
     - `const red = pausedBy(t, view.baseRefName)`.
     - If `red` is set: write the note `Merges into <base> are paused: CI failed there after a lab merge (ticket <red>).` with meta `{watch:"paused", failure: red}`, unless a watched item with the same `failure` already exists (R12, AC8). Then return, leaving the status at `pr_open`.
     - The comment, CI-fix and conflict branches come earlier in `watch()`, so they still run (AC9).
   - **`poll()`:** before the PR loop, it calls `watchBase` for every `watching` row (each in its own try/catch), then `checkHeads()`. All of this stays inside the existing `polling` guard.

3. **`src/features/ship/index.ts`**
   - `ShipSettings` gains `open?`, `ciWatchMin?` and `now?`, and passes them to `createShipper`.
   - Add the migration `CREATE TABLE ship_base_watch (...)`. Append it to the list; don't edit existing entries.
   - Add the status `base_red: status("Needs you", "Base CI failed", "danger", { followUp: true, resting: true, cancellable: true, recorded: true })`.
   - Add the summary `base_red: { line: "CI failed on the base branch after a merge", action: "Decide" }`.

4. **`src/app.ts`**
   - Pass `ciWatchMin: Number(env.MAIN_CI_WATCH_MIN ?? 120)` and `open: (x) => open(x)` to `shipping(...)`, using the existing late-bound `open`.
   - A value that isn't a positive number stops the server with `MAIN_CI_WATCH_MIN must be a positive number of minutes`.

5. **Docs**
   - `docs/guide/shipping.md` gets a new section, "After the lab merges", covering the watch, the failure ticket and what it contains, the pause and its two end conditions, and that nothing is reverted. Its Settings line becomes `PR_POLL_MIN`, `MAX_PR_RUNS`, `MAIN_CI_WATCH_MIN`.
   - `docs/guide/configuration.md` gets a row for `MAIN_CI_WATCH_MIN` (default 120).
   - `test/docs/docs.test.ts` adds `MAIN_CI_WATCH_MIN` to its env-var list (AC15).

6. **`test/features/ship/watch.test.ts`** (new file, or append if it already exists):
   - `commitChecks maps REST check runs and statuses to Check`: a failed Actions run gives `checksOf` = failed, and `jobId` reads its job id.
   - `beforeOf`: one case each for failed, passed, unknown and null parent.
   - `baseFailurePrompt`: contains the links, SHA, check names, logs and before-labels, and has no `revert` instruction other than the "Reply to ask" line.

7. **`test/features/ship/ship.test.ts`**
   - `setup()` gains:
     - an `opts.ciWatchMin` option
     - an injectable clock (`let clock = 0; now: () => clock`, returned as `tick(ms)`)
     - `commits: Record<sha, {runs: any[]; statuses: any[]; parent?: string}>` and `heads: Record<branch, sha>`
     - an `open` stub that calls `createTicket(store, …)` with the given status and records its inputs in `opened[]`
   - The fake gh answers these before its `api` fallback:
     - `pr view … mergeCommit` returns `{mergeCommit:{oid:"m1"}}`
     - `api …/commits/<sha>/check-runs…`
     - `api …/commits/<sha>/status…`
     - `api …/commits/<sha|branch>`, which returns `{sha, parents:[{sha: parent}]}`
   - New tests:
     - `after the lab merges, a green base CI notes it on the merged ticket` (AC1)
     - `a failed base CI opens one waiting ticket with links, logs and before-labels` (AC2): checks `opened[0].status==="base_red"`, the prompt content, the merged ticket's note, and that no run was enqueued
     - `a failed base CI opens no second ticket on later polls or a new shipper on the same store` (AC3)
     - `pending checks hold the decision even when one has failed` (AC4)
     - `no CI on the merge commit gives up after the default 120 minutes` (AC5): no ticket and no pause
     - `a custom watch limit gives up on pending checks with a note` (AC6): `ciWatchMin: 30`
     - `a PR merged on GitHub by you is not watched` (AC7): a `ship_base_watch` row count of 0, no base-ci note, and the same for a local merge
     - `an open failure ticket pauses lab merges into that branch with one note` (AC8): two polls, no `pr merge` call, status `pr_open`, exactly one `paused` note
     - `a paused PR still gets comment and CI-fix runs` (AC9)
     - `cancelling the failure ticket resumes merging` (AC10)
     - `a later green commit on the base branch ends the pause` (AC11)
     - `the pause covers only that repo and branch` (AC12): a PR with base `develop` merges
     - `the lab never pushes to the base branch or opens a revert PR` (AC13): over the failure flow, no `pr create` call and no change to the bare repo's `main`, and no agent run enqueued
     - `the failure ticket takes a message like any ticket` (AC14): `base_red` has followUp, and `lab.enqueue(id, "revert it", {resume:true, byYou:true})` runs it to a non-`base_red` status using the fake query

## Verification
Run `npm run check && npm test`. Each acceptance criterion is proved by the named tests in Changes 6 and 7:

| Criterion | Proved by |
|---|---|
| AC1 | `green base CI` |
| AC2 | `failed base CI opens one waiting ticket` and the `baseFailurePrompt` unit test |
| AC3 | `no second ticket` |
| AC4 | `pending checks hold` |
| AC5 | `default 120 minutes` |
| AC6 | `custom watch limit` |
| AC7 | `merged on GitHub by you is not watched` |
| AC8 | `pauses lab merges` |
| AC9 | `still gets comment and CI-fix runs` |
| AC10 | `cancelling the failure ticket` |
| AC11 | `later green commit` |
| AC12 | `only that repo and branch` |
| AC13 | `never pushes` |
| AC14 | `takes a message` |
| AC15 | docs.test.ts with `MAIN_CI_WATCH_MIN`, plus reading shipping.md |

## Risks and open questions
- **Context for the first reply.** A failure ticket has no agent session, so the first message you send starts a fresh session (runner.ts: `fresh = !(job.resume && ticket.sessionId)`). That run may see only your message, not the failure description. The builder should check how a fresh resumed run builds its prompt. If it omits `ticket.prompt`, flag it; don't widen the scope here.
- **The fix PR isn't held.** The failure ticket's own PR is exempt from the pause, so a fix can land. The spec says "other" PRs, and this plan reads it that way.
- **Pagination.** Check runs are read with `per_page=100` and no pagination. A commit with more than 100 checks would be read incompletely.
- **New setting name.** The setting is named `MAIN_CI_WATCH_MIN`. The reviewer may prefer another name.

## Task list

1. **Pure helpers for commit CI and the failure ticket**: Changes 1 and 6: commitChecks, beforeOf, baseFailureTitle, baseFailurePrompt in watch.ts, with unit tests. (AC2) Check: `npm run check && node --test test/features/ship/watch.test.ts`
2. **Record lab merges and watch their base CI**: Changes 2 (ship_base_watch table, recordMerge, watchBase, failedLogs extraction, poll), 3 (settings, migration, base_red status) and 4 (app.ts wiring), with the AC1 to AC7 and AC13/AC14 tests from Change 7. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC13, AC14) Check: `npm run check && node --test test/features/ship/ship.test.ts`
3. **Pause lab merges while the base branch is red**: Change 2: pausedBy, clearPause, checkHeads and the pause step in watch(), with the AC8 to AC12 tests from Change 7. (AC8, AC9, AC10, AC11, AC12) Check: `npm run check && node --test test/features/ship/ship.test.ts`
4. **Document the watch, the pause and MAIN_CI_WATCH_MIN**: Change 5: shipping.md, configuration.md, docs.test.ts env list. (AC15) Check: `npm run check && npm test`

## Plan check: handed to you

Not as is. The plan follows the real code closely and every criterion has a task, but the way it ends the merge pause has two bugs. A failed merge can leave branch merges unpaused (R11), and an older green commit can end the pause, which breaks R13a. Also, no automated test checks the shipping guide (AC15).

- ✓ **AC1**: Task 2: recordMerge is called after the lab's own `gh pr merge`; watchBase's `passed` branch adds the note and sets state='passed'. Test: `after the lab merges, a green base CI notes it on the merged ticket`.
- ✓ **AC2**: Tasks 1 and 2: commitChecks, beforeOf and baseFailurePrompt; watchBase's `failed` branch uses the shared failedLogs plus the parent commit's checks and opens the ticket through deps.open with status base_red (openTicket with a status starts no run). Tests: `a failed base CI opens one waiting ticket…` and the baseFailurePrompt unit test.
- ✓ **AC3**: Task 2: the row is stored in ship_base_watch and set to state='failed' along with failure_ticket in one statement. Test: `a failed base CI opens no second ticket on later polls or a new shipper on the same store`.
- ✓ **AC4**: Task 2: checksOf reports `pending` before `failed`, so the failure branch waits until every check finishes. Test: `pending checks hold the decision even when one has failed`.
- ✓ **AC5**: Task 2: in the `none` branch, a watch older than ciWatchMin*60_000 by the injected clock sets state='gave_up' and adds the 'No CI ran' note. Test: `no CI on the merge commit gives up after the default 120 minutes` (no ticket, no pause).
- ✓ **AC6**: Task 2: the `pending` branch gives up the same way with the 'didn't finish' note. Test: `a custom watch limit gives up on pending checks with a note` with ciWatchMin 30.
- ✓ **AC7**: Task 2: only the lab's merge path calls recordMerge; the closed() calls for PRs merged on GitHub and mergeLocally never do. Test: `a PR merged on GitHub by you is not watched` checks for zero rows and no note, for both cases.
- ✓ **AC8**: Task 3: pausedBy is checked in watch() after the draft/mergeable return; it writes one note, deduplicated by meta.failure, and returns with the status still pr_open. Test: `an open failure ticket pauses lab merges into that branch with one note` (two polls).
- ✓ **AC9**: Task 3: the comment, CI-fix and conflict branches come before the pause step in watch(). Test: `a paused PR still gets comment and CI-fix runs`.
- ✓ **AC10**: Task 3: pausedBy skips failure tickets whose status is cancelled, merged or pr_closed; base_red is resting and cancellable, so Cancel sets it to cancelled at once. Test: `cancelling the failure ticket resumes merging`.
- ✓ **AC11**: Task 3: checkHeads reads the base branch's head commit and calls clearPause once that commit's checks pass. Test: `a later green commit on the base branch ends the pause`.
- ✓ **AC12**: Task 3: pausedBy filters on repo and base. Test: `the pause covers only that repo and branch` (a PR into develop merges).
- ✓ **AC13**: Task 2: the watch only adds notes and opens a ticket with a status set, so no run is queued. Test: `the lab never pushes to the base branch or opens a revert PR` (no `pr create` call, bare repo's main unchanged, no run queued).
- ✓ **AC14**: Tasks 2 and 3: base_red has followUp. Test: `the failure ticket takes a message like any ticket` queues a resumed run and checks the ticket leaves base_red.
- ✗ **AC15**: Task 4 lists AC15 and edits shipping.md, but the only automated check is docs.test.ts, which reads configuration.md for MAIN_CI_WATCH_MIN. No test checks that shipping.md covers the watch, the failure ticket, the pause and how it ends, or the setting with its 120-minute default. The plan's 'reading shipping.md' is a manual step that `npm test` doesn't run, so the build would pass without the shipping guide change.

### Problems

- clearPause(repo, base) sets cleared_at on every row for that repo and base where cleared_at IS NULL, including rows still in state 'watching'. Example: the lab merges A and then B into main, A's merge commit passes and clears both rows, then B fails. B gets its failure ticket, but pausedBy ignores B's row because cleared_at is already set, so merges are never paused. This breaks R11 and R15. clearPause should only clear rows already in state='failed'.
- watchBase's `passed` branch calls clearPause no matter how its commit is ordered against the failed one. R13a only lets a *later* commit on the base branch end the pause. If the lab merges A and then B, B's CI fails first and A's (older) CI passes on a later poll, the pause ends while B's failure is still the branch's newest state. A passing merge commit should only clear failures whose merge commit is older (an ancestor of it, or at least an earlier merged_at).
- AC15 has no automated check of docs/guide/shipping.md (see AC15). Add an assertion to docs.test.ts that shipping.md mentions MAIN_CI_WATCH_MIN and 120, and the pause.
- R4 says the lab never opens a second ticket for the same merge commit. In the failed path, deps.open runs first and the row is set to state='failed' afterwards. A crash or restart between the two leaves the row 'watching', and the next poll opens a second failure ticket. Recording the intent first, or checking for an existing ticket before opening, would close this gap.
