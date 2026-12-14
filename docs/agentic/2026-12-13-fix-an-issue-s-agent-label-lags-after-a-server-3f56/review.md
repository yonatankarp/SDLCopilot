# Review: Fix: An issue's `agent:` label lags after a server restart

| | |
|---|---|
| Ticket | `t-mxludv8v-3f56` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:10:31 UTC · strong (high), opus

The change follows the spec and the plan. `markInterrupted` now returns the ids of the tickets it moved. `lab.restarted` fires a new `restarted` hook only for those tickets, and nothing else runs for them: no event, no milestone, no `status` hook. The issues feature passes that hook to its existing per-ticket relabel queue, which already handles R4–R7 and R9. The diff departs from the plan in one place, for a reason: it also rewrites the sentence in docs/design-notes/steps/07b-issues.md that said a restart doesn't update the label, which R11 requires and the plan review flagged. Every AC has a matching test, and every test the plan named is there and checks what the plan says.

### Acceptance criteria

- ✓ **AC1**: store.ts markInterrupted collects the moved ids. runner.ts `restarted` fires hook("restarted"), and issues/index.ts `restarted: (t, s) => relabel(t, s)` handles it. Test "a restart: a running ticket's issue says stopped, not building" asserts the status is interrupted, the single edit `--add-label agent: stopped --remove-label agent: building` and the stored label.
- ✓ **AC2**: `shipping` has afterRestart `ship_failed` (ship/index.ts:42). Test "a restart: a push cut off is ship_failed…" asserts the status is ship_failed and the edit adds `agent: needs you` and removes `agent: shipping`.
- ✓ **AC3**: Test "a restart: every status it cuts off is stopped on the issue" covers queued, needs_input, checking, plan_checking (phase plan) and reviewing (phase review). It asserts one stopped/building edit per issue, so no other `agent:` label is left.
- ✓ **AC4**: markInterrupted only collects tickets whose status has afterRestart. Test "a restart leaves the issues of tickets it doesn't move alone" sets up merged, done, failed, cancelled and pr_open tickets, asserts `calls` is empty and that their statuses are unchanged.
- ✓ **AC5**: relabel returns early when the ticket has no link. The same test adds an unlinked running ticket `u`, asserts it ends up interrupted, and asserts no gh calls.
- ✓ **AC6**: relabel's try/catch adds an error item with addItem. runner `hook` wraps each feature's call in try/catch. app.ts calls `lab.restarted` synchronously and doesn't await it. Test "a restart's relabel that fails is logged…" asserts doesNotThrow, the interrupted status and the error item /Could not label octo\/repo#20: HTTP 404/.
- ✓ **AC7**: Same test: the edit for issue 21 is asserted while issue 20 fails.
- ✓ **AC8**: relabel creates the label when it hasn't created it yet (`label create … --force`). The AC1 test asserts the `label create agent: stopped -R octo/repo` call.
- ✓ **AC9**: The per-ticket queue in relabel reads the stored label each time a change runs. Test "a ticket that moves right after a restart…" uses a 5ms-delayed gh and calls setStatus('a','running') right after the restart. It asserts the two edits run in order and the final stored label is `agent: building`.
- ✓ **AC10**: runner.ts `restarted` only calls hook("restarted"), with no setStatus, milestone or event. markInterrupted's status_log insert is unchanged. Test "a restart tells no other feature…" uses a spy on `status` and `milestone`, asserts `seen` is empty, and asserts exactly one edit.
- ✓ **AC11**: The shortcut line is gone from issues/index.ts. The feature.ts `status` doc now points to `restarted`. The 07b-issues.md design note is rewritten. The check command's grep for "skips setStatus" passes.

### Planned tests

- ✓ **test/core/runner.test.ts: markInterrupted returns ["a","d"]**: Line 121 now uses `assert.deepEqual(store.markInterrupted(...).sort(), ["a", "d"])`, as the plan says.
- ✓ **a restart: a running ticket's issue says stopped, not building**: issues.test.ts: asserts the status, the label-create call, the single edit and the stored label.
- ✓ **a restart: a push cut off is ship_failed, and the issue says it needs you**: issues.test.ts: asserts the ship_failed status and the edit to `agent: needs you`.
- ✓ **a restart: every status it cuts off is stopped on the issue**: issues.test.ts: five tickets on issues 3–7 with the planned phases, one edit asserted per issue.
- ✓ **a restart leaves the issues of tickets it doesn't move alone**: issues.test.ts: the merged, done, failed, cancelled and pr_open tickets plus the unlinked running `u` from the plan; asserts calls is empty, `u` is interrupted and the other statuses are unchanged.
- ✓ **a restart's relabel that fails is logged on its ticket; the others still go**: issues.test.ts: gh throws for issue 20 with stderr HTTP 404. Asserts doesNotThrow, the interrupted status, the error item, the edit for issue 21, and that a's label is still `agent: building`.
- ✓ **a ticket that moves right after a restart: the issue ends on its latest label**: issues.test.ts: 5ms-delayed gh, setStatus right after the restart. Waits 100ms instead of the plan's 50ms, which only changes the timing, not what is checked. Asserts both edits in order and the final label.
- ✓ **a restart tells no other feature: no status hook, no milestone**: issues.test.ts: a spy feature passed in through `more`; asserts seen is empty and edits(40) has length 1.

No findings.
