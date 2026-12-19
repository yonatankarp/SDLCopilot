# Review: Risky changes wait for a human before auto-merge

| | |
|---|---|
| Ticket | `t-mxufp2rf-754a` |
| Rounds | 1 |

## Round 1: passed

2026-12-19 15:52:13 UTC · strong (high), opus

The change does what the spec and plan ask. A new `risky.ts` module and a risk check in `watch()` hold risky PRs in `pr_held` with one note per head commit. The new `mergeHeld` action re-checks the head commit and CI before it merges, records the base CI watch and never looks at the base CI pause. The docs, the e2e fake gh and all the tests the plan names are in place. I found no blocking problems, only small suggestions about edge-case labels.

### Acceptance criteria

- ✓ **AC1**: ship.ts watch(): the risk branch writes held_sha and held_files, adds the note once per sha and sets pr_held. Test 'risky: a PR changing a default risky file waits at Ready to merge with one note' polls 3 times and checks: no merge, status pr_held, Needs you / Ready to merge in lab.statuses, 1 held note naming the file, heldOf files.
- ✓ **AC2**: Test 'risky: sandbox.ts and runner.ts are each held by default' loops over both files with separate setups.
- ✓ **AC3**: Test 'risky: a docs-only PR merges as before'.
- ✓ **AC4**: parseRiskyPaths("") gives []. riskOf returns null with no gh call. The test 'RISKY_PATHS="" turns the hold off' checks the merge happens and no files call is made.
- ✓ **AC5**: Test 'risky: custom globs replace the defaults' covers docs/guide/a.md (held), src/x/secret-store.ts (held) and permissions.ts (merged).
- ✓ **AC6**: riskyFiles matches on previous. Test 'a rename away from a risky path is held' uses previous_filename.
- ✓ **AC7**: riskOf uses the gh API's pulls/N/files list. Test 'only the PR's own files count' merges main (which changed permissions.ts) into the branch, then sees the PR merged.
- ✓ **AC8**: watch() adds one risky-unknown note per sha and returns. Test 'unreadable files never merge; a later good read does' covers a failed call over 2 polls (1 note), an incomplete list via override (no merge), then a good read (merged).
- ✓ **AC9**: still() and poll() include pr_held. Test 'a held PR still runs comment fixes...' checks the run, pr_held again on the new head, no merge, 2 held notes with different shas, and that the run cap leads to pr_needs_you.
- ✓ **AC10**: Test 'reverting the risky file lets it auto-merge'.
- ✓ **AC11**: mergeHeld calls merge with --match-head-commit, adds the 'You approved' note with by: you, then runs recordMerge and closed. The test checks the merge args, the note, the watchRows row, status merged and that the worktree is gone.
- ✓ **AC12**: mergeHeld refuses with 409 when headRefOid != heldSha. Test 'Merge refuses when the head moved since the hold' pushes a commit and checks 409 'changed since it was held' and no merge.
- ✓ **AC13**: heldOf returns pausedBy, mergeHeld skips pausedBy, and ship.js shows the pause. Test 'base CI paused...' checks pausedBy is t-red and that the merge happens.
- ✓ **AC14**: The early clean-up in watch() now covers pr_held. The test checks both the MERGED and CLOSED branches.
- ✓ **AC15**: mergeHeld refuses with 409 unless the status is pr_held with a prUrl, and also refuses a draft. The test covers an unheld open PR, an unheld draft, a held draft and no PR, with no merge each time.
- ✓ **AC16**: index.ts prLine shows 'waits for you when green' when p.risky is set. The board-line test checks the risky line and that the non-risky line still says 'merges when green'.
- ✓ **AC17**: configuration.md has a RISKY_PATHS row with the default and the syntax. shipping.md has a 'Risky changes wait for you' section. docs.test.ts lists RISKY_PATHS.

### Planned tests

- ✓ **risky: a PR changing a default risky file waits at Ready to merge with one note**: ship.test.ts
- ✓ **risky: sandbox.ts and runner.ts are each held by default**: ship.test.ts
- ✓ **risky: a docs-only PR merges as before**: ship.test.ts
- ✓ **risky: RISKY_PATHS="" turns the hold off**: ship.test.ts, also checks that no files call is made
- ✓ **risky: custom globs replace the defaults**: ship.test.ts
- ✓ **risky: a rename away from a risky path is held**: ship.test.ts
- ✓ **risky: only the PR's own files count, not files from merging the base**: ship.test.ts
- ✓ **risky: unreadable files never merge; a later good read does**: ship.test.ts, including the changedFiles override case
- ✓ **risky: a held PR still runs comment fixes and is held again on its new green head**: ship.test.ts
- ✓ **risky: reverting the risky file lets it auto-merge**: ship.test.ts
- ✓ **risky: Merge merges the held head with a human note, watches base CI, ends Merged**: ship.test.ts
- ✓ **risky: Merge refuses when the head moved since the hold**: ship.test.ts
- ✓ **risky: base CI paused: the held ticket shows it and Merge still merges**: ship.test.ts
- ✓ **risky: a held PR merged or closed on GitHub is cleaned up**: ship.test.ts, both branches
- ✓ **risky: Merge is refused for an unheld open PR, a draft, and no PR**: ship.test.ts
- ✓ **risky: the board line says it waits for you instead of merges when green**: ship.test.ts
- ✓ **parseRiskyPaths: unset gives defaults, empty gives none, trims**: test/features/ship/risky.test.ts
- ✓ **globRegExp: ** spans folders, * stays in one, ? one char, dots escaped**: test/features/ship/risky.test.ts
- ✓ **riskyFiles matches previous paths**: test/features/ship/risky.test.ts
- ✓ **heldLine lists 3 and counts the rest**: test/features/ship/risky.test.ts
- ✓ **test/docs/docs.test.ts lists RISKY_PATHS**: docs.test.ts variable list
- ✓ **test/e2e/serve.ts fake gh answers the files call**: serve.ts returns "" for api …/pulls/N/files; its pr view has no changedFiles, so the completeness check passes

### Suggestions

- **A ticket can stay at "Ready to merge" after its PR is no longer risky** (`src/features/ship/ship.ts`): When a held PR's new head no longer touches a risky file, watch() goes on to the normal merge path but never sets the status back to pr_open. If the merge doesn't happen on that poll (CI pending, base CI paused, not mergeable), the ticket still shows "Ready to merge" with a Merge button. That button is then refused because heldSha no longer matches the head. The same happens when someone pushes to a held PR on GitHub while CI is pending. Fix: when `risk` has files but none match and the status is pr_held, call setStatus(t.id, "pr_open").
- **riskOf sits between watch()'s doc comment and watch()** (`src/features/ship/ship.ts`): The new `riskOf` function was inserted right after the JSDoc block that describes `watch`. Editors and readers now attach that comment to riskOf. Move riskOf above the comment, or give it its own comment.
- **When the file check fails, the board line still says "merges when green"** (`src/features/ship/index.ts`): If the files call fails, `risky` is set to NULL, so prLine falls back to "merges when green", even though the lab won't merge until it can read the files (R7). A neutral line in that case would be more accurate. The spec doesn't require it.
