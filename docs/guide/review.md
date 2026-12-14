# Review

## What it does

A reviewer agent with fresh context checks the diff against the spec and plan.

## When it happens

After the checks pass.

## What you see and do

The review starts with a checklist: one row for every acceptance criterion in the spec and every test the plan names, each met (✓), missing (✗) or changed (≠), with where the reviewer found it. A row that isn't met blocks, and so does a criterion the reviewer left out, whatever its summary says. A test may change how it runs (paths, line endings) but not what it checks.

It writes `review.md`. Blocking findings go back to the build, up to `MAX_REVIEW_ROUNDS` times; then the ticket waits for you. A fix run that changes an existing file matching `TEST_PATTERNS` asks you first. Creating a new test file doesn't, so a fix can add the test a review says is missing.

A fix run can't ask you questions. When it hits something only you can settle (a decision the spec contradicts, access, a secret), it ends its summary with a "Needs you" section. The ticket then stops at "Decision needed" instead of going round the checks and review again. Reply to send it back to work.

## Settings

`MAX_REVIEW_ROUNDS`, `TEST_PATTERNS`, `TIER_REVIEW`.

For a UI ticket the reviewer also looks at before/after images; see [Visual check](visual-check.md).
