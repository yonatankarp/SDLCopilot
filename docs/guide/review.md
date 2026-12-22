# Review

## What it does

A reviewer agent with fresh context checks the diff against the spec and plan.

## When it happens

After the checks pass. A build that changed no code isn't reviewed: there is nothing to review or ship, and passing checks on untouched code prove nothing. The ticket stops at **Decision needed** (on auto-approve too). Tell the agent what to do next, or press **Mark done** if nothing needed to change: the ticket closes as "Nothing to change" under Done, not Cancelled, and nothing ships. Mark done shows on any ticket at "Decision needed".

## What you see and do

The review starts with a checklist: one row for every acceptance criterion in the spec and every test the plan names, each met (✓), missing (✗) or changed (≠), with where the reviewer found it. A row that isn't met blocks, and so does a criterion the reviewer left out, whatever its summary says. A test may change how it runs (paths, line endings) but not what it checks.

It writes `review.md`. Blocking findings go back to the build, up to `MAX_REVIEW_ROUNDS` times; then the ticket waits for you. A fix run that changes an existing file matching `TEST_PATTERNS` asks you first. Creating a new test file doesn't, so a fix can add the test a review says is missing.

A fix run can't ask you questions. When it hits something only you can settle (a decision the spec contradicts, access, a secret), it ends its summary with a "Needs you" section. The ticket then stops at "Decision needed" instead of going round the checks and review again. Reply to send it back to work.

## Settings

`MAX_REVIEW_ROUNDS`, `TEST_PATTERNS`, `TIER_REVIEW`.

## From round to round

From round 2 on, the reviewer still starts a fresh session, but it is given the previous round's findings and planned-test rows. It follows up each finding as fixed, still open, or no longer applies (with a reason), and gives each planned test a row again under the same id.

- A still-open finding keeps its severity. It changes only if the reviewer gives a reason; otherwise the old severity stands.
- A finding with no follow-up stays open and blocks as before. One that came from a criterion or test row counts as fixed once its row is met.
- A planned test row from the previous round that is missing from this one blocks ("<id> wasn't checked").
- A planned test is never a suggestion: while its row is not met, it blocks.
- The review shows each previous finding with its follow-up and any reason.
- A new cycle (after you follow up on a failed review) starts clean, with no previous findings.
For a UI ticket the reviewer also looks at before/after images; see [Visual check](visual-check.md).
