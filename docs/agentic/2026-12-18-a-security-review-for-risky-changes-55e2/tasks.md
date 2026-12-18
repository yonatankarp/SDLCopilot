# Tasks: A security review for risky changes

Progress: 1 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Security patterns and prompts (pure) | done | 3ec2b23 | passed |
| 2 | General review reports security relevance | in progress | - | - |
| 3 | Security feature, wiring and integration tests | pending | - | - |
| 4 | Show security items in the UI | pending | - | - |

## Notes

### Item 1: Security patterns and prompts (pure)

I added the security patterns and prompts as pure code with their tests (item 1). `npm run check` and `node --test "test/features/security/*.test.ts"` both pass: 12 tests, none failing. I didn't commit, and I didn't touch the review feature or later items.

## Decided without you
- `securityMatches` takes the current file for line matches from both `diff --git` and `+++ b/` headers, so a `+++` path wins, as it does in `changedPaths`.
- The `<trigger>` block in `securityPrompt` lists each match as "matched `<pattern>` at <where>" and, when set, "the general reviewer flagged it: <reason>". It shows "- none" if there is neither.
- `validate` also treats a non-string `file` or `exploit` as missing, not just an empty string.
