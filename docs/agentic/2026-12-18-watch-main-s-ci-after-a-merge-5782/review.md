# Review: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxsvctcw-5782` |
| Rounds | 2 |

## Round 1: 5 blocking, sent back to the build

2026-12-18 15:02:18 UTC · strong (high), opus

Most of the change matches the spec and plan: the watch table, recordMerge on the lab's own merge path only, watchBase with the passed, failed and gave-up outcomes, the base_red ticket, the pause with its one-note dedupe, checkHeads, the setting, the docs, and nearly all of the named tests. One bug blocks: clearPause also clears rows that are still being watched, and it fires when an older merge commit passes, so a later failure can stop pausing merges, or never start a pause. Two of the named tests (AC5 and AC9) also check less than the plan says.

### Acceptance criteria

- ✓ **AC1**: watchBase passed branch (state 'passed', note 'CI passed on <base> after the merge'); test 'after the lab merges, a green base CI notes it on the merged ticket'
- ✓ **AC2**: watchBase failed branch, deps.open with status base_red, baseFailurePrompt and beforeOf, note linking the new ticket; test 'a failed base CI opens one waiting ticket with links, logs and before-labels'
- ✓ **AC3**: state='failed' set right after open, and only 'watching' rows are polled; test 'opens no second ticket on later polls or a new shipper on the same store'
- ✓ **AC4**: checksOf returns pending before failed; test 'pending checks hold the decision even when one has failed'
- ✓ **AC5**: Code: watchBase gives up at limitMin() (default 120) with the 'No CI ran' note, and gave_up rows don't pause. The test lacks the no-pause check (see findings).
- ✓ **AC6**: ciWatchMin from deps; test 'a custom watch limit gives up on pending checks with a note'
- ✓ **AC7**: recordMerge is called only after the lab's own `gh pr merge`; test 'a PR merged on GitHub by you is not watched, nor is a local merge'
- ✓ **AC8**: pausedBy check after the mergeable guard in watch(), with the note deduped by meta.failure; test 'an open failure ticket pauses lab merges into that branch with one note'. Caveat: the clearPause bug can lose the pause when merges overlap.
- ✓ **AC9**: Code: the pause check comes after the comment, CI-fix and conflict branches in watch(). The test covers only CI-fix (see findings).
- ✓ **AC10**: openFailures filters on CLOSED statuses; test 'cancelling the failure ticket resumes merging'
- ✓ **AC11**: checkHeads clears the pause when the head differs from the failed merge sha and all its checks passed; test 'a later green commit on the base branch ends the pause'
- ✓ **AC12**: openFailures filters on repo and base; test 'the pause covers only that repo and branch' (develop, another repo, a PR into develop)
- ✓ **AC13**: The watch code makes no push, pr create or enqueue calls; test 'the lab never pushes to the base branch or opens a revert PR; ...'
- ✓ **AC14**: base_red has followUp; the combined test enqueues 'revert it' and the ticket leaves base_red
- ✓ **AC15**: docs/guide/shipping.md has the 'After the lab merges' and 'Merge pause' sections and the Settings line; configuration.md has the MAIN_CI_WATCH_MIN row (120); docs.test.ts lists the variable

### Planned tests

- ✓ **watch.test: commitChecks maps REST check runs and statuses to Check**: test/features/ship/watch.test.ts
- ✓ **watch.test: beforeOf**: Cases for failed, passed, unknown (pending and missing) and null parent
- ✓ **watch.test: baseFailurePrompt**: 'baseFailurePrompt has links, sha, checks, logs and no revert instruction'
- ✓ **after the lab merges, a green base CI notes it on the merged ticket**: ship.test.ts
- ✓ **a failed base CI opens one waiting ticket with links, logs and before-labels**: Checks the base_red status, the prompt content, the note and that no agent prompt ran
- ✓ **a failed base CI opens no second ticket on later polls or a new shipper on the same store**: ship.test.ts
- ✓ **pending checks hold the decision even when one has failed**: ship.test.ts
- ≠ **no CI on the merge commit gives up after the default 120 minutes**: Checks gave_up, the note and that no ticket opened, but not the 'no pause' the plan requires
- ✓ **a custom watch limit gives up on pending checks with a note**: ciWatchMin: 30
- ✓ **a PR merged on GitHub by you is not watched**: Row count 0 and no base-ci notes; the local merge case checks row count 0
- ✓ **an open failure ticket pauses lab merges into that branch with one note**: Two polls, no merges, pr_open, one paused note
- ≠ **a paused PR still gets comment and CI-fix runs**: Only the CI-fix run is checked; no review-comment case
- ✓ **cancelling the failure ticket resumes merging**: ship.test.ts
- ✓ **a later green commit on the base branch ends the pause**: ship.test.ts
- ✓ **the pause covers only that repo and branch**: ship.test.ts, three cases
- ✓ **the lab never pushes to the base branch or opens a revert PR**: Combined with AC14 in one test: the bare main is unchanged, no new pr create, no agent prompts
- ✓ **the failure ticket takes a message like any ticket**: Same combined test: followUp true, and the enqueue moves it off base_red
- ✓ **docs.test.ts MAIN_CI_WATCH_MIN**: test/docs/docs.test.ts env list

### Blocking

- **clearPause stamps cleared_at on rows still being watched, and an older merge passing ends a later failure's pause** (`src/features/ship/ship.ts`): clearPause runs `UPDATE ship_base_watch SET cleared_at = ? WHERE repo = ? AND base = ? AND cleared_at IS NULL` for every row, whatever its state. watchBase calls it whenever a merge commit passes. Scenario: the lab merges PR A and then PR B into main before either CI finishes. A passes, and clearPause also stamps B's 'watching' row. B then fails and becomes state='failed', but cleared_at is already set, so openFailures and pausedBy skip it. A failure ticket opens but merges are never paused, which breaks R11 and AC8 for that case. In the reverse order, B fails first and A (the earlier commit) passes later, which clears B's pause. R13a only lets a *later* commit end the pause. Fix: limit clearPause to `state = 'failed'` rows. On the passed path, only clear failures whose merge commit is older than the commit that passed, for example by comparing with the base head or only clearing when the passed sha is the branch head. checkHeads already compares against the head.
- **AC9 test covers only CI-fix runs, not comment runs** (`test/features/ship/ship.test.ts`): The plan names `a paused PR still gets comment and CI-fix runs` (AC9), and AC9 says a new review comment *or* a CI failure. The test only sets `statusCheckRollup = [PASSED, FAILED]` and checks that one CI-fix run starts. No case adds a review comment (via `lines`/`pr` comments) while the base is red and checks that a comment run starts. Add the comment case.
- **AC5 test doesn't check that no pause starts** (`test/features/ship/ship.test.ts`): The plan says the `default 120 minutes` test checks "no ticket and no pause", and AC5 requires that no pause starts. The test checks state gave_up, the note text, and opened.length === 0, but nothing shows that a later lab PR into main still merges or that pausedBy finds nothing. Add that check, for example by opening a second PR and checking it merges, or checking that no row is in state 'failed'.
- **no CI on the merge commit gives up after the default 120 minutes is changed**: Checks gave_up, the note and that no ticket opened, but not the 'no pause' the plan requires
- **a paused PR still gets comment and CI-fix runs is changed**: Only the CI-fix run is checked; no review-comment case

### Suggestions

- **The first message on a failure ticket runs without the failure description (risk the plan raised, not followed up)** (`src/core/runner.ts`): The failure ticket has no sessionId, so `fresh` is true. The runner passes only `job.prompt`, which is your message, such as "revert it" (runner.ts:258). Unless a feature's `session` hook adds ticket.prompt, the agent won't see the failed checks, the logs or the SHAs. The plan asked the builder to check this and flag it. The diff does neither.
- **A stale last_error stays set after the merge SHA is recovered** (`src/features/ship/ship.ts`): If recordMerge can't read the merge commit, last_error is set. When a later poll reads the SHA, it runs `set("merge_sha = ?")` and last_error stays. If no CI then ever runs, the gave-up note says "didn't finish... The last error reading GitHub: GitHub did not give the merge commit yet" instead of "No CI ran". Clear last_error when a poll succeeds.

## Round 2: passed

2026-12-18 15:06:12 UTC · strong (high), opus

The change meets the spec and plan. All three blocking findings from the last round are fixed. clearPause now only touches state='failed' rows, and a passing merge commit no longer calls it, so only checkHeads ends a pause when the branch head passes (R13a). A new test covers this. The AC9 comment-run case and the AC5 "no pause" check are now in test/features/ship/ship-pause.test.ts. The two earlier suggestions (no failure context on a fresh first run, and a stale last_error) are still open.

### Acceptance criteria

- ✓ **AC1**: watchBase passed branch in ship.ts writes the note and sets state='passed'. Test: 'after the lab merges, a green base CI notes it on the merged ticket'
- ✓ **AC2**: watchBase failed branch uses failedLogs, beforeOf on the parent and deps.open with status base_red. baseFailurePrompt is in watch.ts. Test: 'a failed base CI opens one waiting ticket…'
- ✓ **AC3**: The row is set to state='failed' with failure_ticket in one statement, and only 'watching' rows are polled. Test: 'opens no second ticket on later polls or a new shipper'
- ✓ **AC4**: checksOf reports pending before failed. Test: 'pending checks hold the decision even when one has failed'
- ✓ **AC5**: The gave_up path writes the 'No CI ran' note. ship.test.ts 'no CI … default 120 minutes' and ship-pause.test.ts 'a watch that gave up starts no pause' check no failed row, no ticket and no pause note
- ✓ **AC6**: ciWatchMin option. Test: 'a custom watch limit gives up on pending checks with a note'
- ✓ **AC7**: recordMerge is called only after the lab's own gh pr merge. Test: 'a PR merged on GitHub by you is not watched, nor is a local merge'
- ✓ **AC8**: pausedBy check in watch() after the draft/mergeable return writes one note per failure. Test: 'an open failure ticket pauses lab merges…'
- ✓ **AC9**: The comment and CI-fix branches come before the pause check. Tests: ship.test.ts 'a paused PR still gets comment and CI-fix runs' (CI fix) and ship-pause.test.ts 'a paused PR still gets a review-comment run'
- ✓ **AC10**: openFailures filters out CLOSED failure tickets. Test: 'cancelling the failure ticket resumes merging'
- ✓ **AC11**: checkHeads compares the head with the failed merge SHAs and calls clearPause when the head passes. Test: 'a later green commit on the base branch ends the pause'
- ✓ **AC12**: pausedBy filters by repo and base. Test: 'the pause covers only that repo and branch' (three cases)
- ✓ **AC13**: No push or pr create in the watch code. The combined never-pushes test checks that the bare main is unchanged, there is no new pr create and no agent prompts ran
- ✓ **AC14**: base_red has followUp. The combined test sends 'revert it' through enqueue and the ticket leaves base_red
- ✓ **AC15**: shipping.md has the 'After the lab merges' and 'Merge pause' sections and the Settings line. configuration.md has a MAIN_CI_WATCH_MIN row with 120. docs.test.ts lists the variable

### Planned tests

- ✓ **watch.test: commitChecks maps REST check runs and statuses to Check**: test/features/ship/watch.test.ts
- ✓ **watch.test: beforeOf**: Cases for failed, passed, unknown (pending and missing) and null parent
- ✓ **watch.test: baseFailurePrompt**: 'baseFailurePrompt has links, sha, checks, logs and no revert instruction'
- ✓ **after the lab merges, a green base CI notes it on the merged ticket**: ship.test.ts
- ✓ **a failed base CI opens one waiting ticket with links, logs and before-labels**: Checks the base_red status, the prompt content, the note and that no agent prompt ran
- ✓ **a failed base CI opens no second ticket on later polls or a new shipper on the same store**: ship.test.ts
- ✓ **pending checks hold the decision even when one has failed**: ship.test.ts
- ✓ **no CI on the merge commit gives up after the default 120 minutes**: ship.test.ts checks gave_up, the note and that no ticket opened. ship-pause.test.ts 'a watch that gave up starts no pause' adds the no-pause check (no failed row, no pause note) at the default limit
- ✓ **a custom watch limit gives up on pending checks with a note**: ciWatchMin: 30
- ✓ **a PR merged on GitHub by you is not watched**: Row count 0 and no base-ci notes. The local merge case checks row count 0
- ✓ **an open failure ticket pauses lab merges into that branch with one note**: Two polls, no merges, pr_open, one paused note
- ✓ **a paused PR still gets comment and CI-fix runs**: ship.test.ts covers the CI-fix run. ship-pause.test.ts 'a paused PR still gets a review-comment run' adds an OWNER line comment while main is red and checks that one comment run starts with 'Rename it' and that nothing merges
- ✓ **cancelling the failure ticket resumes merging**: ship.test.ts
- ✓ **a later green commit on the base branch ends the pause**: ship.test.ts
- ✓ **the pause covers only that repo and branch**: ship.test.ts, three cases
- ✓ **the lab never pushes to the base branch or opens a revert PR**: Combined with AC14 in one test: the bare main is unchanged, no new pr create, no agent prompts
- ✓ **the failure ticket takes a message like any ticket**: Same combined test: followUp true, and the enqueue moves it off base_red
- ✓ **docs.test.ts MAIN_CI_WATCH_MIN**: test/docs/docs.test.ts env list

### Previous round

- ✓ fixed: **clearPause stamps cleared_at on rows still being watched, and an older merge passing ends a later failure's pause**: clearPause now has `AND state = 'failed'`. The passed branch of watchBase no longer calls clearPause, so only checkHeads ends a pause, and only when the branch head is not a failed merge SHA and its checks passed. New test 'an older merge passing neither ends a failed merge's pause nor clears a row still watched' covers both scenarios.
- ✓ fixed: **AC9 test covers only CI-fix runs, not comment runs**: ship-pause.test.ts adds 'a paused PR still gets a review-comment run': a line comment while main is red starts one comment run and nothing merges.
- ✓ fixed: **AC5 test doesn't check that no pause starts**: ship-pause.test.ts adds 'a watch that gave up starts no pause': at the default limit it checks gave_up, no state='failed' row, no ticket and no paused note.
- ● still open (suggestion): **The first message on a failure ticket runs without the failure description (risk the plan raised, not followed up)**
- ● still open (suggestion): **A stale last_error stays set after the merge SHA is recovered**
- ✓ fixed: **no CI on the merge commit gives up after the default 120 minutes is changed**: The no-pause check is now in ship-pause.test.ts ('a watch that gave up starts no pause'), so together with the ship.test.ts test the plan's 'no ticket and no pause' is checked.
- ✓ fixed: **a paused PR still gets comment and CI-fix runs is changed**: The review-comment case is now 'a paused PR still gets a review-comment run' in ship-pause.test.ts.

### Suggestions

- **The new test file copies the whole ship.test.ts setup fixture instead of adding to ship.test.ts** (`test/features/ship/ship-pause.test.ts`): ship-pause.test.ts repeats setup(), agent(), opened(), labMerged(), redBase(), PASSED, run and noteOf from ship.test.ts, about 180 lines, and imports things it never uses (decisions, fileStats, githubOrigin, ciCounts, runs). The two copies will drift apart when the fake gh changes. The three new tests could go into ship.test.ts, next to the tests they complete (the AC5 and AC9 tests there), which is also what plan item 7 says.
- **The first message on a failure ticket runs without the failure description (risk the plan raised, not followed up)** (`src/core/runner.ts`): The failure ticket has no sessionId, so `fresh` is true. The runner passes only `job.prompt`, which is your message, such as "revert it" (runner.ts:258). Unless a feature's `session` hook adds ticket.prompt, the agent won't see the failed checks, the logs or the SHAs. The plan asked the builder to check this and flag it. The diff does neither.
- **A stale last_error stays set after the merge SHA is recovered** (`src/features/ship/ship.ts`): If recordMerge can't read the merge commit, last_error is set. When a later poll reads the SHA, it runs `set("merge_sha = ?")` and last_error stays. If no CI then ever runs, the gave-up note says "didn't finish... The last error reading GitHub: GitHub did not give the merge commit yet" instead of "No CI ran". Clear last_error when a poll succeeds.
