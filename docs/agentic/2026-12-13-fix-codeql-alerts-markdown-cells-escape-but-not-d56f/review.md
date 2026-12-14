# Review: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace

| | |
|---|---|
| Ticket | `t-mxlucvs0-d56f` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:10:18 UTC · strong (high), opus

The change does what the spec and plan ask, and I found nothing that blocks it. There is now one shared table-cell escaper, `tableCell` in src/core/markdown.ts. It turns newlines into spaces, then escapes backslashes, then escapes `|`. plan.md's Checks cell and approvals.md's cells both use it, and approvals.md cuts to 300 characters before escaping. Error responses now all go through `sendError`/`errorBody`, which send only the message, or a generic one when there's no usable message, and still log 500s in full. The docs test now builds the hostname instead of writing it out. Every test the plan names is there and checks what the plan says. AC13 can only be confirmed after merge.

### Acceptance criteria

- ✓ **AC1**: src/features/gates/index.ts renderDoc uses `tableCell(command)`. test/features/gates/render-doc.test.ts "a check command with \\| keeps the Checks row to two cells" checks the exact row, a cell count of 2, and that `| Versions | 1 |` is still there.
- ✓ **AC2**: render-doc.test.ts "pipes, backslashes and trailing backslashes keep two cells" covers `a | b`, `a \ b`, `ends with \` and `x\\|y`. test/core/markdown.test.ts runs the same cell-count check on each.
- ✓ **AC3**: tableCell turns \r\n, \r and \n into spaces. render-doc.test.ts "a multi-line check command stays on one line" checks for exactly ``| Checks | `npm test npm run lint` |``.
- ✓ **AC4**: renderDoc still shows "none" when there is no command. render-doc.test.ts "no command shows none; a plain command is unchanged" checks this. The existing artifacts test is untouched.
- ✓ **AC5**: artifacts.ts renderApprovals: `cell = (s) => tableCell(s.slice(0, 300))`. test/features/artifacts/approvals.test.ts "a Bash command with \\| keeps four cells" checks a count of 4 and the escaped code span.
- ✓ **AC6**: The cut happens before escaping, so 299 x's plus `\` becomes 299 x's plus `\\`. approvals.test.ts "truncating at 300 characters can't leave a dangling escape" checks 4 cells and at most 301 characters inside the code span.
- ✓ **AC7**: The answers JSON goes through the same `cell` function. approvals.test.ts "answers with backslashes and pipes keep four cells".
- ✓ **AC8**: src/core/http.ts sendError uses HttpError.status and errorBody returns its message. test/core/http.test.ts "an HttpError sends its status and message" also checks that nothing is logged.
- ✓ **AC9**: sendError calls console.error(err) on 500s and sends only errorBody(err). http.test.ts "an unexpected Error sends its message, never its stack, and logs it in full" checks the exact body, that it doesn't match /\bat |\.ts:/, that `logged[0][0] === err`, and that the stack has `at` frames. app.ts now calls sendError.
- ✓ **AC10**: errorBody returns INTERNAL_ERROR unless the value is an Error with a non-empty message. http.test.ts "a non-Error or an empty message sends the generic message" covers "boom", { secret: 1 } and new Error("").
- ✓ **AC11**: In or(), the catch now uses `new HttpError(status, errorBody(e).error)`. http.test.ts "or() turns a thrown Error into its status with the message only" checks the HttpError (400, "bad input") and the body sendError sends.
- ✓ **AC12**: test/docs/docs.test.ts builds `maven` with join(".") and still asserts that the doc includes both VERIFY_ALLOWED_DOMAINS and the Maven host, so deleting either one from the doc makes the test fail.
- ✓ **AC13**: The code fixes all four flagged spots: the two escaping cells, the stack-trace path in app.ts and http.ts, and the docs test literal. The plan treats the Security tab check as a manual step after merge, and it can't be checked before then.

### Planned tests

- ✓ **test/core/markdown.test.ts: tableCell escapes backslashes before pipes and flattens newlines**: All five expected outputs from the plan are asserted, and cellCount is checked for a|b, a\b, end\, x\\|y and a\|b.
- ✓ **render-doc.test.ts: a check command with \| keeps the Checks row to two cells**: test/features/gates/render-doc.test.ts checks the exact row, a count of 2 and the Versions line.
- ✓ **render-doc.test.ts: pipes, backslashes and trailing backslashes keep two cells**: Loops over all four commands the plan lists.
- ✓ **render-doc.test.ts: a multi-line check command stays on one line**: Asserts the exact row.
- ✓ **render-doc.test.ts: no command shows none; a plain command is unchanged**: Asserts both exact rows.
- ✓ **approvals.test.ts: a Bash command with \| keeps four cells**: Checks a count of 4 and the escaped command in the row.
- ✓ **approvals.test.ts: truncating at 300 characters can't leave a dangling escape**: Uses a non-Bash (Read) request and checks a count of 4 and at most 301 characters inside the code span.
- ✓ **approvals.test.ts: answers with backslashes and pipes keep four cells**: answers { q: "a\\|b" } gives a count of 4.
- ✓ **approvals.test.ts: plain commands render as before**: Checks that the row contains ``| Bash | `npm install` | denied |``.
- ✓ **http.test.ts: an HttpError sends its status and message**: Checks status 404, the exact body and that nothing is logged.
- ✓ **http.test.ts: an unexpected Error sends its message, never its stack, and logs it in full**: Checks status 500, the exact body, the no-stack regex, that the logged error is the same object, and that the stack has frames.
- ✓ **http.test.ts: a non-Error or an empty message sends the generic message**: Covers all three values and checks that the body contains neither boom nor secret.
- ✓ **http.test.ts: or() turns a thrown Error into its status with the message only**: Checks that or() rejects with HttpError(400, "bad input") and that sendError then sends status 400 with body {"error":"bad input"}.
- ✓ **http.test.ts: nothing is sent when headers are already out**: With headersSent true, a call counter shows writeHead and end are never called.
- ✓ **test/docs/docs.test.ts line 85 rewrite**: Matches the plan word for word, including the comment and the join(".") construction.

No findings.
