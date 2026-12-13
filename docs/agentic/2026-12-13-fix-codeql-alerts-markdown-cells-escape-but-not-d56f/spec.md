# Spec: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace

| | |
|---|---|
| Ticket | `t-mxlucvs0-d56f` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
CodeQL's first scan of the repo found four open alerts on main. Two are real escaping bugs: a check command or approval request containing a backslash next to `|` (for example `grep a\|b`) breaks the markdown table in plan.md or approvals.md. One is a possible leak: an error response could carry a stack trace to the browser. The fourth is a false positive in a docs test. All four should be fixed or cleared so the Security tab starts out empty and stays useful.

## Requirements
R1. In plan.md's header table, the "Checks" cell escapes backslashes before it escapes `|`. Whatever the check command contains (backslashes, `|`, `\|`, trailing backslashes), the row keeps exactly two cells and the table renders as a table.
R2. The "Checks" cell turns newlines in the check command into spaces, the same way approvals.md does, so a multi-line command can't break the table.
R3. In approvals.md, the cell values (the request or Bash command, and the answers JSON) escape backslashes before they escape `|`, so every row keeps exactly four cells whatever the content. Newlines still become spaces and the 300-character limit still applies. Truncating at 300 characters must not leave a dangling escape that breaks the row.
R4. Text without backslashes renders exactly as it does today in both tables. "none" still shows when there is no check command.
R5. No HTTP error response ever includes a stack trace. This holds for deliberate HTTP errors (4xx and others), for unexpected errors (500), and for errors converted by the shared "turn a thrown error into an HTTP error" path.
R6. Error responses keep their current shape (`{ "error": "<message>" }`) and status codes. Deliberate HTTP errors keep their specific message.
R7. Unexpected (500) errors send the thrown error's message, never its stack. If the thrown value isn't an Error, or its message is empty, the response sends a generic message (for example "Internal error: see the server log") instead of a stringified value.
R8. Unexpected errors are still logged on the server in full, stack included, as they are today.
R9. The docs test that checks docs/guide/checks.md mentions `repo.maven.apache.org` keeps checking the same thing, but is rewritten so CodeQL no longer flags it as URL substring sanitisation. Rewriting is preferred over dismissing the alert in the UI, so the alert can't come back.
R10. After the change is merged to main and CodeQL runs again, none of the four alerts (`js/incomplete-sanitization` ×2, `js/stack-trace-exposure`, `js/incomplete-url-substring-sanitization`) is open, and the change adds no new code scanning alerts.

## Acceptance criteria
AC1. Given a plan whose check command is `grep a\|b src`, when plan.md is rendered, then the Checks row has exactly two cells (Checks and the command) and the table below it is unbroken.
AC2. Given check commands `a | b`, `a \ b`, `ends with \` and `x\\|y`, when plan.md is rendered, then each Checks row has exactly two cells.
AC3. Given a check command `npm test\nnpm run lint`, when plan.md is rendered, then the Checks cell is on a single line containing `npm test npm run lint`, and the row has two cells.
AC4. Given a plan with no check command, the Checks cell shows `none`. Given `npm test`, it shows `` `npm test` `` exactly as today.
AC5. Given an approval request for Bash with command `grep a\|b file`, when approvals.md is rendered, then that row has exactly four cells.
AC6. Given an approval request whose text is 299 characters followed by `\|`, when approvals.md is rendered, then the row still has exactly four cells.
AC7. Given an approval whose answers JSON contains a backslash and `|`, when approvals.md is rendered, then the row has exactly four cells.
AC8. Given a route throws `new HttpError(404, "No such ticket")`, then the response is 404 with body `{"error":"No such ticket"}`.
AC9. Given a route throws `new Error("git failed")`, then the response is 500 with body `{"error":"git failed"}`, the body contains no stack frames (no `at ` lines, no file paths from the stack), and the server log has the full error with its stack.
AC10. Given a route throws a non-Error value (for example a string or an object), or an Error with an empty message, then the response is 500 with the generic message and no stack or stringified object.
AC11. Given a handler wrapped by the shared thrown-error-to-HTTP-error helper throws `new Error("bad input")` with a 400 default, then the response is 400 with body `{"error":"bad input"}` and no stack.
AC12. The docs test still fails if docs/guide/checks.md stops mentioning `repo.maven.apache.org` or `VERIFY_ALLOWED_DOMAINS`, and still passes on the current docs.
AC13. After merge to main and a CodeQL run, the Security tab → Code scanning shows none of the four alerts open and no new alerts from this change.

## Non-goals
- Changing other tables or cells in the artifacts (title, state, models, intent tables) beyond the two flagged cells.
- Making backslash-heavy commands look perfect inside the code span. The requirement is that the table structure holds and the text stays readable.
- Changing error response shapes, status codes, or what is logged on the server.
- Adding or reconfiguring CodeQL queries or workflows.

## Open questions
None
