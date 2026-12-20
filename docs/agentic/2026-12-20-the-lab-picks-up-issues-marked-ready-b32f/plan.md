# Plan: The lab picks up issues marked ready

| | |
|---|---|
| Ticket | `t-mxvzvlmy-b32f` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
When `AUTO_START=on`, the issues feature polls every GitHub repo the lab offers, every `ISSUE_POLL_MIN` minutes (default 5). It starts open, unblocked `agent: ready` issues by trusted authors, oldest first, through the same code path as the new-ticket dialog. At most MAX_PARALLEL auto-started tickets are in flight at a time. Each start is recorded in `ticket_issues`, so an issue is never started twice.

## Changes

### 1. `src/features/issues/auto.ts` (new, pure helpers)
- `export const READY_LABEL = "agent: ready";`
- `export function autoStartSettings(env: Record<string, string | undefined>): { enabled: boolean; pollMin: number }`
  - `AUTO_START` defaults to `"off"`. Any value other than `on` or `off` throws `Error("AUTO_START must be on or off")`.
  - `ISSUE_POLL_MIN` defaults to `5`. Read it with `Number(...)`. If the value is not finite or is `<= 0`, throw `Error(\`ISSUE_POLL_MIN must be a positive number of minutes, not "${raw}"\`)`. It is validated even when AUTO_START is off.
- `export function autoInFlight(status: string, info: StatusInfo | undefined, prOpened: boolean): boolean`
  - Returns false when any of these is true: `prOpened`; `status` is `merged`, `cancelled` or `failed`; `info?.column === "Stopped"`; `info?.step === "finished"`.
  - Returns true otherwise, so Needs you counts as in flight.

### 2. `src/core/overrides.ts`
Add two entries to `SETTINGS`, right after `MAX_PR_RUNS`:
- `{ name: "AUTO_START", meaning: "on or off: start open issues labelled \"agent: ready\" by owners, members and collaborators, in the GitHub repos you can pick (default off)" }`
- `{ name: "ISSUE_POLL_MIN", meaning: "Minutes between looks for issues labelled \"agent: ready\" (default 5)" }`

Also add both rows to the settings table in `docs/guide/configuration.md`, in the same style as the rows already there.

### 3. `src/features/issues/github.ts`
- Add `authorAssociation` to the issue node fields in `BACKLOG_QUERY`.
- `BacklogIssue` gains `association: string`.
- `listIssues` sets `association: i.authorAssociation ?? "NONE"`.

Nothing else changes. Only the 100 newest open issues are read; see Risks.

### 4. `src/features/tickets/index.ts`
- Extract the body of the `POST /api/tickets` handler (everything after `readJson`) into `export async function startTicket(deps: TicketDeps, body: Record<string, unknown>): Promise<Ticket>`.
  - It covers: resolveRepo, form/prompt, title, models, openTicket, then install and enqueue.
  - It returns `store.getTicket(id)!`.
- The handler becomes `reply(201, lab.view(await startTicket({ lab, repos, worktreeRoot }, await readJson(req))))`.
- Behaviour is unchanged.

### 5. `src/features/issues/index.ts`
**New setting**
- Add `autoStart?: { enabled: boolean; pollMin: number; maxParallel: number; offered: () => string[]; start: (body: Record<string, unknown>) => Promise<Ticket> }` to `IssueSettings`.
- When it is absent or `enabled` is false, nothing below runs.

**Migration**
Append a third migration string:
`"ALTER TABLE ticket_issues ADD COLUMN auto INTEGER NOT NULL DEFAULT 0; ALTER TABLE ticket_issues ADD COLUMN pr INTEGER NOT NULL DEFAULT 0;"`

**`serial(ticketId, fn)`**
- Move relabel's per-ticket chain (the `queues` Map) into `const serial = (id: string, fn: () => Promise<void>) => { const p = (queues.get(id) ?? Promise.resolve()).then(fn); queues.set(id, p); }`.
- `relabel` uses it.

**`requestOf(name, cwd, number)`**
- Move the body of the `GET /api/issues/:n` handler (after `origin`) into `async function requestOf(name: string, cwd: string, number: number)`.
- It returns `{ number, title, url, request, prefill?, appendix? }`. The route calls it.

**`prOpened`**
Also runs `UPDATE ticket_issues SET pr = 1 WHERE ticket_id = ?`.

**`linked(name, number): boolean`**
- Read `SELECT ticket_id FROM ticket_issues WHERE lower(repo) = lower(?) AND number = ?`.
- True if any of those tickets exists with `status !== "cancelled"`.

**`inFlightCount(): number`**
- Read `SELECT ticket_id, pr FROM ticket_issues WHERE auto = 1`.
- Count the tickets that exist and pass `autoInFlight(t.status, core.statuses[t.status], r.pr === 1)`.

**`blocked(keys: string[], open: Set<string>): Promise<boolean>`**
- `keys` and `open` are lowercase `owner/name#n`.
- A key in `open` means blocked.
- Otherwise run `gh(["issue", "view", n, "-R", repo, "--json", "state"], cwd)`. A `state` other than `"CLOSED"` means blocked. A gh error also means blocked.
- `cwd` is the candidate's repo folder.

**`pollReady(): Promise<{ started: string[] }>`**
- Only one poll runs at a time: `polling ??= run().finally(() => (polling = null))`, the same pattern as `running`.
- `run()` does the following:
  1. `free = maxParallel - inFlightCount()`. If `free <= 0`, return `{ started: [] }`. No issues are read.
  2. For each `{ name, cwd }` of `githubRepos(autoStart.offered())`, call `listIssues(gh, name, cwd)`. On error, `console.error(\`Auto-start: could not read the issues of ${name}: ${msg}\`)` and continue with the next repo.
  3. `open` = the set of lowercase `${name}#${i.number}` over everything fetched.
  4. Candidates are issues that meet all of these:
     - `labels.some(l => l.toLowerCase() === READY_LABEL)`;
     - `TRUSTED.includes(i.association)`;
     - `!linked(name, i.number)`.

     Sort by `createdAt` ascending (string compare), then by key.
  5. For each candidate, while `started.length < free`:
     - `keys` = the issue's `blockedBy` plus `accepted()` blockers whose issue_key equals its key, all lowercased and deduped. If `await blocked(keys, open)`, skip it.
     - `r = await requestOf(name, cwd, n)`.
     - `body = { repo: cwd, title: r.title, issue: n, ...(r.prefill ? { form: r.prefill.form, answers: r.prefill.answers, appendix: r.appendix } : { prompt: r.request }) }`.
     - `t = await autoStart.start(body)`. If start or requestOf throws, `console.error(\`Auto-start: could not start ${name}#${n}: ${msg}\`)` and continue. The issue takes no slot.
     - Then:
       - `UPDATE ticket_issues SET auto = 1 WHERE ticket_id = ?`;
       - `core.addItem(t.id, { kind: "setup", text: \`Started automatically: ${name}#${n} has the "agent: ready" label.\`, meta: {} })`;
       - `serial(t.id, …)` runs `gh(["issue", "edit", n, "-R", name, "--remove-label", READY_LABEL], t.repo)`. On error it adds the item `{ kind: "error", text: \`Could not remove the "agent: ready" label from ${name}#${n}: …\` }`;
       - push `t.id`.
- No model call is made, so there is no spend.

**Feature return**
- Add `start()`: if auto-start is enabled, `const poll = () => pollReady().catch(e => console.error(\`Auto-start: ${e.message}\`)); void poll(); setInterval(poll, pollMin * 60_000).unref();`
- Add `pollReady` to `api`.

### 6. `src/app.ts`
- Before `createLab`, add `const autoStart = autoStartSettings(env);`. A bad value stops the server.
- Declare `let begin: (body: Record<string, unknown>) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };`.
- Pass to `issues({...})`: `autoStart: { ...autoStart, maxParallel, offered: () => listRepos(repos).map((r) => r.path), start: (b) => begin(b) }`.
- After `open = …`, add `begin = (b) => startTicket({ lab, repos, worktreeRoot }, b);`.
- Import `startTicket` and `autoStartSettings`.

### 7. Tests, in the existing `test/features/issues/issues.test.ts` (no new file)
Add a helper `readyLab(o)` to the file. It:
- makes temp git repos with `remote.origin.url` set to `https://github.com/octo/demo.git` and `https://github.com/octo/other.git` (as prefill.test.ts does), plus a repo with no origin;
- uses one store, shared so the restart case can reuse it;
- uses a fake `gh` that answers:
  - `api graphql` from a per-repo backlog map; a repo set to an Error rejects;
  - `issue view N -R r --json state` from a state map;
  - `issue view N … --json number,title,…` with an issue whose association is MEMBER;
  - `label create`, `issue comment` and `issue edit`. Edit can be set to fail for `--remove-label`.

  It records every call.
- uses a fake `start(body)`:
  - it creates a ticket with `createTicket(store, …)` (MODELS, status queued, autoApprove false), calls `lab.created(t, { baseBranch: null, body })` and records the body;
  - it can be set to throw;
- uses `makeLab({ store, more: [issues({ gh, allowed: () => true, query: throwingQuery, autoStart })] })`.

Backlog nodes include `authorAssociation`, `createdAt` and `labels`.

New tests:
- `"auto-start settings: off and 5 minutes by default; bad values stop the server"`
  - `autoStartSettings({})` returns `{enabled:false,pollMin:5}`.
  - With AUTO_START on, it returns enabled.
  - ISSUE_POLL_MIN `"0"`, `"-1"` and `"abc"` each throw /ISSUE_POLL_MIN/.
  - AUTO_START `"maybe"` throws /AUTO_START/.
- `"auto-start off: no issues are read on a timer"`
  - With `mock.timers.enable({ apis: ["setInterval"] })`, enabled false, `lab.start()`, then tick 30 minutes.
  - No `api graphql` calls and no tickets.
- `"auto-start on: polls at start and every ISSUE_POLL_MIN minutes"`
  - With pollMin 5: one graphql call per GitHub repo after start, and one more each after `tick(5 * 60_000)`. Flush with setImmediate.
- `"a ready issue by a member starts like a dialog pick"`, through `api.pollReady`:
  - the start body equals `{ repo, title, issue: 12, prompt }` and has no `models`, `base` or `autoApprove`;
  - the prompt matches /Resolve GitHub issue octo\/demo#12/;
  - a `ticket_issues` row exists with auto 1;
  - an `issue comment` call is made;
  - an `issue edit` with `--remove-label agent: ready` is made;
  - the ticket has the item /Started automatically: octo\/demo#12 has the "agent: ready" label/.
- `"only owners, members and collaborators"`
  - NONE and CONTRIBUTOR authors: no start, and no comment or edit calls for them.
  - OWNER and COLLABORATOR: both start.
- `"closed, unlabelled or blocked issues wait"`
  - Unlabelled: no start. A closed issue is absent from the OPEN list, so it does not start.
  - Each blocker source is checked in its own case and blocks the issue:
    - a GitHub link (blockedBy node OPEN);
    - a body phrase "depends on #3" with #3 open in the backlog;
    - an accepted lab suggestion (insert into issue_links state 'accepted').
  - When #3 is removed from the backlog and the state map says CLOSED, the next poll starts the issue.
- `"one ticket per issue unless it was cancelled"`
  - With a linked ticket in status running, failed (Stopped), pr_open or merged, plus the label: no second start.
  - With status cancelled: a new start.
- `"at most MAX_PARALLEL auto tickets in flight"`
  - maxParallel 2, two auto tickets (running, needs_input) and three ready issues: the poll starts none and makes no graphql call.
  - After `prOpened` on one: the next poll starts exactly the oldest ready issue.
  - With the other set to cancelled: the next poll starts one more. failed and stopped are checked through `autoInFlight` unit asserts.
- `"hand-started tickets don't count"`
  - maxParallel 2 and two running tickets without auto: two issues start.
- `"oldest first across repos"`
  - Issues in demo and other with interleaved createdAt: the start order matches createdAt.
  - With maxParallel 1, only the oldest starts.
- `"a repo not on GitHub is skipped"`
  - offered includes the no-origin dir: no graphql call for it and no throw.
- `"a repo whose issues can't be read is retried"`
  - demo rejects and other works: other's issue starts.
  - The next poll calls demo's graphql again.
- `"a failed start leaves nothing and is retried"`
  - start throws: no ticket_issues row and no remove-label edit.
  - The next poll calls start again for the issue.
- `"a label that can't be removed is logged and doesn't restart the issue"`
  - The remove-label edit throws: the ticket has an error item matching /octo\/demo#12/.
  - The second poll does not call start.
- `"after a restart no issue starts twice"`
  - Poll, then build a second lab with the same store and a new `issues(...)`, then poll: start is not called again.
- `"polls spend nothing"`
  - `store.spentSince(0)` is the same before and after polls with no qualifying issue. The query fake throws if it is called.

## Verification
- `npm run check` (tsc) and `npm test` (node --test) pass.
- AC1: "auto-start off: no issues are read on a timer"
- AC2: "auto-start settings: …" and "auto-start on: polls at start and every ISSUE_POLL_MIN minutes"
- AC3: "a ready issue by a member starts like a dialog pick". Defaults for models, base and auto-approve are those of `openTicket`, reached unchanged through `startTicket`.
- AC4: "only owners, members and collaborators"
- AC5: "closed, unlabelled or blocked issues wait"
- AC6: "one ticket per issue unless it was cancelled"
- AC7: "at most MAX_PARALLEL auto tickets in flight"
- AC8: "hand-started tickets don't count"
- AC9: "oldest first across repos"
- AC10: "a repo not on GitHub is skipped"
- AC11: "a repo whose issues can't be read is retried"
- AC12: "a failed start leaves nothing and is retried"
- AC13: "a label that can't be removed is logged and doesn't restart the issue"
- AC14: "after a restart no issue starts twice"
- AC15: "polls spend nothing"
- The existing POST /api/tickets tests still pass, which shows the `startTicket` extraction changed nothing.

## Risks and open questions
- Only the 100 newest open issues per repo are read (the existing backlog query). An older `agent: ready` issue in a repo with more than 100 open issues is not seen. This is accepted for now.
- A blocker outside the fetched backlog costs one `gh issue view` per poll. If that lookup fails, the issue counts as blocked, which is the safe choice.
- A start that fails after `createWorktree` but before the ticket record can leave a stray worktree folder. This is the same as the dialog today.
- No new review-like phase or output schema is added, so the e2e fake model needs no change.

## Visual check

Skipped: No UI files change: the Settings screen lists the new settings from the server's SETTINGS data, and auto-started tickets use the existing board.

## Task list

1. **Settings and pure helpers**: Changes 1–2: new src/features/issues/auto.ts (READY_LABEL, autoStartSettings, autoInFlight); AUTO_START and ISSUE_POLL_MIN in SETTINGS and docs/guide/configuration.md; the 'auto-start settings' test. (AC2) Check: `npm run check && node --test test/features/issues/issues.test.ts`
2. **Author association and startTicket**: Changes 3–4: authorAssociation in the backlog query and BacklogIssue.association; extract startTicket from the POST /api/tickets handler, with no change in behaviour. (AC3, AC4) Check: `npm run check && npm test`
3. **Poll and start ready issues**: Changes 5–7: the migration, serial, requestOf, linked, inFlightCount, blocked, pollReady, start() and the prOpened flag in the issues feature; wiring in app.ts; all new tests in issues.test.ts. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12, AC13, AC14, AC15) Check: `npm run check && npm test`

## Plan check: handed to you

The plan can mostly be built as is: every acceptance criterion is listed in a task with a named test, every task has a check command, and nothing acts outside the worktree. The code it relies on exists and works as it assumes. Several tests don't check every part of their criterion: the step label in AC3, the app.ts startup and wiring, "still runs" in AC13, and failed/stopped through a real poll in AC7.

- ✓ **AC1**: Task 3: start() only polls when autoStart.enabled. Test 'auto-start off: no issues are read on a timer' uses mocked setInterval, ticks 30 minutes, and checks there are no graphql calls and no tickets.
- ✓ **AC2**: Task 1: autoStartSettings defaults to off and 5 minutes and throws a message naming ISSUE_POLL_MIN. Tests 'auto-start settings…' (0, -1, abc) and 'auto-start on: polls at start and every ISSUE_POLL_MIN minutes'. Server-level refusal to start depends on the untested app.ts call (see problems).
- ✓ **AC3**: Tasks 2 and 3: startTicket is extracted and pollReady builds the start body from requestOf. Test 'a ready issue by a member starts like a dialog pick' checks the body, ticket_issues auto=1, the comment, the remove-label edit and the activity item. It does not assert the step-label add, and it uses a fake start (see problems).
- ✓ **AC4**: Task 2 adds authorAssociation; task 3 filters candidates on TRUSTED. Test 'only owners, members and collaborators' covers NONE and CONTRIBUTOR (no start, comment or edit) and OWNER and COLLABORATOR (both start).
- ✓ **AC5**: Task 3: label filter, OPEN-only backlog, and blocked() over GitHub links, body phrases and accepted suggestions. Test 'closed, unlabelled or blocked issues wait' checks each source separately, then that the issue starts once the blocker is closed.
- ✓ **AC6**: Task 3: linked() ignores only cancelled tickets. Test 'one ticket per issue unless it was cancelled' covers running, failed, pr_open and merged (no start) and cancelled (new start).
- ✓ **AC7**: Task 3: inFlightCount with autoInFlight and the pr flag set in prOpened. Test 'at most MAX_PARALLEL auto tickets in flight' covers none started, the oldest starting after prOpened, and one more after cancel. Failed and stopped are only checked through autoInFlight unit asserts.
- ✓ **AC8**: Task 3: only auto=1 rows are counted. Test 'hand-started tickets don't count'.
- ✓ **AC9**: Task 3: candidates from all repos sorted by createdAt. Test 'oldest first across repos', including maxParallel 1.
- ✓ **AC10**: Task 3: githubRepos() drops repos without a GitHub origin. Test 'a repo not on GitHub is skipped'.
- ✓ **AC11**: Task 3: each repo's listIssues error is caught and logged, and the loop goes on. Test 'a repo whose issues can't be read is retried'.
- ✓ **AC12**: Task 3: errors from start and requestOf are caught before any marking. Test 'a failed start leaves nothing and is retried' checks no ticket_issues row, no remove-label edit, and start called again. Its fake start throws before anything, so the real clone-fetch failure path isn't exercised.
- ✓ **AC13**: Task 3: the remove-label edit runs in serial() and logs an error item; linked() stops a restart. Test 'a label that can't be removed is logged and doesn't restart the issue'. It does not assert that the ticket still runs.
- ✓ **AC14**: Task 3: starts are recorded in ticket_issues. Test 'after a restart no issue starts twice' builds a second lab on the same store.
- ✓ **AC15**: Task 3: the poll makes no model call. Test 'polls spend nothing' compares store.spentSince(0) before and after, with a query fake that throws if called.

### Problems

- Step 7, AC3 test: it checks the 'agent: ready' remove-label edit but not that the step label is added (an issue edit with --add-label 'agent: …'), which AC3 requires. Default models, base branch and auto-approve off are only implied because the fake start body has no models/base/autoApprove; the real startTicket path is never run in an auto-start test.
- Step 6 (app.ts) is untested: AC2 requires that the server does not start on a bad ISSUE_POLL_MIN, but the test only calls autoStartSettings, so nothing fails if app.ts never calls it. Nothing checks that `begin` is set to startTicket either; if it isn't, every auto-start throws 'The lab is not ready' and no test fails.
- Step 7, AC13 test: it checks the error item and that the issue isn't started again, but not that the ticket still runs (for example, it stays queued or running and is not failed).
- Step 7, AC7 test: only PR open and cancelled free a slot through a real poll; failed and stopped are only checked with autoInFlight unit asserts. CLAUDE.md asks that each branch of the criterion is checked.
- Step 7, AC12 test: the fake start throws before creating anything, so it can't show that a real clone-fetch failure in startTicket/openTicket leaves no ticket. It only shows that pollReady writes nothing itself when start throws.
