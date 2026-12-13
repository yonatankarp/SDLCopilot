# Plan: UI: a "Now" screen per ticket state; the log moves to History

| | |
|---|---|
| Ticket | `t-mxlhdmib-c7a7` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Rebuild the ticket drawer around three tabs. **Now** is a screen for the ticket's current status, provided by the feature that owns that status. **History** is the conversation without tool calls. **Debug** is today's Debug tab. The server gains three things: it keeps the last CI result it read, it can hold or release the merge (draft or ready), and it can re-run failed checks without an agent run.

## Changes

### Server

1. **`src/features/ship/watch.ts`**
   - Export the existing `done` and `ok` check helpers.
   - Add `ciRows(rollup: Check[]): { name: string; state: "pending" | "passed" | "failed" | "skipped" }[]`.
     - `name` is `c.name ?? c.context ?? "check"`.
     - The state is `pending` when the check is not done, `passed` when its conclusion or state is SUCCESS, `skipped` when it is SKIPPED or NEUTRAL, and `failed` otherwise.

2. **`src/features/ship/ship.ts`**
   - Add the pure function `fileStats(diff: string): { file: string; added: number; removed: number }[]`.
     - A new file starts at each `diff --git a/X b/Y` line; the name is Y.
     - Count lines that start with `+` but not `+++`, and lines that start with `-` but not `---`.
   - Add `saveCi(id, rollup, draft)`. It upserts into `ship_ci`: `checks` is `JSON.stringify(ciRows(rollup))`, `read_at` is `Date.now()`, and `draft` is the PR's draft flag.
   - Add `ciOf(id): { checks; readAt; draft } | null`, which reads that row back.
   - In `watch()`, call `saveCi(t.id, view.statusCheckRollup, view.isDraft)` straight after `JSON.parse(... PR_FIELDS)`, before any early return.
   - Add `hold(id, on: boolean)` to the shipper:
     - If the ticket has no `prUrl`, or its status is not `pr_open` or `pr_needs_you`, throw `HttpError(409, "No open pull request")`.
     - Run `gh pr view <url> --json state`. If the state is not OPEN, throw `HttpError(409, "The pull request is already merged")` or `HttpError(409, "The pull request is already closed")`.
     - Run `gh pr ready <url> --undo` to hold, or `gh pr ready <url>` to release.
     - If gh fails, throw `HttpError(502, message(e))`, and leave the row unchanged.
     - On success, update `ship_ci.draft` (insert the row with `checks "[]"`, `read_at 0` when it is missing; `ciOf` treats `read_at 0` as not read).
   - The existing `if (view.isDraft ...) return` line already stops the merge. Don't change it.

3. **`src/features/ship/index.ts`**
   - Add `migrations: ["CREATE TABLE ship_ci (ticket_id TEXT PRIMARY KEY, checks TEXT NOT NULL, read_at INTEGER NOT NULL, draft INTEGER NOT NULL DEFAULT 0);"]`.
   - `detail(t)` returns:
     - `github`
     - `ci`: the result of `ciOf`
     - `held`: `!!ci?.draft`
     - `decided`: `decisions(core.store.listItems(t.id))`
     - `changes`: `fileStats(diff(t))` when `fs.existsSync(t.worktree)`, otherwise `null`
     - `changesError`: `"The worktree is removed"` when the worktree is gone, otherwise `null`
     - Wrap the diff in try/catch. On error, `changes` is `null` and `changesError` is the error message.
   - Add the routes `POST /api/tickets/:id/hold` and `POST /api/tickets/:id/release`. They call `shipper.hold(id, true | false)` and return `core.view(ticket)`.

4. **`src/features/checks/index.ts`**
   - Add the route `POST /api/tickets/:id/checks/retry`.
     - If the ticket's status is not `checks_failed`, return `HttpError(409, "Only failed checks can be retried")`.
     - Create `const ac = new AbortController()` and store it in a `retries: Map<string, AbortController>`.
     - Build `ctx = { ticket, job: { ticketId: id, prompt: "", counters: { fixRound: maxFixRounds } }, signal: ac.signal }`.
     - Call `void verify({ ...ctx, next: () => core.continueAfter("checks", ctx) })`.
       - With `fixRound` at `maxFixRounds`, a failure goes straight back to `checks_failed` and no agent fix run starts.
       - `verify` sets the status to `checking` itself.
     - On rejection, `addItem` an error item and set the status to `checks_failed`.
     - In `finally`, delete the entry from `retries`.
     - Return `core.view(ticket)`.
   - Add `on.cancelling: (id) => retries.get(id)?.abort()`.
   - Fill in any other required `StepContext` fields from `feature.ts`.

### Client: core

5. **`public/index.html`**
   - Replace the drawer head with these lines, in order:
     - `#d-turn`: the whose-turn line
     - `#d-title`
     - `#d-sub`: the muted line
     - `#d-menu`: `<details class="menu"><summary aria-label="More actions">⋯</summary>`, containing `#d-cancel` "Cancel run"
     - `#d-close`
   - Remove `#d-actions`.
   - Tabs, in order:
     - `tab-now` "Now", controlling `#now`
     - `tab-history` "History", controlling `#history` (renamed from `#chat`; `#items` stays inside it)
     - Debug, which is still added by `registerTab`
   - `#now` contains `#now-body` and `#now-bar`. `#now-bar` is a sticky footer.
   - `#followup` stays a single form. `drawer.js` moves it into the open panel.

6. **`public/js/core/dom.js`**
   - Move `secs` from `debug.js` here as `duration(ms)`, and use it in both places.

7. **`public/js/core/drawer.js`**
   - **Registry:** add `export const registerNow = (statuses, render)`.
     - `statuses` is a string or an array of strings.
     - `render(t)` returns `{ turn: "you" | "lab", say, next, body: Node[], bar?: Node }`.
     - The entries are kept in `nows: Map<status, render>`.
   - **`renderNow()`:**
     - Look up the render for `t.status`, or fall back to `genericNow`.
     - `genericNow` returns `turn` from `status(t).column === "Needs you"` and `say: status(t).label`, with an empty body.
     - Render `#d-turn` as `el("strong", { className: "turn you|lab" }, "Your turn: " | "Nothing for you: ", say)`.
     - Render `#d-sub` as the repo, then `heads.flatMap(h => h(t))` (the issue and PR links), then `next`.
     - Put the body into `#now-body`, and the bar into `#now-bar` (hide `#now-bar` when there is no bar).
   - **Header:**
     - `renderHead()` no longer shows the branch, the model tier, the placeholder logic or the disabled composer.
     - `#d-menu.hidden = !status(t).cancellable`.
   - **Reply box:**
     - `placeReply()` hides `#followup` unless `status(t).followUp`.
     - When it is visible, it is appended to the open panel: on Now after `#now-body`, on History after `#items`.
   - **`focusReply()`:** exported. It shows Now, then focuses `#followup` `prompt`.
   - **Tabs:**
     - `tabs` holds `now` (`renderNow`) and `history` (`renderConversation`), then the tabs that features register. `let tab = "now"`.
     - `select()` sets `tab = "now"` and calls `show("now")` before rendering (AC1).
   - **Marker on Now:**
     - In the `ticket` SSE path, `renderHead()` compares the previous column with the new one.
     - When the ticket enters "Needs you" while `tab !== "now"`, it adds the class `unseen` to `#tab-now`, with `aria-label "Now (your turn)"`.
     - `show("now")` clears it (AC18). Store the previous status in a module variable `lastStatus`.
   - **`renderItems()`:** always calls `renderNow()`, so the head stays current, and also renders the open tab when that is History or Debug.
   - **`renderConversation()`:**
     - Remove the pinning, the "decision" class handling, the hint and the `waiting` logic.
     - Keep the near-bottom scroll and the live text.
   - **Item kinds:**
     - `registerItem("tool", null)`: tool calls stay in `state.items` for Debug.
     - `thinking` is rendered as `<details class="item thinking"><summary>Thinking</summary>md</details>`.
   - **Activity helpers** (exported for features):
     - `activityNow(phaseLabel)` returns a render with `turn "lab"`, `say: "<phaseLabel> is running"`, and a body of one line `el("p", { className: "activity", ariaLive: "polite" }, activity())`.
     - `activity()` returns:
       - `"writing…"` when there is `state.live`
       - otherwise the `.text` of the last item of kind `tool` after the last `run` item
       - otherwise `"starting…"`
   - **`costLine(t)`:** exported. It returns a muted `p` with `money(t.costUsd) · N agent runs · duration(sum of run.meta.durationMs)`.
   - **Registrations here:**
     - `running`: `activityNow(t.phase)`. Since `activityNow` takes a label, register `(t) => activityNow(t.phase)(t)`.
     - `queued`: say "Queued", body "Waiting for a free slot."
     - `failed`: say "it failed", body: the last error item's text, then `costLine`.
     - `interrupted` and `cancelled`: one line, "Interrupted by a restart." or "You cancelled it.", then `costLine`.
   - **Cancel:** `#d-cancel` keeps its click handler and closes the menu afterwards.

8. **`public/js/core/requests.js`**
   - Export `renderRequest(it, { live = false } = {})`.
     - With `live` false (History), a pending request shows its question or command and the muted text "Waiting for your answer on Now". It has no form.
     - With `live` true, it renders today's form unchanged: Next, Back, Other, multi-select, Decline, and Approve/Deny.
   - `registerNow("needs_input", t => ...)`:
     - It renders the last pending `request` item with `live: true`.
     - `say` is "answer a question" when the tool is AskUserQuestion, otherwise "approve <tool>".
     - `next` is "the agent continues".

### Client: features

9. **`public/js/core/doc.js`** (new, with no DOM imports so it is unit-testable)
   - `sections(md)`: splits on `^## ` lines into `[{ title, text }]`. Text before the first heading becomes `{ title: "", text }`.
   - `criteria(text)`: returns `[{ id, text }]`.
     - Match each line against `/^\s*(?:[-*]|\d+\.)?\s*\**(AC\d+)\**[.:)]?\**\s*(.*)$/`.
     - A line that doesn't match but is indented continues the previous criterion's text.

10. **`public/js/features/gates.js`**
    - `renderDoc(it)` in History is always read-only.
      - It drops the `decision` class and the bar.
      - When `it` is not the last item of its kind in `state.items`, it returns `<details class="item old-doc"><summary>Spec vN · sent back: {feedback | "replaced"}</summary>…</details>`. N is the item's index among items of the same kind, plus 1.
    - Add `docNow(kind)` and register it with `registerNow(["spec_review", "plan_review"], ...)`. The document is the last item of the kind.
      - Walk `sections(text)` in document order:
        - The section whose title matches `/acceptance criteria/i` is replaced by `ol.criteria`. Each `li` is `el("code", {}, id)` followed by the md of the text.
        - When there are more than 8 criteria, only 5 are shown, followed by a button "Show N more" that unhides the rest.
        - Sections whose title matches `/^problem$|non-goals|out of scope/i` get the class `short`.
        - Every other section is rendered with `md` under an `h3`.
      - "Run details":
        - Find the last `run` item before the document item.
        - Render `<details class="run-details"><summary>Run details</summary>{model} · {money(costUsd)} · {duration(durationMs)}</details>`.
      - For a plan:
        - Show the editable `cmd` input as today.
        - When the last `plancheck` item has `!meta.approved && !meta.passed`, show its verdict and markdown.
      - The bar is the note textarea plus "Approve and plan" or "Approve and build", plus "Send back".
        - The send logic and the empty-note validity check are today's.
        - The bar appears only while the document's state is `pending` or `checking`. Otherwise the body shows "Waiting for the plan check".
      - `say` is "approve the spec" or "approve the plan". `next` is "then the plan is written" or "then the build starts".
    - Register `plan_checking` and `spec` with `activityNow`. Check the `statuses` maps for the exact names of the running statuses, and register every running status that has no screen with `activityNow`.

11. **`public/js/features/checks.js`**
    - Register `checks_failed`. It uses the last `check` item and shows:
      - the command in `code`
      - "exit N" or "timed out"
      - `pre` with the last 20 lines of `it.text`
      - `<details><summary>Full output</summary><pre>`
    - The bar has three buttons:
      - Retry: `POST .../checks/retry`, with `report` on error
      - Reply: `focusReply()`
      - Cancel: `POST .../cancel`
    - `say` is "the checks failed". `next` is "Reply to send the agent back, or retry".
    - Register `checking` with `activityNow("Checks")`.

12. **`public/js/features/review.js`**
    - Register `review_failed`. It uses the last `review` item:
      - It shows the criteria rows from `it.meta.criteria` whose status is not `met`, as `code id` plus text.
      - Then it shows `md(it.text)` (the blocking findings).
      - The bar has Reply (`focusReply`) and Cancel.
      - If `meta` has no criteria, it shows only the markdown.
    - Register `reviewing` with `activityNow("Review")`.
    - Export `criteriaMet(t)`, which returns `{ met, total } | null` from the last review item's `meta.criteria`.

13. **`public/js/features/ship.js`**
    - Remove `#d-diff` from the chat.
    - Add `<dialog id="diff-dialog">` with a `pre` and a Close button. It is opened by `openDiff()`, which reuses today's coloured-diff loader.
    - `registerHead` returns only the PR link.
    - Add these helpers:
      - **`changesList(t)`:**
        - It renders `ul.changes` of `file +a −r` from `state.detail.changes`.
        - The link "Open on GitHub ↗" goes to `${t.prUrl}/files` when `prLink` accepts it.
        - The button "Open diff" is shown only when `changes` is not null.
        - When `changesError` is set, it is shown muted.
      - **`prRows(t)`:** a `dl.pr-rows` with three rows.
        - Checks: the last `check` item, as "passed", "failed" or "no checks".
        - Review: "X of Y criteria met" from `criteriaMet`, or otherwise "passed" or "N blocking" from the last review's `meta.blocking`.
        - CI: from `detail.ci`.
          - With no `ci`, or `readAt` 0, it says "not checked yet".
          - With `checks` empty, it says "No CI: the lab won't merge; merge it on GitHub".
          - Otherwise, one `li` per check with its name and its state as a pill tone, followed by "read <ago(readAt)>".
    - **PR open screen** (`pr_open` and `pr_needs_you`), in this order:
      - For `pr_needs_you`, the last `ship` item whose `meta.watch` is in `stuck`, `merge` or `conflict` (or else the last `ship` item), as `p.reason`.
      - `prRows`
      - `h3` "Decided without you", then the md of `detail.decided`, or "none"
      - `h3` "Changes", then `changesList`
      - The bar:
        - "Hold the merge", or "Release hold" when `detail.held`. It posts to `/hold` or `/release`, then calls `select(t.id)` to reload. Errors go to `report`.
        - "Ask for a change": `focusReply()`
      - `costLine`
      - `say`:
        - When held: "held, it won't merge until you release it"
        - When there is no CI: "merge it on GitHub when you're ready"
        - Otherwise, for `pr_open`: "it merges when CI is green"
        - For `pr_needs_you`: "the pull request needs you"
    - **`done` and `ship_failed`:**
      - For `ship_failed`, the last `error` item's text is shown first.
      - Then `changesList`.
      - The bar holds today's ship button, moved here unchanged (label, local-merge confirm, POST `/ship`).
      - `say` is "open the pull request" or "merge it". For `ship_failed` it is "shipping failed".
    - **`shipping`:** `activityNow("Ship")`.
    - **`merged` and `pr_closed`:**
      - One line, "Merged." or "The pull request was closed without merging.", plus `prLink`.
      - Then `changesList`. With the worktree gone, it shows only `changesError` and the GitHub link.
      - Then `costLine`.

14. **`public/js/features/debug.js`**
    - Before Summary, add `h3` "Ticket" with:
      - Branch `code(t.branch)`
      - a table of Phase / Tier / Model from `Object.entries(t.models)`
    - `debug.js` reads `state.items` directly, so tool calls stay listed there.

15. **CSS**
    - `public/css/...` for the drawer: `.turn.you` uses the attention colour and `.turn.lab` the muted one.
    - `#now-bar`: `position: sticky; bottom: 0`, with the panel background.
    - Also style `ol.criteria code` (mono), `.short`, `#tab-now.unseen::after` (a dot), `.menu`, `dl.pr-rows`, `ul.changes`, `.activity` and `.old-doc`.
    - Follow the existing conventions that `test/core/ui-style.test.ts` checks.

### Tests

16. **`test/features/ship/ship.test.ts`** adds:
    - "an open PR's CI is kept per check and read back after a restart": after a poll, `detail.ci.checks` equals `[{ name: "test (ubuntu)", state: "passed" }, { name: "test (macos)", state: "pending" }]`, and a new lab on the same db returns the same (AC11).
    - "hold turns the PR into a draft and the lab doesn't merge it; release marks it ready": it checks the gh calls `pr ready --undo` and `pr ready`. A poll with `isDraft: true` and green CI makes no `pr merge` call (AC10).
    - "hold on a merged PR answers 409 and calls no pr ready"; "a gh error on hold answers 502 and leaves held unchanged".
    - "fileStats counts added and removed lines per file, ignoring +++ and ---".
    - "the detail has no changes and says why once the worktree is removed" (AC14).
17. **`test/features/checks/checks.test.ts`** adds:
    - "retry runs the agreed checks again without an agent run: a pass moves on, a fail returns to checks_failed with the new output": the fake runner is called once, and no job is enqueued (AC7).
    - "retry is refused unless the checks failed": 409.
18. **`test/core/ui-doc.test.ts`** (new): `sections` splits on `## `, `criteria` reads `- **AC1.** text`, `1. AC2: text` and `AC3. text`, and joins continuation lines.
19. **`test/e2e/serve.ts`**: when `E2E_LONG_TICKET=1`, seed one ticket in `plan_review` with about 300 items, using the same store calls that `test/lab.ts` uses. The items follow #27's shape:
    - 2 spec versions (v1 sent back with feedback) and 1 plan with a "## Acceptance criteria" list of 14
    - about 250 `tool`/`tool_result` pairs, 8 `run` items, 4 `check`, 2 `review` and 1 `plancheck`
20. **`test/e2e/lab.spec.ts`**:
    - Update every selector: `tab-chat` and `#items` become `tab-history` and `#history #items`, card buttons become `#now-bar` buttons, "Request changes" becomes "Send back", and Cancel becomes opening `#d-menu` then clicking `#d-cancel`.
    - Add:
      - "a ticket opens on Now, whatever tab was open before" (AC1)
      - "spec review: whose turn, compact criteria with Show more, a bar that stays in view, Send back needs a note" (AC2, AC3, AC4)
      - "plan review: editable check command" (AC5)
      - "a question is answered on Now" (AC6)
      - "checks failed: last 20 lines, full output, Retry" (AC7)
      - "PR open: rows, decided, changes, hold and release" (AC8 to AC10, with the fake gh)
      - "running shows the current activity" (AC13)
      - "History folds the old spec and has no tool calls; Debug lists them" (AC15)
      - "the reply box only where a reply is possible" (AC16)
      - "Cancel lives in the menu" (AC17)
      - "the Now tab is marked when it becomes your turn" (AC18)
      - "the long ticket: the decision is in view on Now without scrolling; History and Debug render" (AC19, using `E2E_LONG_TICKET`)
21. **`test/e2e/screenshots.spec.ts`**: update the selectors, and add a screenshot of each Now screen and of the long ticket.

## Verification
- Run `npm run check && npm test` for the types and the unit tests. Also run `npx playwright test` locally, since the sandbox can't run the browsers.
- AC1: e2e "opens on Now".
- AC2, AC3, AC4: e2e spec review, plus `ui-doc.test.ts`.
- AC5: e2e plan review.
- AC6: e2e question.
- AC7: `checks.test` retry, plus e2e checks failed.
- AC8, AC9: e2e PR open, with the fake gh returning a mixed rollup, and with no rollup or an empty one.
- AC10: `ship.test` hold/release, plus e2e.
- AC11: `ship.test` "CI is kept ... after a restart".
- AC12: e2e PR open, with a `stuck` note seeded, shows the reason.
- AC13: e2e running.
- AC14: `ship.test` "worktree is removed", plus e2e merged.
- AC15: e2e History, using the long-ticket seed.
- AC16: e2e reply box.
- AC17: e2e menu.
- AC18: e2e marker.
- AC19: e2e long ticket, plus a manual check: open #27 in the user's own lab and confirm the plan, PR and History screens look right.
- AC20: the whole e2e suite passes.

## Risks and open questions
- **Real data (R23):** the build runs sandboxed and can't read the user's `lab.db`, so the e2e uses a seeded ticket shaped like #27. Before merging, the user should open #27 itself in their lab.
- **Retry and Cancel:** whether `on.cancelling` fires for a ticket in `checking` with no active job depends on the cancel route. If it doesn't fire, the builder adds the abort call to the cancel path through `core.feature("checks")`. Watch this in review.
- **Changes cost:** `detail` now runs the diff on every ticket open, to build `changes`. On very large diffs this costs time. The alternative is a separate `/changes` route loaded lazily.
- **ESM import in tests:** `ui-doc.test.ts` imports `public/js/core/doc.js`, so `doc.js` must stay free of DOM and browser imports.
- **Check command:** it doesn't run Playwright, because the sandbox has no browsers under the empty HOME. Run the e2e suite (`npm run e2e`) locally or in CI.

## Plan check: handed to you

Not as is. Three things would make the check command fail: a feature imports another feature, which the architecture test forbids; a strict TypeScript test imports a plain JS file with no types; and the plan assumes `done`/`ok` already exist at module level. Cancel during a Retry would do nothing, and most criteria are proven only by Playwright tests that `npm run check && npm test` doesn't run.

- ✓ **AC1**: Step 7: select() sets tab to "now". Proven by the e2e test "a ticket opens on Now", which the check command doesn't run.
- ✓ **AC2**: Steps 5, 7 and 10: a new head with #d-turn, #d-sub and heads; branch, tier and composer removed; docNow says "approve the spec". Proven by the spec-review e2e test, which the check command doesn't run.
- ✓ **AC3**: Steps 9 and 10: doc.js criteria() and the "Show N more" rule (more than 8 shows 5). Proven by ui-doc.test.ts (parsing only) and the e2e test. The test that shows 5 and hides the rest is e2e only.
- ✓ **AC4**: Steps 10 and 15: a sticky #now-bar, and the empty-note check kept from today. Proven by the spec-review e2e test, which isn't run.
- ✓ **AC5**: Step 10: the editable cmd input, and plancheck findings when !approved && !passed. Proven by the plan-review e2e test, which isn't run. The plan names no test for the plan check's findings.
- ✓ **AC6**: Step 8: renderRequest(live: true) on Now for needs_input. Proven by the e2e test "a question is answered on Now", which isn't run.
- ✓ **AC7**: Step 4 adds a retry route that calls verify with fixRound at maxFixRounds; step 11 adds the screen. Proven by the checks.test retry tests (run by npm test) and the e2e test.
- ✓ **AC8**: Steps 1 to 3 and 13: ciRows, fileStats, the detail fields, prRows and changesList. Proven only by the PR-open e2e test, which isn't run.
- ✓ **AC9**: Step 13: prRows says "not checked yet" or "No CI". Proven only by the e2e test, which isn't run.
- ✓ **AC10**: Steps 2 and 3: hold() runs gh pr ready --undo or gh pr ready; the existing isDraft guard stops the merge. Proven by the ship.test hold/release, 409 and 502 tests.
- ✓ **AC11**: Step 2 saves the CI result to the ship_ci table; step 3 adds the migration. Proven by the ship.test "read back after a restart" test.
- ✓ **AC12**: Step 13: the reason line for pr_needs_you. Proven by the e2e test with a seeded stuck note, which isn't run.
- ✓ **AC13**: Step 7: activityNow and activity(); queued says it waits for a free slot. Proven by the e2e test "running shows the current activity", which isn't run.
- ✓ **AC14**: Steps 3 and 13: changes is null and changesError is set when the worktree is gone; the merged screen. Proven by the ship.test "worktree is removed" test, plus e2e.
- ✓ **AC15**: Steps 7 and 10: tool items are not rendered in History, and old documents are folded. Proven by the e2e History test with the long-ticket seed, which isn't run.
- ✓ **AC16**: Step 7: placeReply() follows status.followUp. Proven by the reply-box e2e test, which isn't run.
- ✓ **AC17**: Steps 5 and 7: #d-menu shows only when the status is cancellable. Proven by the e2e test "Cancel lives in the menu", which isn't run.
- ✓ **AC18**: Step 7: the unseen marker on #tab-now, cleared by show("now"). Proven by the e2e marker test, which isn't run.
- ✗ **AC19**: The plan tests a made-up ticket seeded to look like #27, not #27's real data, and leaves a manual check for after the build. Nothing the build is judged by touches the real ticket, and the seeded e2e test isn't run by the check command.
- ✗ **AC20**: AC20 needs the e2e suite to pass, but the check command is `npm run check && npm test`, and the plan says Playwright can't run in the sandbox. Nothing the build is judged by shows that the R22 actions work through the new screens.

### Problems

- Step 12 adds `criteriaMet` to public/js/features/review.js, and step 13 has public/js/features/ship.js use it. test/core/architecture.test.ts ("page: the same rule for public/js") forbids one feature importing another, so npm test fails. The helper belongs in core, or the server should put the result in ship's detail.
- Step 18 adds test/core/ui-doc.test.ts, which imports public/js/core/doc.js. tsconfig.json is strict, has no allowJs, and includes "test", and no test imports public JS today. tsc (npm run check) will fail with TS7016 (implicit any for a JS module) unless the plan adds a doc.d.ts or JSDoc types with allowJs. The plan mentions neither.
- Step 1 says to export the 'existing' `done` and `ok` helpers, but in src/features/ship/watch.ts they are local closures inside checksOf (lines 54-55), not module-level. They have to be moved out before they can be exported.
- Cancel during a Retry doesn't work. In runner.ts, cancel() calls the `cancelling` hook only for resting statuses. `checking` is not resting, and a Retry has no active or queued job, so cancel() returns false and never calls the hook. The planned `on.cancelling` abort never fires. `checking` is cancellable, so the menu shows a Cancel that does nothing. The plan leaves this to the builder; it needs a concrete design that keeps the core from naming a feature.
- The check command `npm run check && npm test` doesn't run the Playwright suite (`npm run e2e`). AC1-AC6, AC8, AC9, AC12, AC13 and AC15-AC18 are proven only by e2e tests, so the build is judged without any test that proves them. R24 and AC20 explicitly need the e2e suite to pass.
- R23 and AC19 need checking against #27's real data. The plan uses a made-up seed and a manual check after the build, so the requirement is not met within the build.
