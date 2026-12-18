# Plan: A security review for risky changes

| | |
|---|---|
| Ticket | `t-mxsv69sb-55e2` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Add a `security` feature. It runs a security-only review as its own after-build step, after the general review passes and before artifacts and ship. It runs when the change matches a security pattern list or when the general reviewer flags the change. It has its own schema, follow-ups and round limit. It fails closed. A finding blocks only if it names an existing file, a positive line number and an exploit scenario, and the lab checks those three things itself.

## Changes

### 1. `src/features/security/patterns.ts` (new)
- `export const SECURITY_PATTERNS: RegExp[]`, in this order:
  1. `/permission|sandbox|allowedTools|canUseTool|allowedDomains|disallowedTools/i` (permissions, tool access, sandbox)
  2. `/child_process|\bspawn(Sync)?\(|\bexec(File)?(Sync)?\(|shell:\s*true|\bBash\b/` (shell and processes)
  3. `/\bpath\.(join|resolve|relative|normalize)\(|realpath|relativeInside|\.\.\//` (file paths)
  4. `/\b(auth|token|secret|password|credential|api[_-]?key)/i` (auth and secrets)
  5. `/\bfetch\(|\bhttps?\.(request|get)\(|\bnet\.(connect|createServer)|WebSocket|\bcurl\b|\bwget\b/` (network)
- `export interface PatternMatch { pattern: string; where: string }`
- `export function changedPaths(diff: string): string[]`: for each `diff --git a/X b/Y` line it takes `Y`. If a `+++ b/P` line comes later, `P` wins. Duplicates are removed and order is kept.
- `export function securityMatches(diff: string, patterns: RegExp[]): PatternMatch[]`:
  - Each path from `changedPaths` that matches a pattern gives `{ pattern: re.source, where: "path " + p }`.
  - Each diff line that starts with `+` or `-` but not `+++ ` or `--- `, and matches a pattern, gives `{ pattern: re.source, where: \`${currentFile}: ${line.slice(0, 120)}\` }`. `currentFile` is the most recent path seen.
  - For each match, use the first pattern that matches. Stop after 10 matches.
- `export function parsePatterns(env: string | undefined): RegExp[]`:
  - `undefined` gives `SECURITY_PATTERNS`.
  - Anything else is split on `,`, trimmed, empty pieces dropped, then mapped to `new RegExp(p)`. So `""` gives `[]`.

### 2. `src/features/security/prompts.ts` (new)
- Types:
  - `SecurityFinding { severity: "blocking"|"suggestion"; file: string; line: number; title: string; exploit: string; fix: string; downgraded?: string }`
  - `SecurityFollowUp`: same shape as review's `FollowUp`.
  - `SecurityOutput { summary: string; findings: SecurityFinding[]; followUps?: SecurityFollowUp[]; previous?: FollowedUp[] }`. Import `FollowedUp` and `followUp` from `../review/prompts.ts`.
  - `Trigger { matches: PatternMatch[]; flag: string }`. `flag` is the reviewer's reason, or `""`.
- `SECURITY_SCHEMA`:
  - Top-level `{ summary, findings, followUps }`, all required, `additionalProperties: false`.
  - Each finding has `severity` (enum), `file`, `line` (integer; "0 if no single line"), `title`, `exploit` ("who or what input triggers it, the path to the weak code, and the impact; empty if you can't say how it is exploited"), and `fix`. All are required.
  - `followUps` is the same as `REVIEW_SCHEMA.followUps`.
- `securityPrompt(h: Handoff, diff: string, trigger: Trigger, prev?: { findings: SecurityFinding[] }): string`:
  - Says it is reviewing a change for security only. It did not write the change and can't change anything.
  - Lists what to look for (spec R9): tool or permission escalation for an agent, sandbox escape, command or argument injection, path traversal or writes outside allowed directories, auth bypass or secret leakage, network access beyond what is allowed.
  - Tells it to read unchanged code to judge whether something is reachable.
  - Tells it not to report spec conformance, style or general bugs, and says "no findings is a fine answer".
  - Says a finding blocks only with an existing file, a line and a concrete exploit scenario. Otherwise it is a suggestion.
  - Includes `<trigger>` (each match's `where`, and the flag), `<spec>` or `<request>` (as in reviewPrompt), and `<diff>`.
  - With `prev`, adds a `<previous-findings>` block with the same follow-up instructions as review's `previousBlock`.
- `export function validate(f: SecurityFinding, exists: (file: string) => boolean): SecurityFinding`:
  - If `f.severity` is not `"blocking"`, return `{...f}`.
  - Otherwise return `{...f, severity: "suggestion", downgraded: reason}` for the first of these that fails:
    - `!f.file.trim() || !exists(f.file)` → `"marked blocking, but the file isn't in the repository"`
    - `!Number.isInteger(f.line) || f.line < 1` → `"marked blocking without a line number"`
    - `!f.exploit.trim()` → `"marked blocking without an exploit scenario"`
  - If all pass, return `{...f}`.
- `export function judgeSecurity(out: SecurityOutput, exists, prev?: SecurityFinding[]): SecurityOutput`:
  - Validate every new finding.
  - Run review's `followUp(prev ?? [], out.followUps, [])`. It needs `Finding` objects, so map each prev finding to `{severity, file, title, detail: exploit, row: undefined}`, then map carried findings back to the original prev `SecurityFinding` by title, with the severity followUp returned.
  - Findings are the new ones whose titles aren't carried, followed by the carried ones.
  - Returns `{ summary, findings, previous }`.
- `securityFixPrompt(findings: SecurityFinding[]): string`:
  - Lists `N. title (file:line)`, then `Exploit: …`, then `Fix: …`.
  - Then gives the same instructions as `reviewFixPrompt` (dispute in the summary instead of changing code, a new test goes in a new file, `## Needs you`).
- `renderSecurity(r: SecurityOutput, trigger: Trigger): string`:
  - Summary, then `### Trigger` (one bullet per match `where`, plus `- reviewer: <flag>` when set).
  - Then `### Previous round`, with the same lines as renderReview.
  - Then `### Blocking` and `### Suggestions`. Each finding is `- **title** (\`file:line\`): exploit — Fix: fix`, plus ` _(downgraded: reason)_` when downgraded.
  - With no findings, it says "No findings.".

### 3. `src/features/review/prompts.ts`
- Add `security?: { relevant: boolean; reason: string }` to `ReviewOutput`.
- Add `security` to `REVIEW_SCHEMA.properties` as an object `{relevant: boolean, reason: string ("one line")}`, both required, `additionalProperties: false`. Add `"security"` to the top-level `required` list.
- In `reviewPrompt`, add one sentence after the Blocking paragraph: "Also say whether the change is security-relevant (it touches permissions, the sandbox, shell commands, file paths, auth, secrets or network access), with a one-line reason: a separate security review then reads it." Keep the "security problem" blocking clause as it is.
- `judge` passes `security` through unchanged.

### 4. `src/features/review/index.ts`
- In `reviewed`:
  - Compute `const security = out.security && typeof out.security.relevant === "boolean" ? { relevant: out.security.relevant, reason: String(out.security.reason ?? "") } : { relevant: false, reason: "" }`.
  - Store it in the review item's meta as `security`.
- Counters: keep `securityRound` and drop everything else, as today.
  - Add a helper `const keep = (c: Record<string, number>) => (c.securityRound !== undefined ? { securityRound: c.securityRound } : {})`.
  - The review enqueue uses `counters: { ...keep(job.counters), reviewRound: round }`.
  - The review-fix enqueue uses `counters: { ...keep(job.counters), reviewRound: round + 1 }`.
- Add `api: { securityFlag: (ticketId: string) => ({relevant, reason}) | undefined }`. It returns `meta.security` of the newest `review` item, or undefined.

### 5. `src/features/security/index.ts` (new)
- `export const SECURITY_TOOLS = ["Read", "Glob", "Grep"]`.
- `export interface SecuritySettings { maxRounds: number; diff: (t: Ticket) => string; patterns: RegExp[] }`.
- `export const security = (s: SecuritySettings): FeatureFactory`.
- `exists(ticket, file)`:
  - Resolve `path.resolve(ticket.worktree, file)`.
  - Return false unless `relativeInside(resolved, ticket.worktree)` (from `src/core/permissions.ts`) is non-null.
  - Then return `fs.existsSync(resolved)`.
- `previous(ticketId, round)`: same as review's `previousReview`, over kind `"security"` items, returning `meta.findings`.
- `start(ctx)` (afterBuild):
  1. If `core.feature("review")?.securityFlag` is missing, return `next()`. The review feature isn't installed.
  2. Collect the change with `s.diff`. On an exception, add an `error` item `"Could not collect the change for the security review: …"` and set `security_failed`. If the change is empty, return `next()`.
  3. Set `round = job.counters.securityRound ?? 0`, `matches = securityMatches(change, s.patterns)`, `flag = securityFlag(ticket.id)`.
  4. The review runs when `round > 0 || matches.length || flag?.relevant`.
  5. If it doesn't run: add item `{ kind: "securitytrigger", text: "Security review skipped: no security pattern matched and the reviewer didn't flag the change." + (flag?.reason ? \` Reviewer: ${flag.reason}\` : ""), meta: { ran: false, matches: [], flag: flag?.reason ?? "" } }`, then `return next()`.
  6. If it runs: add a `securitytrigger` item with `ran: true`, `matches`, `flag: flag?.relevant ? flag.reason : ""`, `round: round + 1`. Its text is "Security review: " followed by the reasons: "patterns matched: <where list>", "the reviewer flagged it: <reason>", and/or "it ran in an earlier round of this cycle".
  7. Enqueue `securityPrompt(docs, change, {matches, flag}, previous(id, round) && {findings})`. `docs` comes from gates' handoff, or falls back to the request, as in review. Use `{ phase: "security", label: \`security review, round ${round + 1}\`, counters: { ...job.counters, securityRound: round } }`.
- `reviewed(run, msg)` (onSuccess):
  - Read `round` from the job counters.
  - If `out?.summary` isn't a string or `out.findings` isn't an array, add an `error` item `"The security reviewer returned no findings list."` and set `security_failed`.
  - Otherwise:
    - `result = judgeSecurity(out, f => exists(ticket, f), previous(..)?.findings)`.
    - `blocking` = the result's blocking findings.
    - The trigger comes from the newest `securitytrigger` item's meta.
    - Add item `{ kind: "security", text: renderSecurity(result, trigger), meta: { costUsd, turns, ...run.model, round: round + 1, findings: result.findings, previous: result.previous, blocking: blocking.length, trigger } }`.
  - With no blocking findings, call `core.continueAfter("security", …)`.
  - If `round >= s.maxRounds`, set `security_failed`.
  - Otherwise enqueue `securityFixPrompt(blocking)` with `{ resume: true, fix: true, label: \`fix after security review ${round + 1}\`, counters: { securityRound: round + 1 } }`. This drops reviewRound and fixRound, so checks and the general review start fresh while the security round keeps counting.
- statuses:
  - `security_reviewing: status("Running", "Security review", "active", { step: "review", cancellable: true, afterRestart: "interrupted" })`
  - `security_failed: status("Needs you", "Security review failed", "danger", { step: "review", cancellable: true, resting: true, followUp: true, recorded: true })`
- `summary`: `security_reviewing` → `{ phase: "Reviewing security" }`. `security_failed` → `{ line: "the security review found problems", action: "See what failed" }`.
- `phases: [{ name: "security", order: 45, tools: SECURITY_TOOLS, model: { tier: "strong", effort: "high" }, modelFallback: "review", schema: SECURITY_SCHEMA, ownSession: true, running: "security_reviewing", failed: "security_failed", onSuccess: reviewed }]`
- `afterBuild: start`
- `artifacts: (t, items) => ({ "security.md": renderSecurityReviews(t, items) })`. `renderSecurityReviews` follows `renderReviews`: a header table with Ticket and Rounds, then for each `security` item, oldest first, `## Round N: passed` or `## Round N: K blocking, sent back to the build`, the model line, and the text. It returns null when there are no `security` items.

### 6. `src/app.ts`
- Add `security({ maxRounds: Number(env.MAX_SECURITY_ROUNDS ?? 2), diff: changeOf, patterns: parsePatterns(env.SECURITY_PATTERNS) })` right after `review(...)` and before `artifacts()`.

### 7. `test/lab.ts`
- Add an optional `security?: SecuritySettings` to `TestLab` and `setup`. Install it after review.
- Add `isSecurity = (o) => Boolean((o.outputFormat as any)?.schema?.properties?.findings?.items?.properties?.exploit)`.
- Change `isReview` to `findings && !isSecurity(o)`.
- Add helpers:
  - `secVerdict(findings, followUps = [])`
  - `SEC_BLOCKING = { severity: "blocking", file: "math.js", line: 3, title: "Shell injection", exploit: "a branch name with ; runs a command", fix: "use execFile" }`
  - `verdictFlag(findings, relevant, reason)`, which is `verdict` plus `security`.

### 8. UI: `public/js/features/security.js` (new)
- `registerItem("security", …)` mirrors review.js: the verdict `Security review N: K blocking` or `passed`, plus markdown text.
- `registerItem("securitytrigger", it => el("div", { className: "item" }, it.text))`.
- Load the file the same way `public/js/features/review.js` is loaded: add an import next to review.js's.
- Add `"security"` to `SCREEN_KINDS` in `public/js/core/drawer.js`.

### Tests
- `test/features/security/patterns.test.ts`:
  - "changedPaths reads diff headers"
  - "a README-only change matches nothing" (diff `+Some docs`)
  - "a shell line matches pattern 2 with file and line" (`+execSync(\`git ${b}\`)` in `src/x.ts`)
  - "a permissions path matches"
  - "parsePatterns: undefined → built-in, '' → [], 'a,b' → two"
  - "at most 10 matches"
- `test/features/security/prompts.test.ts`:
  - "validate keeps a complete blocking finding"
  - "validate downgrades missing file / line 0 / empty exploit, each with its note"
  - "judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking"
  - "fixed drops it"
  - "renderSecurity shows trigger, downgrade note, file:line"
  - "securityPrompt contains trigger, diff, request, previous-findings in round 2"
- `test/features/security/security.test.ts` (integration through `setup`, with a tmp worktree that contains `math.js`):
  - "README change, reviewer not flagging → skipped item, done, 2 calls" (AC1)
  - "shell-pattern change → security phase runs before done, trigger lists the pattern and the file" (AC2)
  - "no pattern but reviewer flags → runs, flag recorded" (AC3)
  - "patterns [] + no flag → skipped; patterns [] + flag → runs" (AC4)
  - "review blocking → no security run in that round" (AC5)
  - "security call: tools = SECURITY_TOOLS, resume undefined, opus/high" (AC6)
  - "blocking finding → fix resumes the build's session with file:line and exploit; then the review and the security review run again, in that order" (AC7). Assert the order of calls: build, review, security, fix, review, security.
  - "blocking without line → suggestion, ticket done" (AC8)
  - "suggestions only → done; suggestion in item and security.md" (AC9)
  - "maxRounds 2, always blocking → security_failed after 2 fixes; also with autoApprove ticket" (AC10)
  - "after a security fix, the review runs again and the next security item is round 2" (AC11)
  - "round 2 runs although the diff no longer matches" (AC12): the diff fn returns a matching diff first and a non-matching one later.
  - "no findings list → security_failed, error item, no done; a throwing query in the security phase → security_failed" (AC13)
  - "round 2 prompt has previous-findings; no followUp → still blocking" (AC14)
  - "security.md has both rounds with trigger, file:line, exploit, fix, follow-ups" (AC15)
  - "status security_reviewing while running; cancel works; markInterrupted maps it to interrupted" (AC16)
- `test/features/review/review.test.ts`, new tests:
  - "the reviewer's security flag is stored in meta.security"
  - "the review prompt asks for security relevance and keeps the security-problem blocking clause"
  - "the review fix keeps securityRound in counters"

## Verification
Run `npm run check && npm test`. Which test proves each acceptance criterion:
- AC1: security.test "README change…" plus patterns.test "README-only".
- AC2: security.test "shell-pattern change…" plus patterns.test "shell line".
- AC3: security.test "no pattern but reviewer flags".
- AC4: security.test "patterns []…" plus patterns.test parsePatterns.
- AC5: security.test "review blocking → no security run".
- AC6: security.test tools/resume.
- AC7: security.test call-order test.
- AC8: prompts.test validate, plus security.test "blocking without line".
- AC9: security.test "suggestions only".
- AC10: security.test maxRounds/autoApprove.
- AC11: security.test round 2 after a review rerun, plus the review.test counters test.
- AC12: security.test "round 2 runs although…".
- AC13: security.test no findings list / throwing query.
- AC14: prompts.test judgeSecurity, plus security.test round-2 prompt.
- AC15: security.test security.md.
- AC16: security.test status/cancel/interrupted.

Manually: run one ticket that edits `src/core/permissions.ts` and check the "Security review" status and the trigger and security cards in the drawer.

## Risks and open questions
- Pattern 3 (`path.join` and similar) and pattern 4 (`token`) are broad. In this repo most changes will trigger a security review, which means more strong-model spend. That follows the spec's bias toward the risky areas. `SECURITY_PATTERNS` can narrow the list.
- If an old review output has no `security` field, it is treated as "not flagged". The schema makes the field required for new runs.
- A security fix resets the general review's round count and the checks' fix count. Only the security count lasts across the cycle, per AC11. Review rounds restart at 1 after a security fix.
- Findings about deleted files can never block, because the file must exist (R11).

## Task list

1. **Security patterns and prompts (pure)**: Changes 1 and 2: patterns.ts (SECURITY_PATTERNS, changedPaths, securityMatches, parsePatterns) and prompts.ts (types, SECURITY_SCHEMA, securityPrompt, validate, judgeSecurity, securityFixPrompt, renderSecurity), with patterns.test.ts and prompts.test.ts (AC1, AC2, AC4, AC8, AC14) Check: `npm run check && node --test "test/features/security/*.test.ts"`
2. **General review reports security relevance**: Changes 3 and 4: the security flag in REVIEW_SCHEMA, reviewPrompt and the item meta; counters keep securityRound; api.securityFlag; new review.test cases (AC3, AC5, AC11) Check: `npm run check && node --test "test/features/review/*.test.ts"`
3. **Security feature, wiring and integration tests**: Changes 5, 6 and 7: the security feature (trigger, phase, statuses, rounds, fail-closed, security.md), installed in app.ts after review, test/lab.ts helpers, security.test.ts (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12, AC13, AC14, AC15, AC16) Check: `npm run check && npm test`
4. **Show security items in the UI**: Change 8: public/js/features/security.js renders security and securitytrigger items, loaded next to review.js; 'security' added to SCREEN_KINDS (AC16) Check: `npm run check && npm test`

## Plan check: handed to you

Not buildable as is. The new security/prompts.ts imports from review/prompts.ts, which test/core/architecture.test.ts forbids, so `npm test` fails. The plan's AC13 test expects a throwing query to end in security_failed, but the runner (untouched by the plan) sets "failed" for thrown errors and runs without a result. The other criteria are covered by named tests.

- ✓ **AC1**: Change 5 step 5 adds the skip item. Tested by security.test 'README change, reviewer not flagging → skipped item, done, 2 calls' and patterns.test 'README-only matches nothing' (tasks 1 and 3).
- ✓ **AC2**: Shell pattern 2 plus the securitytrigger item that names where it matched. Tested by security.test 'shell-pattern change…' and patterns.test 'shell line matches pattern 2 with file and line'.
- ✓ **AC3**: Changes 3 and 4 add the reviewer's security flag; Change 5 makes it a trigger. Tested by security.test 'no pattern but reviewer flags → runs, flag recorded' and the review.test meta.security test.
- ✓ **AC4**: parsePatterns('') gives []. Tested by security.test 'patterns [] + no flag → skipped; patterns [] + flag → runs' and patterns.test parsePatterns.
- ✓ **AC5**: Security is an afterBuild step reached only through continueAfter('review') when the review has no blocking findings. Tested by security.test 'review blocking → no security run in that round'.
- ✓ **AC6**: Phase with ownSession, SECURITY_TOOLS = Read/Glob/Grep, strong tier at high effort. Tested by security.test checking tools = SECURITY_TOOLS, resume undefined, opus/high.
- ✓ **AC7**: securityFixPrompt resumes the build's session, and the counters reset reviewRound and fixRound. Tested by security.test asserting the call order: build, review, security, fix, review, security.
- ✓ **AC8**: validate() downgrades the finding with a note. Tested by prompts.test validate downgrades and security.test 'blocking without line → suggestion, ticket done'.
- ✓ **AC9**: With no blocking findings the step calls continueAfter, and security.md is added. Tested by security.test 'suggestions only → done; suggestion in item and security.md'.
- ✓ **AC10**: maxRounds defaults to 2, then security_failed. Tested by security.test 'maxRounds 2, always blocking → security_failed after 2 fixes; also with autoApprove ticket'.
- ✓ **AC11**: keep() keeps securityRound in the review's counters, and checks spread job.counters. Tested by security.test 'next security item is round 2' and the review.test counters test.
- ✓ **AC12**: The step runs when round > 0. Tested by security.test 'round 2 runs although the diff no longer matches'.
- ✗ **AC13**: Missing findings list → security_failed is handled in reviewed(). But a run that throws or ends without a result goes through src/core/runner.ts, which sets 'failed', not phase.failed. The plan doesn't change that, so its test 'a throwing query in the security phase → security_failed' would fail. An exception in the onSuccess handler also ends in 'failed'.
- ✓ **AC14**: judgeSecurity reuses the general review's follow-up rules and the previous-findings block. Tested by prompts.test judgeSecurity carrying findings and security.test 'round 2 prompt has previous-findings; no followUp → still blocking'.
- ✓ **AC15**: renderSecurityReviews writes security.md, oldest round first. Tested by security.test 'security.md has both rounds with trigger, file:line, exploit, fix, follow-ups'.
- ✓ **AC16**: security_reviewing status is cancellable and maps to interrupted after a restart. Tested by security.test 'status security_reviewing while running; cancel works; markInterrupted maps it to interrupted'. Change 8 adds the UI.

### Problems

- Change 2: src/features/security/prompts.ts imports followUp and FollowedUp from ../review/prompts.ts, and the security prompt uses the review's Handoff type. test/core/architecture.test.ts ('a feature imports only the core and itself') fails on any cross-feature import, so `npm test` fails. The follow-up logic and types must be copied into the security feature or moved into src/core.
- AC13 / R17 (fail closed): in src/core/runner.ts, a query that throws, a run that ends without a result ('Agent stopped without a result.'), and an exception inside onSuccess all set status 'failed'. Only an error result goes to phase.failed. The plan doesn't change the runner, so the test 'a throwing query in the security phase → security_failed' fails, and these error paths don't end in 'Security review failed' as the spec requires.
