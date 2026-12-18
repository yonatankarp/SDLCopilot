# Tasks: A security review for risky changes

Progress: 4 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Security patterns and prompts (pure) | done | 3ec2b23 | passed |
| 2 | General review reports security relevance | done | 22d4638 | passed |
| 3 | Security feature, wiring and integration tests | done | 543de17 | passed |
| 4 | Show security items in the UI | done | 6a2973c | passed |

## Notes

### Item 1: Security patterns and prompts (pure)

I added the security patterns and prompts as pure code with their tests (item 1). `npm run check` and `node --test "test/features/security/*.test.ts"` both pass: 12 tests, none failing. I didn't commit, and I didn't touch the review feature or later items.

## Decided without you
- `securityMatches` takes the current file for line matches from both `diff --git` and `+++ b/` headers, so a `+++` path wins, as it does in `changedPaths`.
- The `<trigger>` block in `securityPrompt` lists each match as "matched `<pattern>` at <where>" and, when set, "the general reviewer flagged it: <reason>". It shows "- none" if there is neither.
- `validate` also treats a non-string `file` or `exploit` as missing, not just an empty string.

### Item 2: General review reports security relevance

The general review now reports whether a change is security-relevant, and its fix loop keeps the security round count. `npm run check` passes. The review tests pass: 17 run, none failing. I didn't commit, and I didn't touch the security feature or later items.

## Decided without you
- `keep` is typed to return `Record<string, number>`. The inferred type didn't fit the job's counters type.
- I added `REVIEW_SCHEMA` to the test file's imports.

### Item 3: Security feature, wiring and integration tests

That notification is about my first test run, the one that hung on the old version of the cancel test. The system stopped it at its time limit. I replaced that test and re-ran the file: all 16 tests pass and `tsc` is clean, so I'm not restarting the old command.

### Item 4: Show security items in the UI

Item 4 is done: the drawer now shows security review items. I didn't run `npm run check && npm test`, as you said the server would. I also didn't try the UI in a browser.

## Decided without you
- I also registered a drawer status line for `security_reviewing` using `activityNow("Security review")`, as `review.js` does for `reviewing`. The plan didn't list it, but without it the running status would have no activity text. I did not add a custom screen for `security_failed`.
- The security item reuses the review item's CSS classes (`item review pass/fail`) instead of adding a new stylesheet.
