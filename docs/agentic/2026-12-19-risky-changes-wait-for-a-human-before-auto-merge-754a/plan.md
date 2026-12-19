# Plan: Risky changes wait for a human before auto-merge

| | |
|---|---|
| Ticket | `t-mxufp2rf-754a` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
When an open PR changes a file that matches a `RISKY_PATHS` glob, the lab does not auto-merge it. The ticket waits in a new `pr_held` status, shown as "Ready to merge" in "Needs you", and lists the matched files. You release it with a Merge action, or by merging or closing the PR on GitHub.

## Changes

### 1. `src/features/ship/risky.ts` (new, pure functions)
- `export const RISKY_DEFAULTS = ["src/core/permissions.ts", "src/features/checks/sandbox.ts", "src/core/runner.ts"]`.
- `export function parseRiskyPaths(env: string | undefined): string[]`: if `env` is undefined, return `RISKY_DEFAULTS`. Otherwise split on `,`, trim each entry and drop empty ones, so `""` gives `[]`.
- `export function globRegExp(glob: string): RegExp`: builds an anchored regex `^…$` from the glob, reading it left to right:
  - `**/` becomes `(?:.*/)?`
  - any other `**` becomes `.*`
  - `*` becomes `[^/]*`
  - `?` becomes `[^/]`
  - every other regex metacharacter is escaped.
- `export function riskyFiles(files: { path: string; previous?: string }[], globs: string[]): string[]`: returns the distinct paths, in order, where `path` or `previous` matches any glob. When only `previous` matches, it returns `previous`.
- `export function filesArgs(ref: { owner: string; name: string; number: string }): string[]`: returns `["api", `repos/${owner}/${name}/pulls/${number}/files?per_page=100`, "--paginate", "--jq", '.[] | [.filename, (.previous_filename // "")] | @tsv']`.
- `export function parseFiles(out: string): { path: string; previous?: string }[]`: one row per non-empty line. Split on `\t`; `previous` is set only when the second field is non-empty.
- `export function heldLine(files: string[]): string`: shows the first 3 files, wrapped in backticks and joined by ", ", then ` and N more` when there are more than 3.

### 2. `src/features/ship/watch.ts`
- Add `changedFiles?: number` to `PrView`.
- Append `,changedFiles` to `PR_FIELDS`.

### 3. `src/features/ship/ship.ts`
- `ShipDeps`: add `riskyPaths?: string[]`. Undefined means `[]`, so nothing is risky; tests and old callers behave as today.
- `PrState`: add `risky: boolean | null`, `heldSha: string | null` and `heldFiles: string[]`. `prState` reads them from the `risky`, `held_sha` and `held_files` columns. `held_files` holds JSON and defaults to `[]`.
- New inner `async function riskOf(t, gh, view): Promise<{ files: string[] } | { error: string } | null>`:
  - Returns `null` when the globs are empty; no gh call is made.
  - Otherwise it uses `prRef`; a missing ref gives `{ error: "the PR's URL isn't a GitHub PR" }`.
  - It runs `gh(filesArgs(ref))` and passes the output to `parseFiles`. A thrown error gives `{ error: message(e) }`.
  - If there are 3000 or more rows, or `typeof view.changedFiles === "number"` and there are fewer rows than `view.changedFiles`, it returns `{ error: "GitHub gave only N of M changed files" }`.
  - Otherwise it returns `{ files: riskyFiles(rows, globs) }`.
- `watch(t)`:
  - Change `still()` so it accepts `pr_open` or `pr_held`.
  - Change the early clean-up on line 278 so it applies when `now` is `pr_needs_you` or `pr_held` (R15).
  - After the `MERGED`/`CLOSED` → `closed` line, add `const risk = await riskOf(t, gh, view); if (!still()) return;`. Then `UPDATE ship_pr SET risky = ?`: 1 if there is at least one risky file, 0 if there are none, NULL on an error or when there are no globs.
  - Comments, CI failures and conflicts are unchanged. A held ticket enqueues runs as `pr_open` does (R10).
  - At the merge point, after the draft/mergeable check and before `pausedBy`:
    - If `risk` has `error`: when no item has `meta.watch === "risky-unknown"` with this `sha`, add the note `Could not check the pull request's files for risky paths (${error}): the lab doesn't merge until it can.` with meta `{ watch: "risky-unknown", sha }`. Then return (R7).
    - If `risk.files.length`: run `UPDATE ship_pr SET held_sha = ?, held_files = ?`. When no item has `meta.watch === "held"` with this `sha`, add the note `Waits for you to merge: it changes risky paths (${heldLine(files)}).` with meta `{ watch: "held", sha, files }`. Call `setStatus(t.id, "pr_held")` if the ticket isn't `pr_held` already, then return (R8, R9).
    - Neither: continue as today (R6, R17).
- `poll()`: include `pr_held` in the status filter.
- `hold()`: also allow `pr_held`.
- New returned method `async mergeHeld(id: string): Promise<void>`. Every refusal is an `HttpError`:
  - If the ticket is missing, or isn't `pr_held` with a `prUrl`, refuse with 409 "The pull request isn't waiting for you to merge" (R16, AC15).
  - Run `gh pr view --json PR_FIELDS`; a gh error gives 502.
  - If the state is not `OPEN`, refuse with 409 "The pull request is already merged/closed".
  - If `isDraft`, refuse with 409 "The pull request is a draft: release the hold first".
  - If `headRefOid !== heldSha`, refuse with 409 "The pull request changed since it was held: the lab checks it again".
  - If `checksOf(rollup).state !== "passed"`, refuse with 409 "CI is not passing on the pull request".
  - Otherwise run `gh pr merge <url> --merge --match-head-commit <sha>`; a failure gives 502 with gh's message.
  - On success, add the note `You approved the merge: the lab merged the pull request.` with meta `{ watch: "merged", sha, by: "you" }`. Then call `await recordMerge(t, view.baseRefName, gh)` and `closed(t, true)` (R12, R13). It never calls `pausedBy` (R14).
- New returned method `heldOf(id): { sha: string | null; files: string[]; pausedBy: string | null } | null`: returns `null` unless the ticket is `pr_held`. It reads from `prState`, and `pausedBy(ticket, ticket.baseBranch ?? "")` uses the PR's base, which is the ticket's `baseBranch`.

### 4. `src/features/ship/index.ts`
- `ShipSettings` gets `riskyPaths?: string[]`, passed to `createShipper`.
- New status `pr_held: status("Needs you", "Ready to merge", "success", { step: "ship", followUp: true })`.
- Migrations appended:
  - `ALTER TABLE ship_pr ADD COLUMN risky INTEGER`
  - `ALTER TABLE ship_pr ADD COLUMN held_sha TEXT`
  - `ALTER TABLE ship_pr ADD COLUMN held_files TEXT NOT NULL DEFAULT '[]'`
- `prLine`: the merge part becomes `p?.autoMerge ? (p.risky ? "waits for you when green" : "merges when green") : null` (R11).
- `summary.pr_held`: `{ line: "ready to merge: it changes risky paths", action: "Merge" }`.
- `detail`: add `riskyHeld: shipper.heldOf(t.id)`.
- New route `POST /api/tickets/:id/merge` that calls `shipper.mergeHeld` and returns `core.view(...)`.
- `api` gets `mergeHeld`.

### 5. `src/app.ts`
- Import `parseRiskyPaths` and pass `riskyPaths: parseRiskyPaths(env.RISKY_PATHS)` to `shipping(...)`.

### 6. `public/js/features/ship.js`
- Add `registerNow(["pr_held"], ...)`. It shows:
  - a reason paragraph "It changes risky paths, so the lab waits for you:" followed by a `ul` of `detail.riskyHeld.files`;
  - if `riskyHeld.pausedBy` is set, a reason paragraph "Merges into this branch are paused: CI failed there after a lab merge (ticket X). Merging is still up to you.";
  - `prRows()`, decided, `changesList`, `costLine`.
- Its bar has a primary "Merge" button that POSTs `/api/tickets/${t.id}/merge`, then `select(t.id)`, and calls `report(err)` and re-enables itself on an error. The bar also has "Ask for a change".
- Returned values: `turn: "you"`, `say: "it changes risky paths: merge it when you're ready"`.
- In the existing `pr_open` view, `next` says "it waits for you when CI is green" when `state.detail?.riskyFlag` is set. For that, also add `riskyFlag: !!prState(core, t.id)?.risky` to `detail` in index.ts.

### 7. `test/e2e/serve.ts`
- In the fake gh, answer `api …/pulls/N/files…` with `""`, so the e2e PRs (which don't touch the default files) still merge.

### 8. Docs
- `docs/guide/configuration.md`: add a `RISKY_PATHS` row. Default is the three files. Syntax: comma-separated globs (`*`, `**`, `?`), repo-relative. Setting it, even to empty, replaces the default; empty turns the hold off. It applies to every repo.
- `docs/guide/shipping.md`: add a "Risky changes wait for you" section covering the hold, the notes, the Merge action, merging on GitHub, and that a held PR is still updated and fixed.
- `test/docs/docs.test.ts`: add `RISKY_PATHS` to the listed variables.

### 9. Tests
New tests go in `test/features/ship/ship.test.ts`, extending `setup()` rather than copying it. `setup` gets the options `riskyPaths?: string[]`, `prFiles: { filename: string; previous_filename?: string }[]` (default `[]`, mutable on the returned object), and `filesFail = ""` (mutable). The fake gh checks `args[0] === "api" && args[1].includes("/pulls/7/files")` before the generic `api` branch: if `filesFail` is set it throws with that stderr, otherwise it returns TSV lines. `pr.changedFiles` is set from `prFiles.length` at view time unless `s.changedFilesOverride` is set. New tests:
- `risky: a PR changing a default risky file waits at Ready to merge with one note` (AC1). Pass `riskyPaths: parseRiskyPaths(undefined)` and the file `src/core/permissions.ts`; CI is green. Poll 3 times. Expect no merge call, status `pr_held`, the board label "Ready to merge" in the "Needs you" column via `lab.statuses`, exactly 1 `held` note naming the file, and `prState.heldFiles` equal to the file.
- `risky: sandbox.ts and runner.ts are each held by default` (AC2), with two setups.
- `risky: a docs-only PR merges as before` (AC3).
- `risky: RISKY_PATHS="" turns the hold off` (AC4). Uses `parseRiskyPaths("")`; permissions.ts merges, and no files call is made.
- `risky: custom globs replace the defaults` (AC5). With `parseRiskyPaths("docs/**/*.md, src/**/secret*.ts")`: `docs/guide/a.md` is held, `src/x/secret-store.ts` is held, `src/core/permissions.ts` merges.
- `risky: a rename away from a risky path is held` (AC6), using `previous_filename`.
- `risky: only the PR's own files count, not files from merging the base` (AC7). `prFiles` lists only `math.js`, although main changed permissions.ts and was merged in; it merges.
- `risky: unreadable files never merge; a later good read does` (AC8). `filesFail` set: no merge over 2 polls and 1 `risky-unknown` note. Then clear it and set non-risky files: it merges. Also a `changedFilesOverride` larger than the rows gives no merge.
- `risky: a held PR still runs comment fixes and is held again on its new green head` (AC9). Held, add a trusted comment, poll: a run is enqueued with a `run` mark. Simulate the fix (commit and push through the agent helper so the status returns to `pr_open`), green, poll: `pr_held` again, no merge, 2 held notes with different shas. Over `maxPrRuns` it goes to `pr_needs_you`.
- `risky: reverting the risky file lets it auto-merge` (AC10).
- `risky: Merge merges the held head with a human note, watches base CI, ends Merged` (AC11). Call `lab.feature("ship").mergeHeld` or the route. Expect a merge call with `--match-head-commit <held sha>`, a note with `by: "you"`, a `ship_base_watch` row, and status `merged`.
- `risky: Merge refuses when the head moved since the hold` (AC12). Push a new commit to the bare branch after the hold; expect 409 with "changed since it was held" and no merge call.
- `risky: base CI paused: the held ticket shows it and Merge still merges` (AC13). Reuse the base-failure helpers to open a failure ticket; `heldOf().pausedBy` equals its id; `mergeHeld` merges.
- `risky: a held PR merged or closed on GitHub is cleaned up` (AC14), with both branches.
- `risky: Merge is refused for an unheld open PR, a draft, and no PR` (AC15). Expect 409 each time and no merge call.
- `risky: the board line says it waits for you instead of merges when green` (AC16). Pending CI on a risky PR gives `summary.line` containing "waits for you when green" and not "merges when green"; a non-risky PR still says "merges when green".

Pure tests go in `test/features/ship/risky.test.ts`, next to the module, because the ship test file has no pure risky helpers:
- `parseRiskyPaths: unset gives defaults, empty gives none, trims`
- `globRegExp: ** spans folders, * stays in one, ? one char, dots escaped`
- `riskyFiles matches previous paths`
- `heldLine lists 3 and counts the rest`

## Verification
- `npm run check && npm test` covers type-checking and all tests, including e2e-independent docs tests.
- AC1–AC16 are proved by the matching `risky:` tests named above in `test/features/ship/ship.test.ts`, with the glob and default behaviour also unit-tested in `risky.test.ts`.
- AC17 is proved by `test/docs/docs.test.ts` (`RISKY_PATHS` is listed in configuration.md) plus a manual read of the shipping guide section.
- For the UI, read through the `pr_held` view in `public/js/features/ship.js`; there is no automated visual check (see `visual`).

## Risks and open questions
- The Merge action on the board's `pr_held` view is wired through `summary.action: "Merge"`. If the inbox maps "Merge" to the done-status Ship button, the builder must check that the `pr_held` card opens its own drawer view and does not call `/ship`.
- `gh api --paginate --jq` needs gh 2.x; older gh would fail, and the lab then never merges risky-checked PRs and leaves a note. That is safe, but noisy.
- The e2e fake gh must answer the files call (Change 7), or e2e PRs stop merging under the default list.

## Visual check

Skipped: A held PR needs an open GitHub PR with green CI; the repo has no seeded or demo mode that reaches the pr_held state, so the view can't be captured without a real PR.

## Task list

1. **Risky-path helpers and setting**: Changes 1, 5 and 8: risky.ts with its unit tests, RISKY_PATHS parsed in app.ts, configuration and shipping docs, and the docs test list. (AC5, AC17) Check: `npm run check && node --test test/features/ship/risky.test.ts test/docs/docs.test.ts`
2. **Hold risky PRs in watch**: Changes 2, 3 (riskOf, the watch hold and unknown paths, the poll and hold filters, prState columns), 4 (pr_held status, migrations, prLine, summary), 7 (e2e fake gh), and the ship tests for AC1–AC10, AC14 and AC16. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC14, AC16) Check: `npm run check && node --test test/features/ship/ship.test.ts`
3. **Merge action for a held PR**: Change 3 (mergeHeld, heldOf), Change 4 (merge route, detail fields) and Change 6 (the pr_held view with the Merge button and pause notice), plus the ship tests for AC11, AC12, AC13 and AC15. (AC11, AC12, AC13, AC15) Check: `npm run check && npm test`

## Plan check: handed to you

Not buildable as is. Task 1's check fails: it has app.ts pass `riskyPaths` to `shipping(...)`, but `ShipSettings` only gets that field in task 2, so `tsc` (`npm run check`) rejects the extra property. Otherwise every criterion is listed in a task and has a named test, and the code the plan relies on exists and works as it assumes. Four smaller gaps remain: R16 for a held PR that is made a draft, the docs test, the env wiring, and the `rested()` test helper.

- ✓ **AC1**: Task 2: riskOf and the hold branch in watch(), the pr_held status ('Needs you' / 'Ready to merge'), and held notes deduplicated per sha. Test 'risky: a PR changing a default risky file waits at Ready to merge with one note': 3 polls, no merge call, status and label checked via lab.statuses, exactly one held note, prState.heldFiles.
- ✓ **AC2**: Task 2: test 'risky: sandbox.ts and runner.ts are each held by default', one setup per file, using the RISKY_DEFAULTS list.
- ✓ **AC3**: Task 2: test 'risky: a docs-only PR merges as before'.
- ✓ **AC4**: Tasks 1 and 2: parseRiskyPaths("") gives []. Test 'risky: RISKY_PATHS="" turns the hold off' expects the merge and checks that no files call is made.
- ✓ **AC5**: Task 1: globRegExp and parseRiskyPaths, with unit tests in risky.test.ts. Task 2: test 'risky: custom globs replace the defaults' (docs/guide/a.md held, src/x/secret-store.ts held, permissions.ts merged).
- ✓ **AC6**: Task 2: riskyFiles also matches `previous`, and the gh jq output includes previous_filename. Test 'risky: a rename away from a risky path is held'; also the unit test 'riskyFiles matches previous paths'.
- ✓ **AC7**: Task 2: the changed files come from the GitHub PR files API, not a local diff. Test 'risky: only the PR's own files count, not files from merging the base'.
- ✓ **AC8**: Task 2: riskOf returns an error when gh throws or when there are fewer rows than changedFiles, and watch() adds one note (deduplicated per sha) and returns. Test 'risky: unreadable files never merge; a later good read does' (filesFail, then a good read merges; changedFilesOverride case).
- ✓ **AC9**: Task 2: still() and poll() accept pr_held, so comment and CI runs start as for pr_open. Test 'risky: a held PR still runs comment fixes and is held again on its new green head': run mark, held again, no merge, 2 held notes, run cap leads to pr_needs_you.
- ✓ **AC10**: Task 2: the risk check runs on every poll for the current head and falls through to the merge when no file is risky. Test 'risky: reverting the risky file lets it auto-merge'.
- ✓ **AC11**: Task 3: mergeHeld (--match-head-commit heldSha, a note with by: 'you', recordMerge, closed). Test 'risky: Merge merges the held head with a human note, watches base CI, ends Merged'.
- ✓ **AC12**: Task 3: mergeHeld refuses with 409 when headRefOid !== heldSha. Test 'risky: Merge refuses when the head moved since the hold' checks the message and that no merge call is made.
- ✓ **AC13**: Task 3: heldOf().pausedBy, the pause paragraph in the pr_held view, and mergeHeld never calls pausedBy. Test 'risky: base CI paused: the held ticket shows it and Merge still merges' uses the existing redBase helper.
- ✓ **AC14**: Task 2: the early clean-up also applies to pr_held. Test 'risky: a held PR merged or closed on GitHub is cleaned up' covers both the merged and the closed case.
- ✓ **AC15**: Task 3: mergeHeld refuses with 409 unless the ticket is pr_held and has a prUrl. Test 'risky: Merge is refused for an unheld open PR, a draft, and no PR' expects 409 and no merge call.
- ✓ **AC16**: Task 2: the risky column is set on every poll (before the CI-pending return), and prLine says 'waits for you when green'. Test 'risky: the board line says it waits for you instead of merges when green' covers both the risky and the non-risky line.
- ✓ **AC17**: Task 1: rows in configuration.md and shipping.md, and RISKY_PATHS added to the variable list in test/docs/docs.test.ts. The shipping guide is only checked by a manual read (see problems).

### Problems

- Task 1's check can't pass. Change 5 (app.ts passes `riskyPaths: parseRiskyPaths(env.RISKY_PATHS)` to `shipping({...})`) is in task 1. But `ShipSettings.riskyPaths` (Change 4) and `ShipDeps.riskyPaths` (Change 3) only arrive in task 2. Until then, `tsc` reports an excess-property error on the object literal in src/app.ts:178, so `npm run check` fails in task 1. Fix: move Change 5 into task 2, or add the `ShipSettings`/`ShipDeps` field in task 1.
- R16 says the Merge action is not offered for a draft (Hold). `hold()` is changed to allow pr_held, and watch() returns on `isDraft` before the risk check, so a held PR that is made a draft stays pr_held. The planned pr_held view always shows the primary Merge button and never checks `detail.held` (draft). The button is offered and only fails with 409 when used. The view should hide or disable Merge when the held PR is a draft, or the draft should move the ticket out of pr_held.
- AC17 / CLAUDE.md ('the test must check every part of it'): the docs test only checks that the name `RISKY_PATHS` appears in configuration.md. It doesn't check the default list or the glob syntax, and the shipping guide's hold and Merge section is left to a manual read. The docs test should also check the three default paths in configuration.md and the new section in shipping.md.
- The env-to-setting wiring in app.ts (`parseRiskyPaths(env.RISKY_PATHS)`) isn't tested anywhere. The ship tests inject `riskyPaths` directly, and `ShipDeps.riskyPaths` undefined means nothing is risky. If the app.ts line were missing or wrong, the real lab would auto-merge permission changes while every test still passed. A test of the app config, or a default inside `shipping()` for when it is unset, would close this gap for AC1/AC2 ('Given RISKY_PATHS is unset').
- The test helper `rested()` in ship.test.ts only waits for pr_open, pr_needs_you, ship_failed, failed or merged. New tests that wait for a held ticket must add pr_held to that list, or they will spin until the timeout.
