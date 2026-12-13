# Plan: Fix: An issue's `agent:` label lags after a server restart

| | |
|---|---|
| Ticket | `t-mxludv8v-3f56` |
| State | approved |
| Checks | `npm run check && npm test && ! grep -rn "skips setStatus" src` |
| Versions | 1 |

## Plan

## Goal
When the server starts, every ticket the restart moves (to `interrupted` or `ship_failed`) and that is linked to a GitHub issue gets its issue's `agent:` label updated through the issues feature's existing per-ticket relabel queue. Finished and untouched tickets get no GitHub calls, and the `shortcut:` comment is removed.

## Changes

1. **`src/core/store.ts`, `markInterrupted(statuses)`**
   - Change the return type from `number` to `string[]`: the ids of the tickets this call moved.
   - In the existing loop, for each `from` status that has `afterRestart`, first run `SELECT id FROM tickets WHERE status = ?` with `from` and collect the ids. Then run the existing `INSERT INTO status_log …` and `UPDATE tickets …`, unchanged.
   - Return the collected ids, de-duplicated (`[...new Set(ids)]`).
   - Leave the expiring of pending requests unchanged.
   - Update the doc comment: "Returns the ids of the tickets it moved (each to its status's afterRestart)."

2. **`src/core/feature.ts`, interface `Hooks`**
   - Add `restarted?: (ticket: Ticket, status: string) => void;` with the doc comment: "A server restart moved the ticket to `status` (its old status's afterRestart), outside setStatus: no event, no milestone, and no `status` hook."
   - Change the doc comment on `status` to: "Every status change, as it's stored (a server restart's: see restarted)."

3. **`src/core/runner.ts`, the object `createLab` returns**
   - Add `restarted: (ids: string[]) => { for (const id of ids) { const t = store.getTicket(id); if (t) hook("restarted", t, t.status); } }` with the doc comment: "After a restart's markInterrupted: tells the features which tickets it moved."
   - Do not emit a `ticket` event. Do not call `setStatus`, `milestone` or the `status` hook (R10).

4. **`src/app.ts`, `startServer`**
   - Replace `const interrupted = store.markInterrupted(lab.statuses);` with:
     - `const interrupted = store.markInterrupted(lab.statuses);`
     - `lab.restarted(interrupted);`
   - This is synchronous and starts no awaited GitHub work: `relabel` only chains promises, so startup isn't blocked (R8).
   - In the "Data:" log line, use `interrupted.length` in both places it used `interrupted`.

5. **`src/features/issues/index.ts`**
   - Delete the comment line `// shortcut: a server restart's "interrupted" skips setStatus, so the label stays until the ticket moves again.`
   - In the returned `on`, add `restarted: (t, s) => relabel(t, s),` next to `status`.
   - Update the label comment above `queues` to end with: "…created the first time. A server restart's status changes (restarted) relabel the same way."
   - `relabel` already covers the rest:
     - no link: no calls (R4);
     - current label equals the new one: no calls (R5);
     - creates the label if missing (R6);
     - logs an error item per ticket on failure (R7);
     - runs changes in order per ticket, reading the stored current label at run time (R9).

6. **`test/core/runner.test.ts`, line 121**
   - Change `assert.equal(store.markInterrupted(makeLab({ store }).statuses), 2);` to `assert.deepEqual(store.markInterrupted(makeLab({ store }).statuses).sort(), ["a", "d"]);`.
   - The other callers (`store.test.ts`, `ship.test.ts`) ignore the return value and need no change.

7. **`test/features/issues/issues.test.ts`: new restart tests**
   - Add imports: `createTicket`, `MODELS` from `../../lab.ts`; `shipping` from `../../../src/features/ship/index.ts`; `type Store` from store.ts.
   - Add the helper `restartLab(gh: Gh, more: FeatureFactory[] = [])`. It returns `{ store, lab }` from `makeLab({ store: openStore(":memory:"), review: { maxRounds: 1, diff: () => "" }, more: [shipping({ gh, diff: () => "", pollMin: 0 }), issues({ gh, allowed: () => true }), ...more] })`.
   - Add the helper `linked(store, id, status, issue: number | null, label: string | null, phase = "build")`:
     - It calls `createTicket(store, { id, repo: "/tmp/repo", title: "t", prompt: "p", models: MODELS, status, phase, branch: \`agent/${id}\`, worktree: \`/tmp/wt-${id}\`, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 })`.
     - If `issue` is not null, it runs `INSERT INTO ticket_issues (ticket_id, repo, number, url, label) VALUES (?, 'octo/repo', ?, ?, ?)`.
   - Add the helper `restart(store, lab)`: `lab.restarted(store.markInterrupted(lab.statuses))`.
   - Add `flush = () => new Promise((r) => setTimeout(r, 20))`.
   - The fake `gh` records `args` into `calls: string[][]` and returns `""`.
   - The helper `edits(n)` returns the `issue edit` calls for issue `n`, mapped to `c.slice(5).join(" ")`.

   Tests to add:
   - **`"a restart: a running ticket's issue says stopped, not building"`** (AC1, AC8)
     - Setup: ticket `a`, `running`, issue 1, label `agent: building`; then restart and flush.
     - Assert the status is `interrupted`.
     - Assert a `["label", "create", "agent: stopped", "-R", "octo/repo", …]` call was made.
     - Assert `edits(1)` deep-equals `["--add-label agent: stopped --remove-label agent: building"]`.
     - Assert `ticket_issues.label` for `a` is `agent: stopped`.
   - **`"a restart: a push cut off is ship_failed, and the issue says it needs you"`** (AC2)
     - Setup: ticket `s`, `shipping`, issue 2, label `agent: shipping`.
     - Assert the status is `ship_failed`.
     - Assert `edits(2)` deep-equals `["--add-label agent: needs you --remove-label agent: shipping"]`.
   - **`"a restart: every status it cuts off is stopped on the issue"`** (AC3)
     - Setup: tickets in `queued` (issue 3), `needs_input` (4), `checking` (5), `plan_checking` (6, phase `plan`) and `reviewing` (7, phase `review`), each with label `agent: building`.
     - For each issue, assert one edit: `--add-label agent: stopped --remove-label agent: building`.
   - **`"a restart leaves the issues of tickets it doesn't move alone"`** (AC4, AC5)
     - Setup: linked tickets `merged` (10, label null), `done` (11, `agent: shipping`), `failed` (12, `agent: stopped`), `cancelled` (13, `agent: stopped`), `pr_open` (14, `agent: pr open`), plus an unlinked `running` ticket `u`.
     - Restart and flush.
     - Assert `calls` is empty.
     - Assert `u` is `interrupted` and the others' statuses are unchanged.
   - **`"a restart's relabel that fails is logged on its ticket; the others still go"`** (AC6, AC7)
     - The gh fake throws `Object.assign(new Error("gh failed"), { stderr: "HTTP 404" })` when `args[0] === "issue" && args[2] === "20"`.
     - Setup: tickets `a` (issue 20) and `b` (issue 21), both `running`, label `agent: building`.
     - Assert `lab.restarted(...)` doesn't throw.
     - Assert `a` is `interrupted`, and `store.listItems("a")` has an `error` item matching `/Could not label octo\/repo#20: HTTP 404/`.
     - Assert `edits(21)` deep-equals `["--add-label agent: stopped --remove-label agent: building"]`.
     - Assert `ticket_issues.label` for `a` is still `agent: building`.
   - **`"a ticket that moves right after a restart: the issue ends on its latest label"`** (AC9)
     - The gh fake awaits `setTimeout(5)` before returning, so the calls overlap.
     - Setup: ticket `a`, `running`, issue 30, label `agent: building`.
     - Restart, then right away (before flushing) call `lab.core.setStatus("a", "running")`. Flush 50ms.
     - Assert `edits(30)` deep-equals `["--add-label agent: stopped --remove-label agent: building", "--add-label agent: building --remove-label agent: stopped"]`.
     - Assert the stored label is `agent: building`.
   - **`"a restart tells no other feature: no status hook, no milestone"`** (AC10)
     - Pass a spy feature through `more`: `() => ({ name: "spy", on: { status: (t, s) => seen.push(\`status ${s}\`), milestone: (_id, n) => seen.push(\`milestone ${n}\`) } })`.
     - Setup: ticket `a`, `running`, issue 40, label `agent: building`. Restart and flush.
     - Assert `seen` is empty and `edits(40)` has one entry.

## Verification
- `npm run check` (tsc) passes: the new `restarted` hook type, the `string[]` return type and `app.ts` using `.length`.
- `npm test` passes, including the updated `runner.test.ts` assertion, the existing `store.test.ts`, `ship.test.ts` and `app.test.ts` (startup with the fake gh), and the new tests.
- Mapping to the acceptance criteria:
  - AC1, AC8: "a restart: a running ticket's issue says stopped, not building"
  - AC2: "a restart: a push cut off is ship_failed…"
  - AC3: "a restart: every status it cuts off is stopped on the issue"
  - AC4, AC5: "a restart leaves the issues of tickets it doesn't move alone"
  - AC6, AC7: "a restart's relabel that fails is logged on its ticket…"
    - The "server still starts" half is covered by `lab.restarted` being synchronous, never awaited, and each hook being wrapped in the runner's try/catch, plus `app.test.ts` still starting the server.
  - AC9: "a ticket that moves right after a restart…"
  - AC10: "a restart tells no other feature…"
  - AC11: `! grep -rn "skips setStatus" src`, part of the check command.

## Risks and open questions
- `markInterrupted`'s return type changes from a count to ids. The only production caller is `app.ts`, and only one test asserts on the value; both are updated in this plan.
- The new hook is called `restarted`, not `status`. That keeps R10: the audit trail and the other features still don't react to restart changes. Any future feature that should react to restarts must opt in with `on.restarted`.
- Relabels start before the server listens. They're fire-and-forget, so they don't delay startup. If gh is slow or offline, errors appear on the tickets a little after startup.

## Plan check: handed to you

The plan can be built almost as written. The code it relies on works the way it assumes: markInterrupted, the runner's hook wrapper, the relabel queue, the ticket_issues table, the createTicket, makeLab and shipping helpers, and tsc covering test/. Its tests would fail without the change. One gap: R11 asks for all similar wording to go, and the plan misses a sentence in the design notes saying a restart doesn't update the label.

- ✓ **AC1**: Steps 1–5: markInterrupted returns the moved ids, lab.restarted fires a new `restarted` hook, and issues calls relabel on it. Test "a restart: a running ticket's issue says stopped, not building" checks the status is interrupted, there is exactly one edit adding agent: stopped and removing agent: building, and the stored label.
- ✓ **AC2**: The same path. labelFor maps ship_failed (column "Needs you") to agent: needs you. Test "a restart: a push cut off is ship_failed…" checks the status and the single edit (add needs you, remove shipping).
- ✓ **AC3**: Test "a restart: every status it cuts off is stopped on the issue" covers queued, needs_input, checking, plan_checking and reviewing. Each issue gets one edit: add agent: stopped, remove agent: building.
- ✓ **AC4**: markInterrupted only returns ids it SELECTed for statuses that have afterRestart. Test "a restart leaves the issues of tickets it doesn't move alone" checks no gh calls for linked merged, done, failed, cancelled and pr_open tickets, and that their statuses don't change.
- ✓ **AC5**: relabel returns early when there is no link. The same test includes an unlinked running ticket `u`, asserts it becomes interrupted and that there are no calls.
- ✓ **AC6**: relabel's existing try/catch records an error item. The failure test checks `a` is interrupted and has an error item matching /Could not label octo\/repo#20: HTTP 404/. That startup isn't blocked rests on the call being synchronous and never awaited, plus the existing app.test.ts startup; no test starts the server while gh fails.
- ✓ **AC7**: Each ticket has its own queue. In the same test issue 20 fails and edits(21) still has the stopped relabel.
- ✓ **AC8**: relabel creates the label when it hasn't been made yet (the `created` set). The AC1 test checks that a `label create agent: stopped -R octo/repo` call happens.
- ✓ **AC9**: The per-ticket queue reads the stored label when each change runs. Test "a ticket that moves right after a restart…" uses a delayed fake gh and calls setStatus('a','running') right after the restart. It checks the two edits run in order and the stored label ends as agent: building.
- ✓ **AC10**: Step 3 calls only the new `restarted` hook: no event, no setStatus, no milestone, no `status` hook. Test "a restart tells no other feature…" uses a spy feature on status and milestone and asserts it records nothing.
- ✓ **AC11**: Step 5 deletes the shortcut comment. The check command includes `! grep -rn "skips setStatus" src`.

### Problems

- R11 is only partly met. It also asks to remove "any equivalent wording elsewhere that says a restart's `interrupted` skips label updates." docs/design-notes/steps/07b-issues.md line 13 still says: "A server restart that interrupts a run doesn't update the label; the next status change does." The plan doesn't touch that file, and the check command's grep only searches src. (The wording in feature.ts's `status` hook doc is handled by step 2.)
