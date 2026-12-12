# Review

## What it does

A reviewer agent with fresh context checks the diff against the spec and plan.

## When it happens

After the checks pass.

## What you see and do

The review starts with a checklist: one row for every acceptance criterion in the spec and every test the plan names, each met (✓), missing (✗) or changed (≠), with where the reviewer found it. A row that isn't met blocks, and so does a criterion the reviewer left out, whatever its summary says. A test may change how it runs (paths, line endings) but not what it checks.

It writes `review.md`. Blocking findings go back to the build, up to `MAX_REVIEW_ROUNDS` times; then the ticket waits for you. A fix run that changes a file matching `TEST_PATTERNS` asks you first.

## Settings

`MAX_REVIEW_ROUNDS`, `TEST_PATTERNS`, `TIER_REVIEW`.
