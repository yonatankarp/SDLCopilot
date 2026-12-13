# Plan: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace

| | |
|---|---|
| Ticket | `t-mxlucvs0-d56f` |
| State | approved |
| Checks | `npm test` |
| Versions | 1 |

## Plan

## Goal
Close the four CodeQL alerts. Add one shared markdown table-cell escaper that escapes backslashes first, then `|`, and turns newlines into spaces, and use it in plan.md's Checks cell and approvals.md's cells. Send error responses through one helper that only ever sends a message, never a stack and never a stringified value. Rewrite the docs test line so it no longer looks like URL sanitisation.

## Changes

1. **`src/core/markdown.ts`**: add an exported function:
   ```ts
   /** Text for a markdown table cell: newlines become spaces, then backslashes and then `|` are escaped, so the text can't split the row. */
   export const tableCell = (s: string): string =>
     s.replace(/\r\n|\r|\n/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
   ```
   The order matters: backslashes are escaped before `|`.

2. **`src/features/gates/index.ts`**, `renderDoc`:
   - Import `tableCell` alongside `when` from `../../core/markdown.ts`.
   - Change the Checks line to:
     `` out.push(`| Checks | ${command ? `\`${tableCell(command)}\`` : "none"} |`); ``
   - Nothing else changes.

3. **`src/features/artifacts/artifacts.ts`**, `renderApprovals`:
   - Import `tableCell` alongside `when`.
   - Replace the local `cell` with `const cell = (s: string) => tableCell(s.slice(0, 300));`. Truncating before escaping means the cut can never land inside an escape.
   - Rows are built exactly as today.

4. **`src/core/http.ts`**:
   - Add `export const INTERNAL_ERROR = "Internal error: see the server log";`
   - Add `export function errorBody(err: unknown): { error: string }`. It returns `{ error: err.message }` when `err instanceof Error && err.message` is non-empty (this includes `HttpError`). Otherwise it returns `{ error: INTERNAL_ERROR }`. It never reads `.stack` and never calls `String(err)`.
   - Add `export function sendError(res: http.ServerResponse, err: unknown): void`:
     - `status = err instanceof HttpError ? err.status : 500`
     - if `status === 500`, call `console.error(err)` (the full error with its stack, same as today)
     - if `!res.headersSent`, call `send(res, status, errorBody(err))`
   - In `or()`, change the catch to `throw e instanceof HttpError ? e : new HttpError(status, errorBody(e).error);` so a thrown non-Error no longer gives an `undefined` message.
   - The `import type http` stays as a type import (`http.ServerResponse` is type-only).

5. **`src/app.ts`**:
   - In the server's catch block, replace the three lines with `sendError(res, err);`.
   - Import `sendError` from `./core/http.ts`. Drop `HttpError` from that import if nothing else in app.ts uses it.

6. **`test/docs/docs.test.ts`**, line 85: replace it with
   ```ts
   // Built, not a literal: CodeQL reads `includes("<host>")` as URL sanitisation (js/incomplete-url-substring-sanitization).
   const maven = ["repo", "maven", "apache", "org"].join(".");
   assert.ok(checks.includes("VERIFY_ALLOWED_DOMAINS") && checks.includes(maven));
   ```
   This uses the same trick the file already uses on line 91.

7. **New `test/core/markdown.test.ts`**, test `"tableCell escapes backslashes before pipes and flattens newlines"`:
   - `tableCell("a|b")` → `a\|b`
   - `tableCell("a\\|b")` (source text `a\|b`) → `a\\\|b`
   - `tableCell("end\\")` → `end\\\\` (the source text `end\` becomes `end\\`)
   - `tableCell("x\ny\r\nz")` → `x y z`
   - `tableCell("npm test")` → `npm test`
   - A helper `cellCount = (row: string) => row.replace(/\\./g, "").split("|").length - 2`, which follows GFM's rule that a backslash plus any character is one escaped pair. `cellCount(`| ${tableCell(s)} |`) === 1` for each of `a|b`, `a\b`, `end\`, `x\\|y`, `a\|b`.

8. **New `test/features/gates/render-doc.test.ts`**:
   - Build a minimal ticket `{ id: "t-1", title: "T" } as Ticket` and a plan item `{ id: "p1", ticketId: "t-1", kind: "plan", text: "## Goal\nx", meta: { state: "approved", checkCommand }, ts: 0 } as Item`.
   - Helper `checksRow(md)` returns the line that starts with `| Checks |`. Use the same `cellCount` helper as above.
   - Tests:
     - `"a check command with \\| keeps the Checks row to two cells"`: command `grep a\|b src` gives exactly `` | Checks | `grep a\\\|b src` | ``, cellCount 2, and the `| Versions | 1 |` line is still present (the table is unbroken).
     - `"pipes, backslashes and trailing backslashes keep two cells"`: for each of `a | b`, `a \ b`, `ends with \`, `x\\|y`, cellCount is 2.
     - `"a multi-line check command stays on one line"`: `npm test\nnpm run lint` gives exactly `` | Checks | `npm test npm run lint` | ``.
     - `"no command shows none; a plain command is unchanged"`: `""` gives `| Checks | none |`, and `npm test` gives `` | Checks | `npm test` | ``.

9. **New `test/features/artifacts/approvals.test.ts`** (calls `renderApprovals` directly, with the same minimal-ticket style plus `title`):
   - Request items look like `{ kind: "request", text, meta: { tool, input, state, answers? }, ts: 0 }`. Helper `rows(md)` returns the lines after the `|---|---|---|---|` separator. Same `cellCount` helper.
   - Tests:
     - `"a Bash command with \\| keeps four cells"`: command `grep a\|b file` gives cellCount 4, and the row contains `` `grep a\\\|b file` ``.
     - `"truncating at 300 characters can't leave a dangling escape"`: a non-Bash request whose text is `"x".repeat(299) + "\\|"` gives cellCount 4, and the request cell holds at most 301 characters between the backticks (299 x's plus the escaped `\\`).
     - `"answers with backslashes and pipes keep four cells"`: `answers: { q: "a\\|b" }` gives cellCount 4.
     - `"plain commands render as before"`: `npm install`, denied, gives a row containing `` | Bash | `npm install` | denied | ``.

10. **New `test/core/http.test.ts`**:
    - Fake response: `{ headersSent: false, status: 0, body: "", writeHead(s) { this.status = s }, end(b) { this.body = b } }` cast to `http.ServerResponse`.
    - Each test captures `console.error` and restores it in `finally`.
    - Tests:
      - `"an HttpError sends its status and message"`: `new HttpError(404, "No such ticket")` gives status 404, body `{"error":"No such ticket"}`, and nothing logged.
      - `"an unexpected Error sends its message, never its stack, and logs it in full"`: `new Error("git failed")` gives status 500 and body exactly `{"error":"git failed"}`. The body doesn't match `/\bat |\.ts:/`. The logged first argument `=== err`, and its `.stack` matches `/\n\s+at /`.
      - `"a non-Error or an empty message sends the generic message"`: for `"boom"`, `{ secret: 1 }` and `new Error("")`, status is 500 and body is `{"error":"Internal error: see the server log"}`. The body doesn't contain `boom` or `secret`.
      - `"or() turns a thrown Error into its status with the message only"`: `await or(400, () => { throw new Error("bad input") })` rejects with an `HttpError` with status 400 and message `bad input`. Passing that error to `sendError` gives status 400, body `{"error":"bad input"}`.
      - `"nothing is sent when headers are already out"`: with `headersSent: true`, `writeHead` and `end` are not called.

## Verification
- Run `npm test` (node --test over `test/**/*.test.ts`). The existing artifacts test (lines 56 and 69–70) still passes unchanged, which proves R4 for both tables.
- AC1: render-doc test "a check command with \| keeps the Checks row to two cells".
- AC2: render-doc test "pipes, backslashes and trailing backslashes keep two cells", plus the markdown.test cellCount cases.
- AC3: render-doc test "a multi-line check command stays on one line".
- AC4: render-doc test "no command shows none; a plain command is unchanged", plus the existing artifacts test at line 56.
- AC5: approvals test "a Bash command with \| keeps four cells".
- AC6: approvals test "truncating at 300 characters can't leave a dangling escape".
- AC7: approvals test "answers with backslashes and pipes keep four cells".
- AC8: http test "an HttpError sends its status and message".
- AC9: http test "an unexpected Error sends its message, never its stack, and logs it in full".
- AC10: http test "a non-Error or an empty message sends the generic message".
- AC11: http test "or() turns a thrown Error into its status with the message only".
- AC12: the docs test still passes on the current docs. By reading the code: deleting either string from docs/guide/checks.md makes the `assert.ok` fail.
- AC13 is manual, after merge: Security tab → Code scanning on main shows the four alerts closed and none new from this change.

## Risks and open questions
- AC13 can only be confirmed after merge, once CodeQL reruns. If the `js/stack-trace-exposure` query still traces `err` through `.message` to `send`, it's a false positive (a message isn't a stack): dismiss it in the UI with that reason.
- `tsc` (`npm run check`) isn't in the check command: I couldn't confirm `node_modules/.bin/tsc` exists in the sandbox. Running it locally is worthwhile, since the new tests cast partial objects to `Ticket`, `Item` and `ServerResponse` with `as unknown as`.
- `or()` now gives the generic message for thrown non-Error values. Before, these gave an empty or `undefined` message. That's a small, intended change.
- Backticks inside a command can still end the code span early. This is out of scope per the spec's non-goals.

## Plan check: handed to you

The plan can be built as is. The code it names matches what it assumes, `npm test` runs the new tests, and AC1–AC12 each have a named test (AC12 is checked by reading the code). AC13 can only be checked by hand after merge. Three problems, none blocking: cutting approval text before escaping changes today's output for long text with pipes (R3/R4); no test proves app.ts is wired to `sendError`; and the stack-trace alert falls back to a UI dismissal if CodeQL still flags it.

- ✓ **AC1**: Step 1 adds `tableCell` and step 2 uses it in `renderDoc`'s Checks line. The render-doc test "a check command with \| keeps the Checks row to two cells" checks the exact row `` | Checks | `grep a\\\|b src` | ``, a cell count of 2, and that the `| Versions | 1 |` line is still there.
- ✓ **AC2**: The render-doc test "pipes, backslashes and trailing backslashes keep two cells" covers `a | b`, `a \ b`, `ends with \` and `x\\|y`, and markdown.test.ts has cell-count cases for the same strings. The current code fails for `x\\|y` under the backslash-pair rule.
- ✓ **AC3**: `tableCell` turns newlines into spaces. The render-doc test "a multi-line check command stays on one line" checks the exact row `` | Checks | `npm test npm run lint` | ``.
- ✓ **AC4**: The render-doc test "no command shows none; a plain command is unchanged" covers both cases, and the existing artifacts.test.ts assertion at line 56 still passes.
- ✓ **AC5**: Step 3 sends approval cells through `tableCell`. The approvals test "a Bash command with \| keeps four cells" checks a cell count of 4 and the escaped text.
- ✓ **AC6**: Step 3 cuts at 300 characters before escaping. The approvals test "truncating at 300 characters can't leave a dangling escape" uses 299 x's followed by `\|` and checks a cell count of 4.
- ✓ **AC7**: The answers JSON goes through the same `cell`/`tableCell`. The approvals test "answers with backslashes and pipes keep four cells" covers it.
- ✓ **AC8**: Step 4 adds `sendError` and `errorBody`, and step 5 uses `sendError` in app.ts. The http test "an HttpError sends its status and message" checks 404, the exact body, and that nothing is logged.
- ✓ **AC9**: The http test "an unexpected Error sends its message, never its stack, and logs it in full" checks status 500, the exact body, no `at ` lines or `.ts:` paths, and that the logged error is the same object with its stack. It calls `sendError` directly; no route test checks the app.ts wiring (see problems).
- ✓ **AC10**: `errorBody` returns the generic message for non-Error values and empty messages. The http test "a non-Error or an empty message sends the generic message" covers a string, an object and `new Error("")`. It calls `sendError` directly, so it would still pass if app.ts were left unchanged.
- ✓ **AC11**: Step 4 changes `or()` to build its message with `errorBody`. The http test "or() turns a thrown Error into its status with the message only" checks the HttpError is 400 with message `bad input`, and that `sendError` then sends 400 with body `{"error":"bad input"}`.
- ✓ **AC12**: Step 6 builds the host name with `join`, as line 91 already does, and keeps both checks in the `assert.ok`. The existing docs test still runs it. That it fails when either string is removed is checked by reading the code, not by a test.
- ✗ **AC13**: This can only be checked after merge, by looking at the Security tab once CodeQL has run on main. The plan names that manual check but no automated one. If CodeQL still flags the stack-trace alert, the plan dismisses it in the UI instead of fixing it.

### Problems

- R3/R4: step 3 cuts approval text at 300 characters before escaping (`tableCell(s.slice(0, 300))`), while today's code escapes and then cuts. For text over 300 characters that has `|` but no backslashes, the cell gets longer than today (up to 300 source characters plus one per escaped pipe). That breaks R4's "renders exactly as it does today", and it reads "the 300-character limit still applies" as a limit on the input rather than on the cell. Escaping, cutting at 300, and then dropping a trailing unpaired backslash would keep today's output and still meet R3. No test covers either behaviour.
- AC9/AC10: the new tests call `sendError`/`errorBody` directly. No test makes a route throw through the server in app.ts, so if step 5 (wiring app.ts's catch block to `sendError`) were skipped or got wrong, every listed test would still pass while a route throwing a string still sent `String(err)`. A test in test/core/app.test.ts with a route that throws a non-Error value would close this.
- R10/AC13: if `js/stack-trace-exposure` still fires after the change, the plan dismisses it in the UI. The spec prefers rewriting code over dismissing alerts, so that alert could be closed by dismissal instead of by a fix.
