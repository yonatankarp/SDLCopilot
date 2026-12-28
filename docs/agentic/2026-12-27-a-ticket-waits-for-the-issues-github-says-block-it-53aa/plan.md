# Plan: A ticket waits for the issues GitHub says block it

| | |
|---|---|
| Ticket | `t-my62z5ze-53aa` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 2 |

## Plan

## Goal
A ticket made from a GitHub issue runs its spec at once. Its plan (and so the build) waits until every issue that blocks it is closed or merged in the lab. The ticket shows the wait in the inbox and on its Now screen, and checks again when a lab PR merges and on every PR poll look. Only after a real wait does it bring the branch up to date with the base, before the plan starts. The issue picker shows "blocked by #n" for open blockers only.

## Changes

### 1. `src/features/issues/github.ts`
- Add `ISSUE_BLOCKERS_QUERY`: `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { body blockedBy(first: 50) { nodes { number title url state repository { nameWithOwner } } } } } }`.
- Add `export async function issueBlockers(gh, repo, number, cwd): Promise<{ body: string; linked: { key: string; title: string; url: string; open: boolean }[] }>`. It calls `gh(["api","graphql","-f",`query=${ISSUE_BLOCKERS_QUERY}`,"-f",`owner=…`,"-f",`name=…`,"-F",`number=${number}`], cwd)`.
  - If `raw.errors?.length`, throw `new Error(raw.errors[0].message)`. This is how a repo without issue dependencies fails.
  - If `data.repository.issue` is null, throw `new Error("issue not found")`.
  - Each `key` is `nameWithOwner#number`. `open` is `state === "OPEN"`.

### 2. `src/features/issues/index.ts`
- Export these types:
  - `BlockerRef = { key: string; label: string; url: string; title: string }`. `label` is `#67` for the ticket issue's own repo, and `owner/name#67` for any other repo.
  - `Unreadable = { key: string; label: string; why: string }`.
  - `Blockers = { open: BlockerRef[]; unreadable: Unreadable[]; error: string }`.
- Add `mergedInLab(key)`: true when a `ticket_issues` row with `lower(repo)` and `number` matching the key belongs to a ticket whose status is `merged`.
- Add `async function blockersOf(t: Ticket): Promise<Blockers | null>`:
  1. If `linkOf(t.id)` is missing, return `null`.
  2. Call `issueBlockers(gh, l.repo, l.number, t.repo)`. If it throws, return `{ open: [], unreadable: [], error: errText(e) }`.
  3. `seen` starts with the issue's own key, lowercased.
  4. For the GitHub links: skip any key already seen. Push a link to `open` when it is open and not `mergedInLab`.
  5. Then take the other sources, in this order: `bodyBlockers(l.repo, body)`, then `accepted()` rows whose `issue_key` is the issue's key. Lowercase and dedupe them against `seen`. For each one, call `gh(["issue","view",n,"-R",repo,"--json","state,title,url"], t.repo)`. Push it to `open` when `state !== "CLOSED"` and it is not `mergedInLab`. A throw goes to `unreadable` (`key`, `label`, `errText`).
  6. Return `{ open, unreadable, error: "" }`.
- `api` and `IssuesApi` gain `blockersOf` and `issueOf: (ticketId) => linkOf(ticketId)`.
- `GET /api/issues` (the picker and the backlog): after building `list`, keep only the open blockers in each `blockedBy` (R17):
  - A blocker in the same repo stays only if its number is in the open list.
  - A blocker in another repo is looked up once per request with `gh issue view n -R repo --json state`, using a `Map` cache. It is dropped when `state === "CLOSED"`. When the lookup fails it is kept, since it may still block.
- `labelFor` needs no change: `activity: "waiting"` gives the label `agent: waiting`.

### 3. `src/features/issues/auto.ts`
- In `autoInFlight`, add `if (info?.waiting) return false;` right after the `prOpened` check.

### 4. `src/core/worktree.ts`
- Next to the existing `mergeBaseInto`, add `export async function updateFromBase(repo: string, worktree: string, baseRef: string): Promise<string>`:
  1. When `baseRef` is `refs/remotes/origin/<b>`, run `await gitAsync(repo, ["fetch","origin",b])` without a catch. A failed fetch throws, because R12 asks for the base as it is on GitHub now.
  2. Then `const r = await mergeBaseInto(repo, worktree, baseRef)`.
  3. If `r === "conflict"`, throw `new Error(`merging ${shown} conflicted`)`. `shown` is `baseRef` without `refs/remotes/`.
  4. Return `shown`.
- It reuses `mergeBaseInto`. There is no second merge helper.

### 5. `src/app.ts`
- `gates({ start: (b) => begin(b), updateBranch: async (t) => updateFromBase(t.repo, t.worktree, await baseOf(t)) })`. `baseOf` already uses `ticketBaseRef`, so a null `base_branch` falls back to the repo's default base.

### 6. `src/features/gates/wait.ts` (new)
- Add `export function waitingText(labels: string[]): string`:
  - one label: `Waiting for #67 to merge`;
  - two: `Waiting for #67 and #68 to merge`;
  - more: `Waiting for #67, #68 and #69 to merge`.
- Add `export type WaitMeta = { state: "checking" | "waiting" | "stopped" | "released"; pending: { prompt: string; resume: boolean; byYou: boolean }; open: BlockerRef[]; unreadable: Unreadable[]; error: string; waited: boolean; note: string; at: number }`.

### 7. `src/features/gates/index.ts`
- Add `GateSettings.updateBranch?: (t: Ticket) => Promise<string>`. It returns the base's name. When it is absent (tests that don't pass one), the update step is skipped.
- Add two statuses:
  - `blockers_checking: status("Running", "Checking blockers", "active", { cancellable: true, background: true, step: "plan", afterRestart: "blocked_by" })`. Cancel ends it at once through the runner's `background` path.
  - `blocked_by: status("Running", "Waiting for blockers", "neutral", { cancellable: true, resting: true, step: "plan", activity: "waiting", waiting: true })`.
  - Neither has `followUp`.
- The state is one `kind: "wait"` item per wait, updated in place with `addItem(id, { ...w, meta }, w.id)`. `waitItem(id)` is the newest one. The page registers this kind as hidden (change 10), so it is recorded state, not a history line. History lines are separate `setup` items, added only when there is something to say.
- Add `planWhenFree(ticketId, prompt, resume, byYou): boolean`:
  - If `core.feature("issues")?.issueOf(ticketId)` is undefined, return false. The caller then enqueues as it does today, and no GitHub read is made.
  - Otherwise:
    1. add a wait item with `text: ""` and `meta: { state: "checking", pending: { prompt, resume, byYou }, open: [], unreadable: [], error: "", waited: false, note: "", at: Date.now() }`;
    2. `setStatus(ticketId, "blockers_checking")`;
    3. `void check(ticketId, "first")`;
    4. return true.
  - Nothing awaits the check inside a run's slot. `documentReady` stays synchronous, so on the auto-approve path the spec run's slot closes first, and a Cancel then reaches `blockers_checking` through the background path.
- In `decide`, spec branch: `const prompt = planFromSpecPrompt(feedback, core.planOutputs(), !t!.plannerAsks); if (!planWhenFree(ticketId, prompt, true, !by)) enqueue(ticketId, prompt, { resume: true, byYou: !by });`. Everything before it stays as it is.
- Add `const inflight = new Map<string, Promise<void>>()`. `check(id, mode)` returns the promise in flight, or stores `run(id, mode).catch(log).finally(() => inflight.delete(id))`.
- `expected(mode)` is `blockers_checking` for `first`, and `blocked_by` for `again` and `resume`.
- Add `async function run(id, mode: "first" | "again" | "resume")`:
  1. Read the wait item `w`. If there is none, or its state isn't `checking` or `waiting`, return.
  2. Get `const r = await issues.blockersOf(t)`, wrapped so a throw becomes `{ open: [], unreadable: [], error }`.
  3. Read the ticket again. If its status isn't `expected(mode)`, return without changes. It was cancelled meanwhile, and `on.cancelling` already set the state to `stopped`.
  4. In `first` mode:
     - If `r.error`, set `note = `Couldn't read the blockers of ${repo}#${n}: ${r.error}. The plan starts without waiting.``, add a `setup` item with that text, and release.
     - If `r.unreadable.length`, set `note = `Couldn't read ${labels joined ", "} (${why}): the ticket doesn't wait for ${it|them}.`` and add a `setup` item with it. Then continue.
  5. In `again` or `resume` mode, when `r.error` or `r.unreadable.length` is set, the ticket keeps waiting (R15):
     - save `{ ...w.meta, open: [...r.open, ...w.meta.open.filter((b) => r.unreadable.some((u) => u.key === b.key))], error: r.error || unreadable reasons joined, at }`;
     - keep the status `blocked_by` (`resume` set it);
     - return.
  6. If `r.open.length`:
     - save `{ state: "waiting", open: r.open, unreadable: r.unreadable, error: "", waited: true, at }` with `text = waitingText(labels)`;
     - if the status isn't already `blocked_by`: `setStatus(id, "blocked_by")` and add a `setup` item `${waitingText(labels)}: the plan starts when ${it|they} close${s}.`;
     - return.
  7. Release:
     1. If `w.meta.waited`:
        1. Add a `setup` item: `${labels of w.meta.open} closed.` (or `No issue blocks it any more.`).
        2. If `updateBranch` is set: `await core.feature("artifacts")?.idle(id)`, then `try { base = await updateBranch(store.getTicket(id)!) }`. On a throw: save the state as `stopped`, add an error item `Could not bring the branch up to date with the base branch: ${why}. Resume tries again, then starts the plan.`, then `if (status === "blocked_by") setStatus(id, "failed")`, and return.
        3. Read the ticket again. If its status isn't `blocked_by`, return: a Cancel during the update wins, and the state stays `stopped`.
        4. Add a `setup` item: `Brought the branch up to date with ${base}.`
     2. A ticket that never waited is never updated (R12, AC10).
     3. Save the state as `released`, keeping `note`.
     4. If it waited, add a `setup` item: `The plan starts.`
     5. `enqueue(id, pending.prompt, { resume: pending.resume, byYou: pending.byYou })`.
- `recheckBlocked(): Promise<void>`: for each ticket with status `blocked_by`, in order, `await check(t.id, "again")`.
- `resumeWait(ticketId): boolean`:
  - If the status is `cancelled` or `failed` and the newest wait item's state is `stopped`: set the state to `waiting`, `setStatus(ticketId, "blocked_by")`, `void check(ticketId, "resume")`, and return true.
  - Otherwise return false.
- `on.cancelling`: for `blocked_by` and `blockers_checking`, save the wait item's state as `stopped`.
- `on.status: (t, s) => { if (s === "merged") void recheckBlocked().catch(log); }`.
- `summary`:
  - `blocked_by` returns `{ phase: waitingText(labels) }`;
  - `blockers_checking` returns `{ phase: "Checking what blocks it" }`.
- `fields` adds:
  - `blockers: { open, unreadable, error, at }` while the status is `blocked_by` or `blockers_checking`, and `null` otherwise;
  - `blockerNote: t.phase === "plan" && w?.meta.note ? w.meta.note : null`. The note stays on the drawer until the plan is approved.
- `api` (and `GatesApi`) gain `planWhenFree`, `recheckBlocked` and `resumeWait`.

### 8. `src/features/tickets/index.ts`
- In `startTicket`, both `lab.enqueue(id, first.prompt)` calls (lines 90 and 98) become `startFirst()`, defined as `() => { if (!(first.phase === "plan" && lab.feature("gates")?.planWhenFree(id, first.prompt, false, false))) lab.enqueue(id, first.prompt); }`.
- In `POST /api/tickets/:id/messages`, after `addItem(user)` and before `enqueue`: `if (lab.feature("gates")?.resumeWait(ticket.id)) return reply(202, { ok: true });`.

### 9. `src/features/ship/index.ts`
- Add `const poll = async () => { try { return await shipper.poll(); } finally { await core.feature("gates")?.recheckBlocked().catch((e) => console.error(`Blockers: ${e.message}`)); } }`.
- Use it in `start()`'s loop and as `api.poll`.

### 10. Page
- `public/js/features/gates.js`:
  - `registerItem("wait", null)`: recorded, not shown.
  - `registerNow("blocked_by", …)`:
    - `turn: "lab"`, `say` from `t.summary.phase` with its first letter lowercased, `next: "the plan starts when they close"`;
    - body: a `section.waiting-for` with `h3` "Waiting for" and `p.muted` "The plan starts when these close. The lab checks again on each PR poll and when a PR merges in the lab.";
    - then one `div.blocker` per open blocker: an `a` (href url, target _blank, rel noopener noreferrer) with text `label`, then ` ${title}`;
    - `p.check-failed` `The last check failed: ${error}. The next look tries again.` when `error` is set;
    - `p.muted` `Couldn't read: ${labels}` when `unreadable` is not empty;
    - `p.spec-approved` "Spec approved: your approval is recorded.";
    - `costLine(t)`.
  - `registerNow("blockers_checking")`: `turn: "lab"`, say "checking what blocks it".
  - `registerHead((t) => t.blockerNote ? [el("p", { className: "blocker-note" }, md(t.blockerNote))] : [])`. This is the R14 note on the Now screen while the plan runs.
- `public/css/features/gates.css`:
  - `.waiting-for` and `.blocker` as blocks (border, padding, gap);
  - `.check-failed` and `.blocker-note` in the attention colour.
- `public/js/core/board.js`, `workingRow`: when `t.blockers?.open?.length`, the phase is built as nodes: `"Waiting for "`, then the links (`a` with `onclick: (e) => e.stopPropagation()`) joined with `", "` and a final `" and "`, then `" to merge"`.
- `public/js/shared/runs.js`: add `"blocked_by"` and `"blockers_checking"` to `LAB_WORKING`.
- `public/js/features/issues.js`, picker list:
  - each entry is `el("div", { className: "issue-option" }, button, …blockedSpan)`, and the button text is unchanged;
  - `blockedSpan` is `span.blocked-by` with "blocked by " and links (`#n` for the same repo, `o/r#n` otherwise) to `https://github.com/<repo>/issues/<n>`, separated by ", ", when `i.blockedBy.length`;
  - the server has already removed closed blockers.
  - `public/css/features/issues.css` gets `.issue-option` and `.blocked-by`.

### 11. E2E fakes: `test/e2e/serve.ts`, both `gh` and `demoGh`
- `isBacklogQuery` also requires `!args.some((a) => a.includes("issue(number"))`.
- Add `blockersGraphql(args)`, used by both fakes before `isBacklogQuery`, and read `n` from the `number=` arg:
  - for `n === 7`, it answers `{ data: { repository: { issue: { body: "", blockedBy: { nodes: [{ number: 5, title: "Fix: add() subtracts", url: "https://github.com/octo/demo/issues/5", state: "OPEN", repository: { nameWithOwner: "octo/demo" } }] } } } } }`;
  - for every other number, it answers `{ errors: [{ message: "Field 'blockedBy' doesn't exist on type 'Issue'" }] }`.
- So no e2e ticket waits except one from #7. A #5 ticket can't wait on the suggestion that "suggested dependencies" accepts ("#5 waits on #6"), because an error stops the read before accepted links. It only gets the setup note.

### 12. `test/lab.ts`
- Add `TestLab.updateBranch?` and pass it as `gates({ start: t.start, updateBranch: t.updateBranch })`.

### 13. Tests: `test/features/issues/issues.test.ts`
Add a `waitLab()` helper next to `readyLab`. It reuses `makeLab`, `createTicket`, `specResult` and `shipping`, and has:
- a fake `gh` answering the single-issue query from `linked: Record<number, {number, state}[]>` and `bodies: Record<number, string>`;
- failure switches `fail.graphql` (throws) and `fail.errors` (GraphQL `errors`);
- `issue view … state,title,url` answered from `states`, with `failView: Set<string>`;
- `updateBranch: mock.fn(async () => { order.push("update"); return "origin/main"; })`;
- a `query` that pushes `"plan"` to `order` and records each call's options.

A ticket is linked with `lab.created(t, { baseBranch: "main", body: { issue: 81 } })`, where the repo's origin is `octo/demo`. New tests:
- `"a ticket from a blocked issue: the spec runs, approval is recorded, the plan waits for free"` (AC1):
  - After you approve, the spec state is `approved`, the "spec approved" milestone is there, the status is `blocked_by`, its column is not `Needs you`, no new query call is made, and the cost is unchanged.
  - `view(t).summary.phase === "Waiting for #67 to merge"` and `view(t).blockers.open[0].url === "https://github.com/octo/demo/issues/67"`.
  - Of the `issue edit` calls made after the approval: one adds `agent: waiting`, and none adds `agent: needs you`.
- `"each way into the wait"` (AC2), with four subtests:
  - auto-approve;
  - plan first (`specFirst: false`, no query call at all);
  - only a body phrase: `body: "Depends on #67"`, no link and no accepted row;
  - only an accepted `issue_links` row: no link and no phrase.
- `"waiting tickets hold no auto-start slot"` (AC2): `autoInFlight("blocked_by", statuses.blocked_by, false) === false`. In `readyLab({ maxParallel: 1 })` with a hand-made `blocked_by` auto ticket, a poll still starts a ready issue.
- `waitingText` with one, two and three labels. Then `"two blockers: the text follows what is still open; not planned unblocks"` (AC3): #67 closes as COMPLETED, the text is "Waiting for #68 to merge", then #68 closes as NOT_PLANNED and the plan is queued.
- `"a lab merge of the blocker's ticket starts the plan at once"` (AC4): ticket A is linked to #67, and the fake still says #67 is OPEN. `setStatus(A, "merged")` plus a flush queues B, with no `recheckBlocked` call.
- `"outside closes, removed links, new blockers and restarts are seen on the next look"` (AC5), with four subtests, each look made through `lab.feature("ship")!.poll()`:
  - #67 closed outside the lab: the next look starts the plan;
  - the link is removed: the next look starts the plan;
  - #70 is added and #67 closes: the ticket is still `blocked_by`, with open `[#70]`;
  - a new `makeLab` on the same store: the ticket is still `blocked_by`, and the first `poll()` releases it after #67 closes.
- `"unblocked: the branch is updated before the plan, in the spec's session, with your note"` (AC6):
  - `order` is `["update", "plan"]`, and the plan query's `options.resume` is the spec's session id;
  - its prompt contains the approval note;
  - the setup items include `#67 closed.`, `Brought the branch up to date with origin/main.` and `The plan starts.`, in that order.
- `"a branch that can't be updated stops the ticket; Resume updates, then plans"` (AC7):
  - `updateBranch` throws once: the status is `failed`, no plan query is made, and the error item contains the reason;
  - the messages route answers 202, `updateBranch` has been called twice, and the plan is queued.
- `"a Cancel during the branch update wins"` (R16): `updateBranch` waits on a promise. Cancel while it waits, then resolve it: the status stays `cancelled`, and no plan query is made.
- `"blockers that can't be read at the first check don't hold the ticket"` (AC8), with three subtests:
  - `fail.graphql`: the plan is queued, a setup item matches `/Couldn't read the blockers of octo\/demo#81: /`, and `view(t).blockerNote` has the same text;
  - `fail.errors` with `"Field 'blockedBy' doesn't exist"`: the same, with that message;
  - `body: "Depends on #67 and #68"`, with #67 OPEN and #68 in `failView`: the status is `blocked_by`, with open `[#67]` and `unreadable` `[#68]`, and a setup item names `#68`.
- `"a failed check while waiting keeps the wait"` (AC9), with two subtests:
  - `fail.graphql` during `poll()`: still `blocked_by`, and `blockers.error` contains the reason;
  - a body blocker #68 whose view fails while #67 has closed: still `blocked_by`, with open `[#68]` and `error` naming `#68`.
  - In both, after the failure is cleared and the blockers close, the next look queues the plan.
- `"no issue, no open blockers, only closed blockers: the plan starts at once"` (AC10), with three subtests:
  - the status timeline (status events) never has `blocked_by`;
  - there is no setup or error item matching `/Waiting for|Couldn't read|closed\.|Brought the branch/`;
  - `updateBranch.mock.callCount() === 0`;
  - the no-issue ticket makes zero `api graphql` calls.
- `"Cancel on a waiting ticket: a later check doesn't start it; Resume checks again"` (AC11):
  1. POST cancel: `cancelled`.
  2. #67 closes and `poll()`: still `cancelled`, and no plan query is made.
  3. #67 reopens and `/messages`: `blocked_by`.
  4. Cancel again, #67 closes, `/messages`: `updateBranch` runs, then the plan is queued.
- `"the picker lists only open blockers"` (AC12, route data with the named property):
  - `GET /api/issues` with backlog `#81` (a GitHub link to CLOSED #3, which listIssues drops; body "Depends on #4" with #4 not in the open list; an accepted `x/y#9` that `issue view` reports CLOSED);
  - and backlog `#82` (`blockedBy` link OPEN #81).
  - `#81.blockedBy` is `[]`, and `#82.blockedBy` is `["octo/demo#81"]`.

### 14. `test/features/checks/checks.test.ts`, next to the `mergeBaseInto` tests
- `"updateFromBase fetches the base from origin and merges it; a fetch failure or conflict throws"` (AC6, AC7, with real git):
  1. Make a bare origin and a clone (the repo) with a worktree on `agent/x`.
  2. Push a new commit to `main` from a second clone.
  3. `updateFromBase(repo, wt, "refs/remotes/origin/main")` returns `"origin/main"`, and `git merge-base --is-ancestor <newsha> HEAD` succeeds in the worktree.
  4. With origin's URL set to a missing path, it rejects.
  5. With a conflicting commit on `main`, it rejects with `/conflicted/`, and `git status` shows no merge in progress.

### 15. E2E: `test/e2e/lab.spec.ts`
- `"the issue picker shows what blocks an issue"` (AC12):
  - `page.route("**/api/issues?repo=*")` fulfils `{ github: "octo/demo", issues: [#5 with blockedBy [], #6 with blockedBy ["octo/demo#5"]] }`, as test 742 does. This keeps the test independent of the suggestions accepted elsewhere.
  - In the dialog, click "Start from an issue". The `#6` entry contains `blocked by #5`, with a link `#5` whose href is `https://github.com/octo/demo/issues/5`.
  - The `#5` entry has no `.blocked-by`.
  - Clicking the `#6 Docs: explain mul()` button shows `From #6`.
- `"a ticket from a blocked issue waits on the board and its Now screen; Cancel asks first"` (AC1, AC11):
  1. Create the ticket with `page.evaluate(() => import("/js/core/dom.js").then((m) => m.api("POST", "/api/tickets", { repo, title: "Explain div()", prompt: "Document div().", issue: "7" })))`, passing `dir` in.
  2. Approve its spec as test 149 does.
  3. The Working on it row shows the text `Waiting for #5 to merge`, with a link `#5`.
  4. Open the ticket: "Nothing for you", the heading "Waiting for", and a link `#5`.
  5. Cancel shows "Nothing is running"; confirm it, and the ticket is cancelled.
- `"blockers that can't be read: the plan starts and the Now screen says so"` (AC8): the same API create with `issue: "8"`, then approve the spec. The drawer shows `Couldn't read the blockers of octo/demo#8`, and the ticket goes on to its plan.

### 16. Docs
- `docs/guide/github-issues.md`: add a "Blocked issues" section covering:
  - the spec runs and the plan waits;
  - the lab checks again on each PR poll and on each lab merge;
  - closing a blocker as not planned unblocks;
  - when the blockers can't be read, the ticket doesn't wait;
  - Resume after a Cancel checks again.

## Verification
- `npx tsc && npm test` runs changes 13 and 14. `npm run e2e` (change 15) runs in CI.
- Which test proves each AC:
  - AC1: the "blocked issue … waits for free" unit test, and the e2e board/Now test.
  - AC2: "each way into the wait" and "no auto-start slot".
  - AC3: `waitingText` and "two blockers".
  - AC4: "a lab merge …".
  - AC5: "outside closes …".
  - AC6: "unblocked …" and `updateFromBase`.
  - AC7: "a branch that can't be updated …" and `updateFromBase`'s failure cases.
  - AC8: "blockers that can't be read at the first check …" and the e2e note test.
  - AC9: "a failed check while waiting …".
  - AC10: "no issue, no open blockers …".
  - AC11: "Cancel on a waiting ticket …", "a Cancel during the branch update wins", and the e2e Cancel step.
  - AC12: "the picker lists only open blockers" and the e2e picker test.
- The visual check shows the picker and the board.

## Risks and open questions
- Within the few milliseconds after an auto-approved spec run's `onSuccess` sets `blockers_checking` and before its slot closes, a Cancel only marks the slot and the check goes on. The user-approval path and the waiting state are not affected.
- `blockers_checking` shows briefly as "Running · Checking blockers" on an issue ticket that nothing blocks. It is never `blocked_by` and adds no history line, which is how AC10 is read.
- With `PR_POLL_MIN` set to 0, only lab merges and Resume trigger a check.
- In the picker and backlog, a blocker in another repo whose state can't be read is still shown.
- CI-only: the Linux and Windows test entries, audit, e2e, evals and dependabot.

## Decided without you
- New statuses `blockers_checking` (background, restarts as `blocked_by`) and `blocked_by` (resting, `activity: "waiting"`, flag `waiting`).
- Wait state is a hidden `wait` item per ticket. Nothing new goes in the database, and the audit trail doesn't render it.
- The branch update reuses `mergeBaseInto` through a new `updateFromBase` in `src/core/worktree.ts`. A null base branch uses `ticketBaseRef`'s default base. The fetch must succeed.
- The R14 note is a `setup` item plus a drawer-head note (`blockerNote`) that shows while the ticket is in its plan phase.
- `GET /api/issues` drops closed blockers on the server, for both the picker and the backlog.
- E2E data: the fake answers issue #7 as blocked by open #5, and every other issue as a repo without dependencies.
- A message sent to a stopped waiting ticket is recorded, but Resume only checks again. The plan prompt keeps your approval note.

### CI only

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox windows-install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch's lockfile from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs the Playwright Chromium download from the Playwright CDN and Linux sandbox packages
- `node ci/eval-reminder.ts` (evals.yml / evals; pull request): other, reads the pull request's event context, which only exists in GitHub Actions
- `dependabot auto-merge` (dependabot.yml; pull request): needs secrets, uses secrets.CI_PAT

## Visual check

UI files: `public/js/**`, `public/css/**`, `public/index.html`

### web
- Start: `npx tsx test/e2e/serve.ts`
- Ready: http://localhost:4173
- Size: 1280x800
- Schemes: light, dark
- Views:
  - Issue picker with blocked by: http://localhost:4173/ (steps: click New ticket → click Start from an issue → wait blocked by #5)
  - Board: http://localhost:4173/

## Task list

1. **Read blockers; open-only picker data; branch update helper**: Changes 1-4: issueBlockers, blockersOf, issueOf, mergedInLab, open-only filtering in GET /api/issues, autoInFlight's waiting flag, updateFromBase in core/worktree.ts. Tests: 'the picker lists only open blockers' and updateFromBase in checks.test.ts. (AC6, AC7, AC12) Check: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts test/features/checks/checks.test.ts`
2. **Gates waits before the plan**: Changes 5-7 and 12: wait.ts, the two statuses, planWhenFree from decide, check/run with the modes, waited-only branch update after artifacts idle, the cancel re-check, recheckBlocked, the merged hook, summary/fields (blockers, blockerNote), updateBranch in app.ts and TestLab. Tests for AC1, AC3, AC4, AC6, AC8, AC9, AC10 and the cancel-during-update test. (AC1, AC3, AC4, AC6, AC8, AC9, AC10) Check: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts`
3. **Plan-first, Resume, Cancel and the poll**: Changes 8 and 9: startFirst in startTicket, resumeWait in the messages route, on.cancelling for the wait, ship's poll wrapper. Tests for AC2 (four ways in, plus the slot), AC5, AC7 and AC11. (AC2, AC5, AC7, AC11) Check: `npx tsc && npm test`
4. **Page, e2e fakes, e2e tests, docs**: Change 10 (gates.js Now screens, hidden wait item, drawer-head note, CSS, board links, LAB_WORKING, picker blocked-by), change 11 (both serve.ts gh fakes), change 15 (three e2e tests), change 16 (docs). (AC1, AC8, AC11, AC12) Check: `npx tsc && npm test`

## Plan check: sent back to the planner (auto-approve)

Not as written. Most of the design fits the code, and every criterion is listed in a task with a check command. But the release step updates the branch even for tickets that never waited, a Cancel during the update still starts the plan, AC8's Now-screen note is never shown, and AC12's e2e test data doesn't have the property the criterion names.

- ✓ **AC1**: Changes 2, 5 and 9 (planWhenFree from decide, the blocked_by status with activity "waiting", summary/fields, LAB_WORKING, the board links, the Now screen). Proved by the unit test "a ticket from a blocked issue … waits for free" and the e2e board/Now test. One assertion in it can't pass as written (see problems).
- ✓ **AC2**: Auto path: documentReady awaits the check. Plan-first: startFirst in startTicket (the created hook writes ticket_issues before the enqueue, so issueOf works). Body phrase and accepted suggestion: blockersOf. Slot: autoInFlight checks info.waiting. Proved by "each way into the wait" (four subtests) and "waiting tickets hold no auto-start slot" with readyLab({maxParallel:1}).
- ✓ **AC3**: waitingText, plus step 6 re-saving the open list on each check; not planned counts because state is CLOSED. Proved by the "two blockers" test and the waitingText unit test.
- ✓ **AC4**: mergedInLab inside blockersOf, plus gates on.status on "merged". setStatus and closeResting both fire the status hook. Proved by "a lab merge of the blocker's ticket starts the plan at once", with GitHub still OPEN.
- ✓ **AC5**: Ship's poll wrapper calls recheckBlocked; each check re-reads the blockers; blocked_by has no afterRestart, so it survives a restart. Proved by the four subtests of "outside closes, removed links, new blockers and restarts".
- ✓ **AC6**: updateBranch runs before enqueue with the saved pending prompt, resume and byYou. Proved by the "unblocked …" test (order [update, enqueue], the session, the note, the history lines) and the real-git "mergeBaseInto merges what the base got since" test.
- ✓ **AC7**: Release step 7.2: on a throw, state stopped and status failed. resumeWait from the messages route (failed has followUp) checks again, then updates. Proved by "a branch that can't be updated stops the ticket; Resume updates, then plans".
- ✗ **AC8**: The history part is covered: an error item, tested for gh throwing, GraphQL errors and one unreadable blocker. The Now screen part is not. After a failed first check the ticket is released into the plan, and fields.blockers is null for any status other than blocked_by or blockers_checking. So the running or queued Now screen never shows "couldn't read the blockers of o/r#81", and no test checks the Now screen.
- ✓ **AC9**: Step 4 in "again" mode saves the error and stays blocked_by; the Now screen's p.check-failed reads blockers.error. Proved by "a failed check while waiting keeps the wait" (a graphql failure, then a success with #67 closed).
- ✓ **AC10**: planWhenFree returns false when there is no link, so no GitHub read is made; no open blockers means release. Proved by the "no issue, no open blockers, only closed blockers" test, which asserts updateBranch is never called. The plan's release step contradicts that assertion (see problems).
- ✓ **AC11**: on.cancelling saves the wait as stopped; blocked_by is resting, so the dialog says "Nothing is running"; recheckBlocked only looks at blocked_by tickets; resumeWait checks again. Proved by the unit test "Cancel on a waiting ticket …" and the e2e Cancel step. A cancel race remains (see problems).
- ✗ **AC12**: The e2e picker test uses #5 as "an issue whose only blocker is closed", but in the fake #5 has no blocker at all. No data has a closed blocker, so the closed-blocker filter is never exercised. Also, the earlier e2e test "suggested dependencies" accepts "#5 waits on #6" in the shared server. After it, GET /api/issues adds #6 to #5's blockedBy and #6 is open, so "the #5 entry has no blocked by" fails whenever the new test runs after it.

### Problems

- Change 5, run() release step 7.2 calls updateBranch with no `if waited` guard. Steps 7.1 and 7.5 have the guard. As written, every issue ticket without open blockers has its branch merged with the base at the first check. That contradicts R12 ("A ticket that never waited does not have its branch updated") and AC10, and the plan's own AC10 test would fail.
- Change 5, run(): the status is re-checked only after blockersOf, not after `await updateBranch(t)`. A Cancel during the fetch and merge (status blocked_by, which is resting, so closeResting sets cancelled and the wait to stopped) is overwritten: the state is saved as released and enqueue moves the ticket to queued, so the plan starts. The same happens on the auto-approve path. There the first check runs inside the spec run's slot, cancel() only marks the slot, and success is already set, so the runner never sets cancelled and the check goes on to enqueue. This breaks R16 ("A cancelled ticket is never started by a later check").
- Change 2 and change 5 step 7: in "again" mode, a blocker whose `gh issue view` fails goes to `unreadable`, and with nothing else open the ticket is released. A body-phrase or accepted-suggestion blocker hit by a gh failure during a wait therefore lets the plan start. R15 and the spec's decision say a failed check during a wait keeps the ticket waiting for the blockers it had. Only the first check may skip unreadable blockers.
- R14 and AC8 need the "couldn't read the blockers" note on the Now screen, not only in the history. Change 9 shows it only for blocked_by and blockers_checking, which a released ticket has already left. The partial case's "Couldn't read: …" line is not checked by any test either.
- Change 12 test data for AC12: no fake issue has a closed blocker, so "an issue whose only blocker is closed shows no blocked by" is not tested (CLAUDE.md test-data rule). The #5 assertion also depends on test order, because "suggested dependencies" (lab.spec.ts:695) accepts "#5 waits on #6" in the same server DB.
- Change 11, AC1 test: "no edit adds `agent: needs you`" can't hold for a spec-first ticket that isn't auto-approved. spec_review is in the Needs you column, so relabel adds `agent: needs you` before the approval. The assertion has to be limited to edits after the approval. Otherwise the builder ends up weakening it.
- Change 4/5 updateBranch merges in the worktree without `await core.feature("artifacts")?.idle(id)`. Artifacts commits the audit trail to the same branch asynchronously at each milestone, and its API note says anything else that writes in the worktree must wait (the base-move route does). For example, Resume right after the "cancelled" milestone can collide on the index lock and stop the ticket for no real reason.
- Change 4 adds a second `mergeBaseInto(worktree, branch, base)` in gates/wait.ts, though src/core/worktree.ts already exports `mergeBaseInto(repo, worktree, baseRef)`, used by app.ts for the checks. The same name with a different signature invites the wrong import. The existing helper plus `ticketBaseRef` already resolves a null base_branch to the repo's default base.
- Decided without you: "With no base branch recorded, it fails and the ticket stops." This settles behaviour: such a ticket can never get past the wait, because each Resume fails the same way. The lab already resolves a null base to the default branch (ticketBaseRef). R12 asks for the base branch as it is on GitHub now, not a permanent stop.
- Decided without you: "The picker filters closed same-repo blockers on the client, using the open-issue list it already has." Change 9 then always shows blockers from other repos, closed ones included. That contradicts R17 ("Closed blockers are not shown").
- Change 5 planWhenFree adds a `wait` item "Checking what blocks the issue…" to every issue-linked ticket. Release only updates its meta, so the history keeps that line even when nothing blocked the ticket. That works against AC10's "no waiting state and no note", and the AC10 test only checks the meta state.
- Change 10 adds the single-issue handler as if serve.ts had one gh fake. It has two (`gh` and `demoGh`), and both need it. Also, the fakes' `issue view` returns ISSUE or ISSUE_6 with no `state`, so every body or accepted blocker in e2e counts as open. After "suggested dependencies" accepts "#5 waits on #6", any later e2e ticket from #5 that reaches its plan would wait, which can break existing e2e tests.

## Earlier versions

### Version 1: changes requested, 2026-12-27 16:56:10 UTC

Feedback: A fresh reader checked the plan against the approved spec and found this:

Not as written. Most of the design fits the code, and every criterion is listed in a task with a check command. But the release step updates the branch even for tickets that never waited, a Cancel during the update still starts the plan, AC8's Now-screen note is never shown, and AC12's e2e test data doesn't have the property the criterion names.

- ✓ **AC1**: Changes 2, 5 and 9 (planWhenFree from decide, the blocked_by status with activity "waiting", summary/fields, LAB_WORKING, the board links, the Now screen). Proved by the unit test "a ticket from a blocked issue … waits for free" and the e2e board/Now test. One assertion in it can't pass as written (see problems).
- ✓ **AC2**: Auto path: documentReady awaits the check. Plan-first: startFirst in startTicket (the created hook writes ticket_issues before the enqueue, so issueOf works). Body phrase and accepted suggestion: blockersOf. Slot: autoInFlight checks info.waiting. Proved by "each way into the wait" (four subtests) and "waiting tickets hold no auto-start slot" with readyLab({maxParallel:1}).
- ✓ **AC3**: waitingText, plus step 6 re-saving the open list on each check; not planned counts because state is CLOSED. Proved by the "two blockers" test and the waitingText unit test.
- ✓ **AC4**: mergedInLab inside blockersOf, plus gates on.status on "merged". setStatus and closeResting both fire the status hook. Proved by "a lab merge of the blocker's ticket starts the plan at once", with GitHub still OPEN.
- ✓ **AC5**: Ship's poll wrapper calls recheckBlocked; each check re-reads the blockers; blocked_by has no afterRestart, so it survives a restart. Proved by the four subtests of "outside closes, removed links, new blockers and restarts".
- ✓ **AC6**: updateBranch runs before enqueue with the saved pending prompt, resume and byYou. Proved by the "unblocked …" test (order [update, enqueue], the session, the note, the history lines) and the real-git "mergeBaseInto merges what the base got since" test.
- ✓ **AC7**: Release step 7.2: on a throw, state stopped and status failed. resumeWait from the messages route (failed has followUp) checks again, then updates. Proved by "a branch that can't be updated stops the ticket; Resume updates, then plans".
- ✗ **AC8**: The history part is covered: an error item, tested for gh throwing, GraphQL errors and one unreadable blocker. The Now screen part is not. After a failed first check the ticket is released into the plan, and fields.blockers is null for any status other than blocked_by or blockers_checking. So the running or queued Now screen never shows "couldn't read the blockers of o/r#81", and no test checks the Now screen.
- ✓ **AC9**: Step 4 in "again" mode saves the error and stays blocked_by; the Now screen's p.check-failed reads blockers.error. Proved by "a failed check while waiting keeps the wait" (a graphql failure, then a success with #67 closed).
- ✓ **AC10**: planWhenFree returns false when there is no link, so no GitHub read is made; no open blockers means release. Proved by the "no issue, no open blockers, only closed blockers" test, which asserts updateBranch is never called. The plan's release step contradicts that assertion (see problems).
- ✓ **AC11**: on.cancelling saves the wait as stopped; blocked_by is resting, so the dialog says "Nothing is running"; recheckBlocked only looks at blocked_by tickets; resumeWait checks again. Proved by the unit test "Cancel on a waiting ticket …" and the e2e Cancel step. A cancel race remains (see problems).
- ✗ **AC12**: The e2e picker test uses #5 as "an issue whose only blocker is closed", but in the fake #5 has no blocker at all. No data has a closed blocker, so the closed-blocker filter is never exercised. Also, the earlier e2e test "suggested dependencies" accepts "#5 waits on #6" in the shared server. After it, GET /api/issues adds #6 to #5's blockedBy and #6 is open, so "the #5 entry has no blocked by" fails whenever the new test runs after it.

### Problems

- Change 5, run() release step 7.2 calls updateBranch with no `if waited` guard. Steps 7.1 and 7.5 have the guard. As written, every issue ticket without open blockers has its branch merged with the base at the first check. That contradicts R12 ("A ticket that never waited does not have its branch updated") and AC10, and the plan's own AC10 test would fail.
- Change 5, run(): the status is re-checked only after blockersOf, not after `await updateBranch(t)`. A Cancel during the fetch and merge (status blocked_by, which is resting, so closeResting sets cancelled and the wait to stopped) is overwritten: the state is saved as released and enqueue moves the ticket to queued, so the plan starts. The same happens on the auto-approve path. There the first check runs inside the spec run's slot, cancel() only marks the slot, and success is already set, so the runner never sets cancelled and the check goes on to enqueue. This breaks R16 ("A cancelled ticket is never started by a later check").
- Change 2 and change 5 step 7: in "again" mode, a blocker whose `gh issue view` fails goes to `unreadable`, and with nothing else open the ticket is released. A body-phrase or accepted-suggestion blocker hit by a gh failure during a wait therefore lets the plan start. R15 and the spec's decision say a failed check during a wait keeps the ticket waiting for the blockers it had. Only the first check may skip unreadable blockers.
- R14 and AC8 need the "couldn't read the blockers" note on the Now screen, not only in the history. Change 9 shows it only for blocked_by and blockers_checking, which a released ticket has already left. The partial case's "Couldn't read: …" line is not checked by any test either.
- Change 12 test data for AC12: no fake issue has a closed blocker, so "an issue whose only blocker is closed shows no blocked by" is not tested (CLAUDE.md test-data rule). The #5 assertion also depends on test order, because "suggested dependencies" (lab.spec.ts:695) accepts "#5 waits on #6" in the same server DB.
- Change 11, AC1 test: "no edit adds `agent: needs you`" can't hold for a spec-first ticket that isn't auto-approved. spec_review is in the Needs you column, so relabel adds `agent: needs you` before the approval. The assertion has to be limited to edits after the approval. Otherwise the builder ends up weakening it.
- Change 4/5 updateBranch merges in the worktree without `await core.feature("artifacts")?.idle(id)`. Artifacts commits the audit trail to the same branch asynchronously at each milestone, and its API note says anything else that writes in the worktree must wait (the base-move route does). For example, Resume right after the "cancelled" milestone can collide on the index lock and stop the ticket for no real reason.
- Change 4 adds a second `mergeBaseInto(worktree, branch, base)` in gates/wait.ts, though src/core/worktree.ts already exports `mergeBaseInto(repo, worktree, baseRef)`, used by app.ts for the checks. The same name with a different signature invites the wrong import. The existing helper plus `ticketBaseRef` already resolves a null base_branch to the repo's default base.
- Decided without you: "With no base branch recorded, it fails and the ticket stops." This settles behaviour: such a ticket can never get past the wait, because each Resume fails the same way. The lab already resolves a null base to the default branch (ticketBaseRef). R12 asks for the base branch as it is on GitHub now, not a permanent stop.
- Decided without you: "The picker filters closed same-repo blockers on the client, using the open-issue list it already has." Change 9 then always shows blockers from other repos, closed ones included. That contradicts R17 ("Closed blockers are not shown").
- Change 5 planWhenFree adds a `wait` item "Checking what blocks the issue…" to every issue-linked ticket. Release only updates its meta, so the history keeps that line even when nothing blocked the ticket. That works against AC10's "no waiting state and no note", and the AC10 test only checks the meta state.
- Change 10 adds the single-issue handler as if serve.ts had one gh fake. It has two (`gh` and `demoGh`), and both need it. Also, the fakes' `issue view` returns ISSUE or ISSUE_6 with no `state`, so every body or accepted blocker in e2e counts as open. After "suggested dependencies" accepts "#5 waits on #6", any later e2e ticket from #5 that reaches its plan would wait, which can break existing e2e tests.

<details><summary>Plan text</summary>

## Goal
A ticket made from a GitHub issue runs its spec at once. Its plan (and so the build) waits until every issue that blocks it is closed or merged in the lab. The ticket shows the wait in the inbox and on its Now screen, and checks again when a lab PR merges and on every PR poll look. When it is unblocked, it merges the base into its branch and then starts the plan. The issue picker shows "blocked by #n".

## Changes

### 1. `src/features/issues/github.ts`
- Add `ISSUE_BLOCKERS_QUERY`: `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { body blockedBy(first: 50) { nodes { number title url state repository { nameWithOwner } } } } } }`.
- Add `export async function issueBlockers(gh, repo, number, cwd): Promise<{ body: string; linked: { key: string; title: string; url: string; open: boolean }[] }>`. It calls `gh(["api","graphql","-f",`query=${ISSUE_BLOCKERS_QUERY}`,"-f",`owner=…`,"-f",`name=…`,"-F",`number=${number}`], cwd)`.
  - If `raw.errors?.length`, throw `new Error(raw.errors[0].message)`. This is how a repo without issue dependencies fails.
  - If `data.repository.issue` is null, throw `new Error("issue not found")`.
  - Each `key` is `nameWithOwner#number`. `open` is `state === "OPEN"`.

### 2. `src/features/issues/index.ts`
- Export the types `BlockerRef = { key: string; label: string; url: string; title: string }` and `Blockers = { open: BlockerRef[]; unreadable: { label: string; why: string }[]; error: string }`.
  - `label` is `#67` for the ticket issue's own repo, and `owner/name#67` for any other repo.
- Add `mergedInLab(key)`: true when a `ticket_issues` row with `lower(repo)` and `number` matching the key belongs to a ticket whose status is `merged`.
- Add `async function blockersOf(t: Ticket): Promise<Blockers | null>`:
  1. If `linkOf(t.id)` is missing, return `null`.
  2. Call `issueBlockers(gh, l.repo, l.number, t.repo)`. If it throws, return `{ open: [], unreadable: [], error: errText(e) }`.
  3. `seen` starts with the issue's own key, lowercased.
  4. For the GitHub links: skip any key already seen. Push a link to `open` when it is open and not `mergedInLab`.
  5. Then take the other sources, in this order: `bodyBlockers(l.repo, body)`, then `accepted()` rows whose `issue_key` is the issue's key. Lowercase and dedupe them against `seen`. For each one, call `gh(["issue","view",n,"-R",repo,"--json","state,title,url"], t.repo)`. Push it to `open` when `state !== "CLOSED"` and it is not `mergedInLab`. A throw goes to `unreadable` with its `errText`.
  6. Return `{ open, unreadable, error: "" }`.
- Add `blockersOf` and `issueOf: (ticketId) => linkOf(ticketId)` to `api` and to `IssuesApi`.
- In the `GET /api/issues` route, nothing changes. The picker filters closed blockers itself (change 9).
- `labelFor` needs no change: the `activity: "waiting"` flag on the new status already gives the label `agent: waiting`.

### 3. `src/features/issues/auto.ts`
- In `autoInFlight`, add `if (info?.waiting) return false;` after the `prOpened` check.

### 4. `src/features/gates/wait.ts` (new)
- Add `export function waitingText(labels: string[]): string`:
  - one label: `Waiting for #67 to merge`;
  - two: `Waiting for #67 and #68 to merge`;
  - more: `Waiting for #67, #68 and #69 to merge`.
- Add `export async function mergeBaseInto(worktree: string, branch: string, base: string): Promise<void>`:
  - It gets `git = await labGitAsync(worktree)`, then runs `git("fetch","origin",base)` and `git("merge","--no-edit","-m",`Merge origin/${base} into ${branch}`,`origin/${base}`)`.
  - If the merge throws, it tries `git("merge","--abort")` and ignores that result, then rethrows the merge error.
- Add `export type WaitMeta = { state: "checking" | "waiting" | "stopped" | "released"; pending: { prompt: string; resume: boolean; byYou: boolean }; open: BlockerRef[]; unreadable: { label: string; why: string }[]; error: string; waited: boolean; at: number }`.

### 5. `src/features/gates/index.ts`
- Add `GateSettings.updateBranch?: (t: Ticket) => Promise<string>`. It merges the base into the branch and returns the base's name.
  - The default reads `SELECT base_branch FROM tickets WHERE id = ?`.
  - If that is null, it throws `new Error("the ticket has no base branch recorded")`.
  - Otherwise it calls `mergeBaseInto(t.worktree, t.branch, base)` and returns `base`.
- Add two statuses:
  - `blockers_checking: status("Running", "Checking blockers", "active", { cancellable: true, background: true, step: "plan", afterRestart: "blocked_by" })`
  - `blocked_by: status("Running", "Waiting for blockers", "neutral", { cancellable: true, resting: true, step: "plan", activity: "waiting", waiting: true })`
  - Neither has `followUp`, so a message gets 409 while the ticket waits.
- Wait state lives in one item per wait, `kind: "wait"`, updated in place with `addItem(id, {...item, meta}, item.id)`:
  - `text` is the line the history shows;
  - `meta` is a `WaitMeta`;
  - `waitItem(id)` is the newest `wait` item.
- Add `function planWhenFree(ticketId, prompt, resume, byYou): boolean`:
  - If `core.feature("issues")?.issueOf(ticketId)` is undefined, return false. The caller then enqueues as it does today.
  - Otherwise:
    1. add a wait item `{ text: "Checking what blocks the issue…", meta: { state: "checking", pending: { prompt, resume, byYou }, open: [], unreadable: [], error: "", waited: false, at: Date.now() } }`;
    2. `setStatus(ticketId, "blockers_checking")`;
    3. call `check(ticketId, "first")` (single-flight);
    4. return true.
- In `decide`, spec branch: compute `const prompt = planFromSpecPrompt(feedback, core.planOutputs(), !t!.plannerAsks)`, then `if (!planWhenFree(ticketId, prompt, true, !by)) enqueue(ticketId, prompt, { resume: true, byYou: !by })`.
  - Everything before it stays: doc state approved, phase plan, note, milestone.
- `documentReady("spec")` becomes async (`return async (run, msg) => …`). After the auto `decide(...)`, it runs `await inflight.get(ticketId)`. The `plan` branch is unchanged.
- Add `const inflight = new Map<string, Promise<void>>()`.
  - `check(id, mode)` returns `inflight.get(id)` when one is in flight.
  - Otherwise it stores `run(id, mode).finally(() => inflight.delete(id))`.
  - This is a single in-flight promise per ticket (the CLAUDE.md concurrency rule).
- Add `async function run(id, mode: "first" | "again" | "resume")`:
  1. Read the wait item `w`. If there is none, or its state is `released`, return.
  2. Get `const r = await issues.blockersOf(t)`, wrapped so a throw becomes `{ open: [], unreadable: [], error }`.
  3. Read the ticket again. Expected status: `blockers_checking` for `first`, `blocked_by` for `again` and `resume`. If it is anything else (cancelled meanwhile), return without changes.
  4. If `r.error`:
     - in `first` mode, add an item `{ kind: "error", text: `Couldn't read the blockers of ${repo}#${n}: ${r.error}. The plan starts without waiting.` }`, then go to release with no update;
     - otherwise save `{ ...w.meta, error: r.error, at }` and return. The ticket stays `blocked_by`.
  5. In `first` mode with `r.unreadable.length`, add an error item: `Couldn't read ${labels joined ", "} (${why}): the ticket doesn't wait for ${it|them}.`
  6. If `r.open.length`, save `{ state: "waiting", open, unreadable, error: "", waited: true, at }` with text `waitingText(labels)`. If the status isn't already `blocked_by`, `setStatus(id, "blocked_by")`. Return.
  7. Release:
     1. If `w.meta.waited`, add a `setup` item: `${labels of w.meta.open joined} closed.` (or `No issue blocks it any more.` when that list is empty).
     2. Try `const base = await updateBranch(t)`. On a throw, save the state as `stopped`, add an error item `Could not bring the branch up to date with origin/<base or its base branch>: <why>. Resume tries again, then starts the plan.`, `setStatus(id, "failed")` and return.
     3. On success, add a setup item: `Brought the branch up to date with origin/${base}.`
     4. Save the state as `released`.
     5. If it waited, add a setup item: `The plan starts.`
     6. `enqueue(id, pending.prompt, { resume: pending.resume, byYou: pending.byYou })`.
- Add `async function recheckBlocked(): Promise<void>`: for each ticket in `store.listTickets()` with status `blocked_by`, in order, `await check(t.id, "again")`.
- Add `function resumeWait(ticketId): boolean`:
  - If the ticket's status is `cancelled` or `failed` and its newest wait item is in state `stopped`, set the state back to `waiting`, `setStatus(ticketId, "blocked_by")`, `void check(ticketId, "resume")`, and return true.
  - Otherwise return false.
- In `on.cancelling`, add: `if (s === "blocked_by" || s === "blockers_checking")`, save the wait item's state as `stopped`. A later check then finds a status other than the expected one and does nothing. Resume goes through `resumeWait`.
- Add `on.status: (t, s) => { if (s === "merged") void recheckBlocked().catch(e => console.error(`Blockers: ${e.message}`)); }`. Ship sets `merged` through `setStatus` and `closeResting`.
- `summary`: for `blocked_by`, return `{ phase: waitingText(labels) }`. For `blockers_checking`, return `{ phase: "Checking what blocks it" }`.
- `fields`: add `blockers`. It is `{ open, unreadable, error, at }` from the newest wait item when the status is `blocked_by` or `blockers_checking`, and `null` otherwise.
- `api` (and `GatesApi`): add `planWhenFree`, `recheckBlocked` and `resumeWait`.

### 6. `src/features/tickets/index.ts`
- In `startTicket`, at both `lab.enqueue(id, first.prompt)` calls (lines 90 and 98), use `startFirst()`, which is `() => { if (!(first.phase === "plan" && lab.feature("gates")?.planWhenFree(id, first.prompt, false, false))) lab.enqueue(id, first.prompt); }`. This covers a plan-first ticket at creation.
- In `POST /api/tickets/:id/messages`, after `addItem(user)`, add: `if (lab.feature("gates")?.resumeWait(ticket.id)) return reply(202, { ok: true });`. This runs before `enqueue`.

### 7. `src/features/ship/index.ts`
- Add `const poll = async () => { try { return await shipper.poll(); } finally { await core.feature("gates")?.recheckBlocked().catch((e) => console.error(`Blockers: ${e.message}`)); } }`.
- Use it in `start()`'s loop and as `api.poll`.

### 8. `src/app.ts`, `test/lab.ts`
- `app.ts` needs no change: the default `updateBranch` is used.
- `test/lab.ts`: add `TestLab.updateBranch?` and pass it as `gates({ start: t.start, updateBranch: t.updateBranch })`.

### 9. Page
- `public/js/features/gates.js`:
  - `registerNow("blocked_by", …)` returns `turn: "lab"`, `say` from `t.summary.phase` with its first letter lowercased, and `next: "the plan starts when they close"`.
  - Its body:
    - a `section.waiting-for` with `h3` "Waiting for" and `p.muted` "The plan starts when these close. The lab checks again on each PR poll and when a PR merges in the lab.";
    - one `div.blocker` per `t.blockers.open`, holding an `a` (href url, target _blank, rel noopener noreferrer) with text `${label}`, followed by ` ${title}`;
    - when `t.blockers.error` is set, a `p.check-failed`: `The last check failed: ${error}. The next look tries again.`;
    - when `unreadable` is not empty, a `p.muted`: `Couldn't read: …`;
    - `p.spec-approved`: "Spec approved: your approval is recorded.";
    - `costLine(t)`.
  - `registerNow("blockers_checking")` returns `turn: "lab"` and say "checking what blocks it".
  - `registerItem("wait", …)` renders the item's text with `md()`.
  - The Now screen reads `wait` items.
- `public/css/features/gates.css`: style `.waiting-for` and `.blocker` as blocks (border, padding, gap), and give `.check-failed` the danger colour.
- `public/js/core/board.js`, `workingRow`: when `t.blockers?.open?.length`, the phase part is built as nodes: `"Waiting for "`, the links (`a` with `onclick: e => e.stopPropagation()`) joined with `", "` and a final `" and "`, then `" to merge"`.
- `public/js/shared/runs.js`: add `"blocked_by"` and `"blockers_checking"` to `LAB_WORKING`.
- `public/js/features/issues.js`, picker list: each entry becomes `el("div", { className: "issue-option" }, button, …blockedSpan)`.
  - The button text is unchanged.
  - `blockedSpan` is shown when `shown.length`. `shown` keeps the `i.blockedBy` keys whose repo is not the dialog's GitHub repo, and the same-repo keys whose number is in `issues`.
  - The span is `span.blocked-by` with the text "blocked by ", then links `#n` (or `o/r#n`) to `https://github.com/<repo>/issues/<n>`, separated by ", ".
  - The click handler already uses `closest("button")`, so the links don't pick the issue.
  - Add CSS for `.issue-option` and `.blocked-by` in `public/css/features/issues.css`.

### 10. E2E fake, `test/e2e/serve.ts`
- `isBacklogQuery` also requires `!args.some((a) => a.includes("issue(number"))`.
- Add a handler for the single-issue query. It answers `{ data: { repository: { issue: { body: "", blockedBy: { nodes: n === 6 ? [{ number: 5, title: "Fix: add() subtracts", url: "https://github.com/octo/demo/issues/5", state: "OPEN", repository: { nameWithOwner: "octo/demo" } }] : [] } } } } }`, with `n` read from the `number=` arg.

### 11. Tests: `test/features/issues/issues.test.ts`
Add a `waitLab()` helper next to `readyLab`. It reuses `makeLab`, `createTicket` and `specResult`, and has:
- a fake `gh` that answers the single-issue query from `blockers: Record<number, {number, state}[]>` and `bodies`, can be set to fail (`fail.graphql`, `fail.view` per key), and answers `issue view … state,title,url` from `states`;
- `updateBranch: mock.fn(async () => "main")`, recording the order of calls against `enqueue` through a shared `order: string[]`.

Its query yields `specResult(SPEC)`. A ticket is linked by `lab.created(t, { baseBranch: "main", body: { issue: 81 } })` on a repo whose origin is `octo/demo`.

New tests:
- `"a ticket from a blocked issue: the spec runs, approval is recorded, the plan waits for free"` (AC1): after you approve, the spec state is `approved`, the milestone is there, the status is `blocked_by`, no new query call is made, and the cost is unchanged.
  - `view(t).summary.phase === "Waiting for #67 to merge"` and `blockers.open[0].url === "https://github.com/octo/demo/issues/67"`.
  - The issue edit adds `agent: waiting`, and no edit adds `agent: needs you`.
  - The status column is not `Needs you`.
- `"each way into the wait: auto-approve, plan first, a body phrase, an accepted suggestion"` (AC2): four subtests.
  - The body-phrase case has no GitHub link: `body: "Depends on #67"`.
  - The accepted-suggestion case inserts an `issue_links` row with state accepted and has no link and no phrase.
  - Plan first: `startTicket` with `specFirst: false` makes no query call.
- `"waiting tickets hold no auto-start slot"` (AC2): `autoInFlight("blocked_by", statuses.blocked_by, false) === false`. A `readyLab({ maxParallel: 1 })` with one `blocked_by` auto ticket still starts a ready issue.
- `"two blockers: the text follows what is still open; not planned unblocks"` (AC3). Also unit-test `waitingText` with one, two and three labels.
- `"a lab merge of the blocker's ticket starts the plan at once"` (AC4): ticket A is linked to #67, and GitHub still says #67 is OPEN. Run `setStatus(A, "merged")` and flush. B is queued without any `recheckBlocked` call.
- `"outside closes, removed links, new blockers and restarts are seen on the next look"` (AC5):
  - Close #67 in `states`/`blockers`, call `lab.feature("ship")?.poll()` (with `shipping` in `more`) or `gates.recheckBlocked()`, and check the plan started.
  - Remove the link, then the next look starts the plan.
  - Add #70 while #67 closes: the ticket is still `blocked_by` with open `[#70]`.
  - Restart: a new `makeLab` on the same store keeps `blocked_by`, and its first `recheckBlocked` checks it.
- `"unblocked: the branch is updated before the plan, in the spec's session, with your note"` (AC6):
  - `order` is `["update", "enqueue"]`.
  - The plan query's `options.resume` is the spec's session.
  - The prompt contains the approval note.
  - The history has `#67 closed.`, `Brought the branch up to date with origin/main.` and `The plan starts.`
- `"mergeBaseInto merges what the base got since"` (AC6, real git):
  1. Make a bare repo with a clone `wt`.
  2. Commit on `main`, then branch `agent/x`.
  3. Push a new commit to `main` from a second clone.
  4. Call `mergeBaseInto(wt, "agent/x", "main")`.
  5. Assert `git merge-base --is-ancestor <newsha> HEAD` succeeds.
- `"a branch that can't be updated stops the ticket; Resume updates, then plans"` (AC7): `updateBranch` throws once.
  - The status is `failed`, no plan query is made, and the error text names the reason.
  - POST `/messages` (the route) returns 202, then `updateBranch` is called twice and the plan is queued.
- `"blockers that can't be read don't hold the ticket"` (AC8): three cases.
  - gh throws: the plan is queued and the error item matches `/Couldn't read the blockers of octo\/demo#81: /`.
  - GraphQL `errors: [{ message: "Field 'blockedBy' doesn't exist" }]` gives the same, with that message.
  - One body blocker's view throws while another is OPEN: the status is `blocked_by`, with open `[#67]` and an error item naming `#68`.
- `"a failed check while waiting keeps the wait"` (AC9): `fail.graphql` during `recheckBlocked`.
  - The status stays `blocked_by` and `blockers.error` matches the reason.
  - Then the failure is cleared, #67 is closed, and the next look queues the plan.
- `"no issue, no open blockers, only closed blockers: the plan starts at once"` (AC10):
  - The status never becomes `blocked_by` (watch the `status` events).
  - There is no `wait` item with state `waiting`, and no error item.
  - `updateBranch` is never called.
  - The no-issue ticket makes zero single-issue query calls.
- `"Cancel on a waiting ticket: a later check doesn't start it; Resume checks again"` (AC11):
  1. POST cancel: the status is `cancelled`.
  2. Close #67 and run `recheckBlocked`: still `cancelled` and nothing is queued.
  3. Reopen #67 and POST `/messages`: `blocked_by`.
  4. Close #67 and POST `/messages` after another cancel: `updateBranch` runs, then the plan is queued.

### 12. E2E: `test/e2e/lab.spec.ts`
- `"the issue picker shows what blocks an issue"` (AC12): open the dialog and click "Start from an issue".
  - The entry for `#6 …` has the text `blocked by #5` and a link `#5` with href `https://github.com/octo/demo/issues/5`.
  - The `#5` entry has no `blocked by`.
  - Clicking `#6`'s button fills the dialog (`From #6`).
- `"a ticket from a blocked issue waits on the board and its Now screen"` (AC1, AC11):
  1. Start from #6 with spec first and approve the spec, as test 149 does.
  2. The Working row shows the link `#5` in "Waiting for #5 to merge".
  3. The drawer's Now screen has the heading "Waiting for" with the link `#5` and "Nothing for you".
  4. Cancel asks first ("Nothing is running").
- `openDialog` and the spec-approval steps come from the existing tests.

### 13. Docs
- In `docs/guide/github-issues.md`, add a "Blocked issues" paragraph: the spec runs and the plan waits; checks happen on each PR poll and lab merge; closing as not planned unblocks; if gh fails, the ticket doesn't wait.

## Verification
- `npx tsc && npm test` runs everything in change 11. `npm run e2e` runs change 12 in CI only.
- Which test proves each AC:
  - AC1: the "blocked issue … waits for free" unit test, and the board/Now e2e test.
  - AC2: "each way into the wait" and "waiting tickets hold no auto-start slot".
  - AC3: "two blockers".
  - AC4: "a lab merge …".
  - AC5: "outside closes …".
  - AC6: "unblocked …" and "mergeBaseInto …".
  - AC7: "a branch that can't be updated …".
  - AC8: "blockers that can't be read …".
  - AC9: "a failed check while waiting …".
  - AC10: "no issue, no open blockers …".
  - AC11: "Cancel on a waiting ticket …" and the e2e Cancel step.
  - AC12: the e2e picker test.
- The visual check shows the board row and the Now screen while waiting, and the picker.

## Risks and open questions
- `blockers_checking` adds a short "Running · Checking blockers" status to an issue-linked ticket even when nothing blocks it. AC10 is read as "never `blocked_by`, no wait text, no note".
- When `PR_POLL_MIN` is 0 (PR polling off), only lab merges and Resume trigger a check.
- A message typed while a ticket is cancelled or failed during a wait is recorded, but it doesn't change the plan prompt: Resume only rechecks.
- The e2e test and the picker depend on the GraphQL `blockedBy` field. A GitHub repo without the feature takes the error path, as the spec requires.
- CI-only: the Linux and Windows test matrix entries, audit, e2e (Playwright browser download), evals and dependabot.

## Decided without you
- New statuses `blockers_checking` (Running, active, survives a restart as `blocked_by`) and `blocked_by` (Running, neutral, resting, `activity: "waiting"`, `waiting: true` flag).
- The wait state is one `wait` item per ticket, updated in place. Nothing new goes in the database.
- One single-issue GraphQL call reads GitHub links. Body and accepted blockers are read with `gh issue view`.
- "Merged in the lab" means any `ticket_issues` row for that issue whose ticket has status `merged`.
- Ship's poll wrapper calls `gates.recheckBlocked()` after each look. Gates' `status` hook on `merged` calls it at once.
- Resume goes through a `gates.resumeWait` call from the tickets messages route, not a new route.
- The branch update merges `origin/<base_branch>`. With no base branch recorded, it fails and the ticket stops.
- The picker filters closed same-repo blockers on the client, using the open-issue list it already has.
- `updateBranch` is injectable through `GateSettings` and `TestLab`, for the tests.

### CI only

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap sandbox; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox windows-install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch lockfile from github.com and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs the Playwright Chromium download (playwright CDN) and Linux sandbox packages
- `node ci/eval-reminder.ts` (evals.yml / evals; pull request): other, reads the pull request's event context, which only exists in GitHub Actions
- `dependabot auto-merge` (dependabot.yml; pull request): needs secrets, uses secrets.CI_PAT

## Visual check

UI files: `public/js/**`, `public/css/**`, `public/index.html`

### web
- Start: `npx tsx test/e2e/serve.ts`
- Ready: http://localhost:4173
- Size: 1280x800
- Schemes: light, dark
- Views:
  - Issue picker with blocked by: http://localhost:4173/ (steps: click New ticket → click Start from an issue → wait blocked by #5)
  - Board: http://localhost:4173/

</details>

