# Review

## What it does

A reviewer agent with fresh context checks the diff against the spec and plan.

## When it happens

After the checks pass. A build that changed no code isn't reviewed: there is nothing to review or ship, and passing checks on untouched code prove nothing. The ticket stops at **Decision needed** (on auto-approve too). Tell the agent what to do next, or press **Mark done** if nothing needed to change: the ticket closes as "Nothing to change" under Done, not Cancelled, and nothing ships. Mark done shows on any ticket at "Decision needed".

## What you see and do

The review starts with a checklist: one row for every acceptance criterion in the spec and every test the plan names, each met (✓), missing (✗) or changed (≠), with where the reviewer found it. A row that isn't met blocks, and so does a criterion the reviewer left out, whatever its summary says. A test may change how it runs (paths, line endings) but not what it checks.

It writes `review.md`. Blocking findings go back to the build, up to `MAX_REVIEW_ROUNDS` times; then the ticket waits for you. A fix run (after checks, a review, a security review, or on the pull request: CI, comments, conflicts) that changes an existing file matching `TEST_PATTERNS` asks you first. Adding a test doesn't: a new test file, or new tests at the end of an existing one with every old line kept, so a fix can add the test a review says is missing where it belongs. Each finding has an id (F1, F2, ...) that later rounds keep, so a finding reworded in the next round is still the same one, and a fix that fixed none of them stops for you. The diff the reviewers read leaves out lockfiles and minified files.

A fix run can't ask you questions. When it hits something only you can settle (a decision the spec contradicts, access, a secret), it ends its summary with a "Needs you" section. The ticket then stops at "Decision needed" instead of going round the checks and review again. Reply to send it back to work.

## Security review

After the review passes, a change can get a second, security-only review. It runs when the diff matches one of `SECURITY_PATTERNS` (permissions and tool access, shell and processes, path traversal, auth and secrets, network calls; ordinary `path.join`, relative imports and token counts don't count), or when the reviewer says the change is security-relevant. Otherwise the drawer says it was skipped, and why.

The security reviewer starts a session of its own. It can read the code (Read, Glob, Grep) but not run commands or edit. It writes `security.md`. A finding blocks only if it names a file that exists in the worktree. Blocking findings go back to the build, up to `MAX_SECURITY_ROUNDS` times; then the ticket waits for you at **Security review failed**. If the reviewer returns no findings list, the ticket stops there too: nothing ships without a verdict.

## Settings

`MAX_REVIEW_ROUNDS`, `TEST_PATTERNS`, `TIER_REVIEW`, `MAX_SECURITY_ROUNDS`, `SECURITY_PATTERNS`, `TIER_SECURITY`. `AGENT_REVIEW` and `AGENT_SECURITY` give them to Codex instead of Claude ([Reviews by Codex](agents.md)).

## From round to round

From round 2 on, the reviewer still starts a fresh session, but it is given the previous round's findings and planned-test rows. It follows up each finding as fixed, still open, or no longer applies (with a reason), and gives each planned test a row again under the same id.

- A still-open finding keeps its severity. It changes only if the reviewer gives a reason; otherwise the old severity stands.
- A finding with no follow-up stays open and blocks as before. One that came from a criterion or test row counts as fixed once its row is met.
- A planned test row from the previous round that is missing from this one blocks ("<id> wasn't checked").
- A planned test is never a suggestion: while its row is not met, it blocks.
- The review shows each previous finding with its follow-up and any reason.
- If a fix changes none of the blocking findings (each one still open, none fixed), the lab first sends the same list to one more fix on the `strong` tier, with the build's effort. The timeline notes it, and the run is labelled "escalated to strong". It does not do this when that fix already ran on `strong` (an escalated round, or a ticket whose build is on `strong`), when `MAX_REVIEW_ROUNDS` is used up, or when what is left of `MAX_TICKET_USD` is less than one `MAX_BUILD_BUDGET_USD` run (the stop message then says so). Only that one round runs on `strong`: later fixes use the build's tier again. When it still makes no progress, the lab stops at "Review failed" instead of sending the same list back again. Reply with a fix, or say why a finding doesn't apply.
- A new cycle (your follow-up, a CI fix, a merge of the base branch) picks up from the ticket's last review: the reviewer follows up on its findings, and gets what changed since that review alongside the whole change. Suggestions on code the last review already read aren't raised again.
- On an open pull request, a run that changed no code since the last passing review (a CI fix or comments run that edited nothing) isn't reviewed or pushed: a push would only start CI over. The ticket goes back to PR open, and the PR watch decides from there (CI still failing on the same commit waits for you).
For a UI ticket the reviewer also looks at before/after images; see [Visual check](visual-check.md).
