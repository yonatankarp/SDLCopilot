# Intent: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace

| | |
|---|---|
| Ticket | `t-mxlucvs0-d56f` |
| Created | 2026-12-13 12:50:06 UTC |
| Branch | `agent/fix-codeql-alerts-markdown-cells-escape-but-not-d56f` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

CodeQL's first scan reported:
- `js/incomplete-sanitization` in `src/features/gates/index.ts:167` (the check command in plan.md's table) and `src/features/artifacts/artifacts.ts:51` (approvals.md's table cell): `|` is escaped, a backslash isn't, so a command with `\|` breaks the table.
- `js/stack-trace-exposure` at `src/core/http.ts:34`: a response body may carry a stack trace to the browser.
- `js/incomplete-url-substring-sanitization` in `test/docs/docs.test.ts:85`: a false positive (a test checks the docs mention a domain).

## What should happen

The two tables escape backslashes before `|`. Error responses send a message, never a stack. The test alert is dismissed as a false positive (or the test rewritten so it isn't flagged). The code scanning alerts on main are closed.

## Steps to reproduce

Open the repo's Security tab, Code scanning.

## How often

Always

## Constraints

Error responses keep a useful message for the page.

From GitHub issue yonatankarp/SDLCopilot#61: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace
https://github.com/yonatankarp/SDLCopilot/issues/61
