# Review: The lab picks up issues marked ready

| | |
|---|---|
| Ticket | `t-mxvzvlmy-b32f` |
| Rounds | 2 |

## Round 1: 2 blocking, sent back to the build

2026-12-20 15:42:26 UTC · strong (high), opus

The change does what the spec and plan ask. It adds auto.ts (settings and the in-flight check), the two settings and their doc rows, authorAssociation in the backlog query, the startTicket extraction, and the polling, migration, slot counting, blocker checks and label removal in the issues feature, with app.ts wired up. All plan-named tests are in issues.test.ts. One of them, "one ticket per issue unless it was cancelled", checks less than it should: it links tickets in every non-cancelled status to the same issue at once. Because of that it passes if any one of those statuses counts as linked.

### Acceptance criteria

- ✓ **AC1**: issues.ts start() returns early when !autoStart.enabled; pollOnce also checks enabled. Test "auto-start off: no issues are read on a timer" ticks 30 min and asserts no graphql calls, no tickets and no start calls.
- ✓ **AC2**: auto.ts autoStartSettings: default 5, throws on 0/-1/abc naming ISSUE_POLL_MIN; app.ts calls it in startServer before createLab. Tests "auto-start settings: …" and "auto-start on: polls at start and every ISSUE_POLL_MIN minutes".
- ✓ **AC3**: pollOnce builds the dialog body (repo, title, issue, prompt or form) and calls startTicket through app.ts begin; created hook links the issue and comments; auto=1 is set, the setup item is added, and the ready label is removed via serial. Test "a ready issue by a member starts like a dialog pick" checks the body keys, prompt, auto row, comment, remove-label, add-label agent: building and the activity item.
- ✓ **AC4**: The candidate filter uses TRUSTED.includes(i.association); github.ts adds authorAssociation. Test "only owners, members and collaborators" checks NONE and CONTRIBUTOR (no non-view issue calls) and OWNER and COLLABORATOR (2 starts).
- ✓ **AC5**: blocked() checks the open set, then gh issue view state, with listIssues blockers plus accepted(). Test "closed, unlabelled or blocked issues wait" covers unlabelled, closed (absent from the list), the GitHub link, the body phrase and the accepted suggestion separately, then a closed blocker leading to a start.
- ✓ **AC6**: linked() checks every ticket_issues row for the issue and ignores cancelled tickets, so the code meets the criterion. The test is weaker than it should be; see the tests table and findings.
- ✓ **AC7**: inFlightCount over auto=1 rows uses autoInFlight (pr flag, merged/cancelled/failed, Stopped column, finished step); prOpened sets pr=1. Test "at most MAX_PARALLEL auto tickets in flight" checks no start and no graphql call, then the oldest after prOpened, then another after cancel; failed and interrupted are covered by the autoInFlight unit test, as the plan allows.
- ✓ **AC8**: Only auto=1 rows are counted. Test "hand-started tickets don't count" starts 2.
- ✓ **AC9**: Candidates are sorted by createdAt, then key, across all repos. Test "oldest first across repos" also checks maxParallel 1.
- ✓ **AC10**: githubRepos drops folders without a GitHub origin. Test "a repo not on GitHub is skipped".
- ✓ **AC11**: listIssues is wrapped per repo in try/catch with console.error. Test "a repo whose issues can't be read is retried".
- ✓ **AC12**: If start throws, nothing is marked and the error is logged. Test "a failed start leaves nothing and is retried" checks no ticket_issues row, no comment or edit, the log line, and a second attempt.
- ✓ **AC13**: A failed remove-label adds an error item naming the issue; linked() stops a restart. Test "a label that can't be removed is logged and doesn't restart the issue".
- ✓ **AC14**: The state lives in ticket_issues. Test "after a restart no issue starts twice" builds a second lab on the same store.
- ✓ **AC15**: A poll makes no query call. Test "polls spend nothing" uses a throwing query and compares spentSince.

### Planned tests

- ✓ **auto-start settings: off and 5 minutes by default; bad values stop the server**: issues.test.ts: defaults, on, 0/-1/abc and maybe.
- ✓ **auto-start off: no issues are read on a timer**: issues.test.ts with mock.timers over 30 min.
- ✓ **auto-start on: polls at start and every ISSUE_POLL_MIN minutes**: issues.test.ts: 2 graphql calls at start, 4 after 5 min.
- ✓ **a ready issue by a member starts like a dialog pick**: issues.test.ts checks every point the plan lists.
- ✓ **only owners, members and collaborators**: issues.test.ts
- ✓ **closed, unlabelled or blocked issues wait**: issues.test.ts: each blocker source in its own case, then a closed blocker starts the issue.
- ≠ **one ticket per issue unless it was cancelled**: issues.test.ts links tickets in all non-cancelled statuses to issue #1 at the same time and polls once, so each status is not checked on its own. The cancelled case is fine.
- ✓ **at most MAX_PARALLEL auto tickets in flight**: issues.test.ts plus the autoInFlight unit test for failed and interrupted.
- ✓ **hand-started tickets don't count**: issues.test.ts
- ✓ **oldest first across repos**: issues.test.ts with maxParallel 4 and 1.
- ✓ **a repo not on GitHub is skipped**: issues.test.ts
- ✓ **a repo whose issues can't be read is retried**: issues.test.ts
- ✓ **a failed start leaves nothing and is retried**: issues.test.ts
- ✓ **a label that can't be removed is logged and doesn't restart the issue**: issues.test.ts
- ✓ **after a restart no issue starts twice**: issues.test.ts
- ✓ **polls spend nothing**: issues.test.ts

### Blocking

- **AC6 test links every non-cancelled status to the issue at once, so no status is checked on its own** (`test/features/issues/issues.test.ts`): "one ticket per issue unless it was cancelled" creates tickets h0..h4 (running, failed, pr_open, merged, interrupted), all linked to octo/demo#1, then polls once. `linked()` returns true if any linked ticket is not cancelled. So the test still passes if only `running` blocked a second start and merged, pr_open or failed tickets let the issue start again. AC6 and the plan list running, stopped, PR open and merged as separate cases, and CLAUDE.md says a named test must check every part. Fix: for each status, start from a clean ticket_issues and tickets table (or use a fresh readyLab), link one ticket in that status, poll, and assert start was not called. Keep the cancelled case as it is.
- **one ticket per issue unless it was cancelled is changed**: issues.test.ts links tickets in all non-cancelled statuses to issue #1 at the same time and polls once, so each status is not checked on its own. The cancelled case is fine.

### Suggestions

- **Leftover line in the blocker test** (`test/features/issues/issues.test.ts`): In "closed, unlabelled or blocked issues wait", `r.backlog["octo/demo"] = [node(5)];` right after the GitHub-link case is overwritten on the next line before any poll. Remove it so the order of the cases is clear.

## Round 2: passed

2026-12-20 15:45:09 UTC · strong (high), opus

The change does what the spec and plan ask. AUTO_START and ISSUE_POLL_MIN are validated at startup. The poll reads the offered GitHub repos and picks open, trusted, unblocked `agent: ready` issues, oldest first. It caps auto-started tickets in flight at MAX_PARALLEL and starts them through the extracted startTicket path, which records auto and pr in ticket_issues. The blocking AC6 test finding is fixed: each status now gets a fresh lab with one linked ticket. The leftover line in the blocker test is still there, which is only a suggestion.

### Acceptance criteria

- ✓ **AC1**: issues.test.ts "auto-start off: no issues are read on a timer": the timer is mocked over 30 min, with no graphql calls and no tickets; start() in issues/index.ts returns early when not enabled.
- ✓ **AC2**: auto.ts autoStartSettings (defaults off and 5; throws on 0, -1, abc naming ISSUE_POLL_MIN); app.ts calls it before createLab. Tests: settings test and "polls at start and every ISSUE_POLL_MIN minutes".
- ✓ **AC3**: "a ready issue by a member starts like a dialog pick" checks the body keys (no models, base or autoApprove), the prompt, ticket_issues.auto=1, the comment, --remove-label agent: ready, --add-label agent: building and the 'Started automatically' item. Defaults come through startTicket/openTicket.
- ✓ **AC4**: TRUSTED filter in pollOnce; test "only owners, members and collaborators" checks NONE and CONTRIBUTOR (no comment or edit) and that OWNER and COLLABORATOR start.
- ✓ **AC5**: blocked() plus accepted() in pollOnce; the test checks unlabelled, closed, a GitHub link, a body phrase and an accepted suggestion, each separately, then a closed blocker starts the issue.
- ✓ **AC6**: linked() in issues/index.ts; the test loops over queued, running, needs_input, failed, interrupted, pr_open and merged, each in a fresh readyLab with one linked ticket, then checks that the cancelled case starts again.
- ✓ **AC7**: inFlightCount/autoInFlight, with pr=1 set in prOpened. The test checks running plus needs_input (no read), that prOpened frees one slot for the oldest, and that cancelled frees one; failed and interrupted are covered by the autoInFlight unit test.
- ✓ **AC8**: "hand-started tickets don't count": two hand tickets with auto=0, and two issues start.
- ✓ **AC9**: The candidates are sorted by createdAt, then key; "oldest first across repos" uses maxParallel 4 and 1.
- ✓ **AC10**: githubRepos skips non-GitHub origins; "a repo not on GitHub is skipped".
- ✓ **AC11**: A try/catch per repo with console.error; "a repo whose issues can't be read is retried".
- ✓ **AC12**: The auto row and label are set only after start succeeds; "a failed start leaves nothing and is retried" checks no row, no edit or comment, and the retry.
- ✓ **AC13**: The serial remove-label adds an error item naming the issue; the test checks the item and that a second poll does not call start.
- ✓ **AC14**: State is kept in ticket_issues; "after a restart no issue starts twice" reuses the store with a new lab.
- ✓ **AC15**: There is no query call in pollOnce (the noQuery fake throws); "polls spend nothing" compares spentSince.

### Planned tests

- ✓ **auto-start settings: off and 5 minutes by default; bad values stop the server**: issues.test.ts: defaults, on, 10, 0/-1/abc and maybe.
- ✓ **auto-start off: no issues are read on a timer**: issues.test.ts with mock.timers over 30 min.
- ✓ **auto-start on: polls at start and every ISSUE_POLL_MIN minutes**: issues.test.ts: 2 graphql calls at start, 4 after 5 min.
- ✓ **a ready issue by a member starts like a dialog pick**: issues.test.ts checks every point the plan lists, plus the step label.
- ✓ **only owners, members and collaborators**: issues.test.ts
- ✓ **closed, unlabelled or blocked issues wait**: issues.test.ts: each blocker source in its own case, then a closed blocker starts the issue.
- ✓ **one ticket per issue unless it was cancelled**: issues.test.ts: each non-cancelled status (queued, running, needs_input, failed, interrupted, pr_open, merged) in a fresh readyLab with one linked ticket, then the cancelled case starts again.
- ✓ **at most MAX_PARALLEL auto tickets in flight**: issues.test.ts plus the autoInFlight unit test for failed and interrupted.
- ✓ **hand-started tickets don't count**: issues.test.ts
- ✓ **oldest first across repos**: issues.test.ts with maxParallel 4 and 1.
- ✓ **a repo not on GitHub is skipped**: issues.test.ts
- ✓ **a repo whose issues can't be read is retried**: issues.test.ts
- ✓ **a failed start leaves nothing and is retried**: issues.test.ts
- ✓ **a label that can't be removed is logged and doesn't restart the issue**: issues.test.ts
- ✓ **after a restart no issue starts twice**: issues.test.ts
- ✓ **polls spend nothing**: issues.test.ts

### Previous round

- ✓ fixed: **AC6 test links every non-cancelled status to the issue at once, so no status is checked on its own**: The test now loops over each status with a fresh readyLab and one linked ticket, and checks that start was not called for each.
- ● still open (suggestion): **Leftover line in the blocker test**
- ✓ fixed: **one ticket per issue unless it was cancelled is changed**: Each non-cancelled status is now checked on its own in a fresh lab; the cancelled case is unchanged.

### Suggestions

- **Leftover line in the blocker test** (`test/features/issues/issues.test.ts`): In "closed, unlabelled or blocked issues wait", `r.backlog["octo/demo"] = [node(5)];` right after the GitHub-link case is overwritten on the next line before any poll. Remove it so the order of the cases is clear.
