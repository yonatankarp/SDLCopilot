# Plan: Fix: A conflicted base-branch merge is left in the worktree when the PR run cap is reached

| | |
|---|---|
| Ticket | `t-mxlud4vm-88c3` |
| State | approved |
| Checks | `npm test && npm run check` |
| Versions | 1 |

## Plan

## Goal
When the poll merges the base branch into a ticket's branch, the merge conflicts, and the ticket has no PR runs left, undo the merge before the ticket moves to "PR needs you". The card says what happened, and your next reply runs on a clean branch. If the undo itself fails, the card says the merge is still in progress.

## Changes

### 1. `src/features/ship/ship.ts`
- **`ShipDeps`**: add an optional field:
  ```ts
  /** Undoes a merge in progress in the worktree (git merge --abort); tests pass one that fails. */
  abortMerge?: (worktree: string) => void;
  ```
- **Inside `createShipper`**: add one helper and one constant:
  ```ts
  const abortMerge = deps.abortMerge ?? ((worktree: string) => void labGit(worktree)("merge", "--abort"));
  /** Why the lab stops starting runs for the PR (also used by run()). */
  const waitsForYou = () => `The lab has started ${deps.maxPrRuns ?? 3} runs for this pull request since your last message, so it waits for you.`;
  ```
- **`run()`**: replace its inline sentence with `${text} ${waitsForYou()}`. The output text stays exactly the same.
- **`updateBranch()`**, in the `catch` block:
  - The existing no-conflicted-files path keeps its behavior. Swap its `git("merge", "--abort")` for `abortMerge(t.worktree)`, still inside its `try {} catch {}`.
  - After computing `files`, and only when `files.length` is non-zero, check `if (!runsLeft(t))` **before** calling `run(...)`. In that case:
    - `const list = files.map((f) => \`\`${f}\`\`).join(", ")` (each file name in backticks).
    - `const n = \`${files.length} file${files.length === 1 ? "" : "s"}\``.
    - `try { abortMerge(t.worktree); note(t, \`Merging ${base} conflicted in ${n} (${list}); the lab undid the merge, so the branch is as it was. ${waitsForYou()}\`, { watch: "conflict" }); } catch (e) { note(t, \`Merging ${base} conflicted in ${n} (${list}) and the lab could not undo the merge (${message(e)}): it is still in progress in the worktree. ${waitsForYou()}\`, { watch: "conflict" }); }`
    - Then `return void setStatus(t.id, "pr_needs_you");`
    - No `run: true` in the meta, and nothing is enqueued.
  - With runs left, the existing `return run(t, conflictPrompt(...), ...)` call is unchanged (R6).
- Nothing changes in `commitWork`, `finishMerge`, `watch`, or the poll filter. `watch()` already returns early when the status isn't `pr_open`, so a ticket in `pr_needs_you` is not merged again (R3).

### 2. `test/features/ship/ship.test.ts`
- **`setup(opts)`**: add `abortMerge?: (worktree: string) => void` to the options type and pass it through as `shipping({ ..., abortMerge: opts.abortMerge })`. `opened()` already forwards its options.
- Add a helper below `head`: `const merging = (s) => { try { git(s.worktree, "rev-parse", "-q", "--verify", "MERGE_HEAD"); return true; } catch { return false; } };`
- Add a helper `capped(opts)`:
  - `let n = 0; const a = agent((cwd) => write(cwd, "math.js", \`try ${++n}\n\`));`
  - `const s = await opened({ ...opts, query: a.query, maxPrRuns: 1 });`
  - Push the line comment `{ id: 1, user: { login: "octo" }, author_association: "OWNER", body: "One" }`, run `await s.shipper.poll()`, then `assert.equal(await s.rested(), "pr_open")`. This uses the one allowed run.
  - `s.mainMoves("math.js", "main\n"); s.pr.mergeStateStatus = "DIRTY"; s.pr.mergeable = "CONFLICTING";`
  - Return `{ s, a }`.
- **New test** `"a conflict with no runs left: the lab undoes the merge, then waits for you"` (AC1, AC2, AC3, AC7):
  - `const { s, a } = await capped();`
  - Record the worktree state before the poll: `const before = git(s.worktree, "rev-parse", "HEAD")`, `const file = fs.readFileSync(path.join(s.worktree, "math.js"), "utf8")`, `const prompts = a.prompts.length`, and `const ran = runs(s)`.
  - `await s.shipper.poll()`.
  - Assert:
    - the status is `pr_needs_you`;
    - `merging(s) === false`;
    - `git(s.worktree, "status", "--porcelain") === ""`;
    - HEAD equals `before`;
    - `math.js` equals `file` and doesn't match `/^[<>=]{7}/m`.
  - Card: `const card = s.items.findLast((i) => i.kind === "ship")!`, then:
    - `card.text` matches `/Merging main conflicted in 1 file \(`math.js`\); the lab undid the merge/`;
    - `card.text` matches `/1 runs for this pull request since your last message, so it waits for you/`;
    - `card.meta.run` is falsy.
  - `runs(s) === ran` and `a.prompts.length === prompts`, so no run was queued.
  - AC7: `await s.shipper.poll()` again. HEAD still equals `before`, `merging(s) === false`, the status is still `pr_needs_you`, and the run count and prompt count are unchanged.
- **New test** `"after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it"` (AC4, AC6):
  - `const { s, a } = await capped(); await s.shipper.poll();`, then assert `pr_needs_you`.
  - Simulate your reply the way the follow-up route does: `s.lab.addItem("t-1", { kind: "user", text: "Carry on", meta: {} }); s.lab.enqueue("t-1", "Carry on", { resume: true });`
  - Wait while the status is still `pr_needs_you` (up to 200 × 20 ms), then `assert.equal(await s.rested(), "pr_open")`.
  - Assert:
    - no item has `kind === "error"` with text matching `/Conflict markers are left/`;
    - `a.prompts.at(-1)` matches `/Carry on/` and doesn't match `/merged `main` into your branch/`.
  - `await s.shipper.poll()`; `assert.equal(await s.rested(), "pr_open")`.
  - Assert:
    - `a.prompts.at(-1)` matches `/merged `main` into your branch[\s\S]*- `math.js`/`;
    - the last item with `meta.run` true has text matching `/the agent resolves it/`;
    - `git(s.bare, "rev-list", "--parents", "-n", "1", s.branch).split(" ").length === 3`, i.e. a merge commit was pushed.
- **New test** `"a conflict with no runs left whose merge can't be undone says it is still in progress"` (AC5):
  - `const { s, a } = await capped({ abortMerge: () => { throw new Error("index.lock exists"); } });`
  - `const prompts = a.prompts.length; await s.shipper.poll();`
  - Assert:
    - the status is `pr_needs_you`;
    - the last ship card's text matches `/conflicted in 1 file \(`math.js`\) and the lab could not undo the merge \(index\.lock exists\): it is still in progress in the worktree/` and `/so it waits for you/`;
    - `merging(s) === true`, since the fake didn't abort;
    - `a.prompts.length === prompts`.
- Leave the existing tests unchanged. `"a conflict with main: the agent resolves the files…"` and `"the lab starts at most maxPrRuns runs…"` must still pass; the first covers AC6 when runs are left, and the second checks that `run()`'s text is unchanged.

## Verification
- `npm test` runs all the `node --test` suites, including the three new tests. `npm run check` runs `tsc` for types, including the new `ShipDeps.abortMerge` field and the `setup` option.
- How each acceptance criterion is proved:
  - **AC1**: the "no runs left: the lab undoes the merge" test checks that there's no MERGE_HEAD, the status is clean, HEAD is unchanged, there are no markers, and the status is `pr_needs_you`.
  - **AC2**: the same test checks that the card text names `main`, says it was undone, lists `math.js` and "1 file", and says the lab waits for you.
  - **AC3**: the same test checks that the run count and the agent's prompt count are unchanged, and that `card.meta.run` is falsy.
  - **AC4**: the "your reply runs on a clean branch" test checks that the reply's run has no conflict-marker error and ends `pr_open`, that the next poll starts a "resolve conflicts" run whose prompt names `main` and `math.js`, and that a merge commit is pushed.
  - **AC5**: the "merge can't be undone" test checks the card text and that MERGE_HEAD is still present.
  - **AC6**: the second half of the AC4 test and the existing `"a conflict with main: the agent resolves the files…"` test.
  - **AC7**: the second poll in the AC1 test leaves HEAD, MERGE_HEAD and the status unchanged.

## Risks and open questions
- `ShipDeps.abortMerge` is a small seam added only so AC5 can be tested. A real `git merge --abort` failure can't be produced reliably in a temp repo, and chmod tricks fail when running as root. The default behaves exactly like today's `git merge --abort`.
- The AC4 test waits for the status to leave `pr_needs_you` before calling `rested()`, because `rested()` would return at once on `pr_needs_you`. If the runner sets status asynchronously differently than expected, that wait is what to adjust.
- The card lists every conflicted file with no cap. A huge conflict makes a long card; the spec allows a list or a count.
- As the spec says, tickets already stuck with a merge in progress from before this change are not fixed.

## Plan check: handed to you

The plan can't be built as written. Its AC5 test hands `abortMerge` to `shipping({...})`, but the plan never changes `src/features/ship/index.ts`. `ShipSettings` has no such field, and `shipping()` passes only `gh`, `diff` and `maxPrRuns` to `createShipper`. So `tsc` fails with an excess-property error, and at runtime the fake that throws is never called. The rest of the plan matches the code and covers the other criteria.

- ✓ **AC1**: Step 1 adds a `!runsLeft(t)` branch in `updateBranch()`'s catch block that runs `abortMerge` (`git merge --abort`) and then sets `pr_needs_you`. The test "a conflict with no runs left: the lab undoes the merge, then waits for you" uses the `capped()` helper (`maxPrRuns: 1`, a comment run uses the only run, then main conflicts in `math.js`). It checks the status is `pr_needs_you`, that there is no MERGE_HEAD, that `git status` is clean, that HEAD is unchanged and that `math.js` has no markers. Today's code leaves the merge in progress, so this test fails without the change.
- ✓ **AC2**: The new note text is "Merging main conflicted in 1 file (`math.js`); the lab undid the merge, so the branch is as it was. The lab has started 1 runs ... so it waits for you." The same test checks it with regexes. Only one conflicted file is tested, not the spec's two (a.ts, b.ts), so the plural form of the list and count is not exercised.
- ✓ **AC3**: The new branch calls `note(...)` without `run: true` and enqueues nothing. The same test checks that `runs(s)` and `a.prompts.length` are unchanged and that `card.meta.run` is falsy.
- ✓ **AC4**: Test "after the lab undid a conflicted merge, your reply runs on a clean branch…": it adds a user item and calls `enqueue` the way `tickets/index.ts` does, waits for `pr_open`, and checks there is no "Conflict markers are left" error. It then polls and checks that the last prompt names `main` and `math.js`, that the last run card says "the agent resolves it", and that a merge commit was pushed. Without the change, the reply's run would commit the leftover merge, the next poll would find nothing to merge, and the prompt assertion would fail.
- ✗ **AC5**: The code path (catch around `abortMerge` with a 'could not undo … still in progress' note) and the test exist in the plan. But the test injects `abortMerge` through `shipping({ ..., abortMerge })`, and `shipping`/`ShipSettings` in `src/features/ship/index.ts` are not changed to accept and forward it. The test therefore fails to type-check, and at runtime the real `git merge --abort` runs, so the card says the merge was undone and the assertions fail.
- ✓ **AC6**: The with-runs-left path in `updateBranch()` stays unchanged (`return run(t, conflictPrompt(...))`). It is proved by the existing test "a conflict with main: the agent resolves the files…" and by the second half of the AC4 test, which checks for a run card with `meta.run` and a resolve prompt.
- ✓ **AC7**: `watch()` already returns early when the status isn't `pr_open`. The AC1 test polls a second time and checks that HEAD, MERGE_HEAD, the status, the run count and the prompt count are all unchanged.

### Problems

- The plan never changes `src/features/ship/index.ts`. `ShipSettings` has no `abortMerge` field, and `shipping = ({ gh, diff, pollMin, maxPrRuns }) => createShipper({ core, gh, diff, maxPrRuns })` drops every other field. The test's `shipping({ ..., abortMerge: opts.abortMerge })` is an excess-property error under `tsc` (`npm run check` fails). At runtime the injected fake is never used, so the AC5 test fails. Fix: add `abortMerge?` to `ShipSettings` and pass it through to `createShipper`.
- The new test helpers are written without types (`const merging = (s) => …`, `capped(opts)`). `tsconfig.json` has `strict: true` and includes `test`, so if they are written as shown, `tsc` fails with implicit-any errors. They need types like the existing `head`/`runs` helpers (`ReturnType<typeof setup>`, `Parameters<typeof setup>[0]`).
