# Intent: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time

| | |
|---|---|
| Ticket | `t-mxlwtc04-7693` |
| Created | 2026-12-13 13:58:53 UTC |
| Branch | `agent/fix-the-e2e-test-unlinking-an-issue-keeps-the-text-7693` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

Since PR #72 (the new-ticket dialog), this test in `test/e2e/lab.spec.ts` fails on `main` in about half the runs (6 of 10 locally). It fails at the last line, `expect(req.postDataJSON().issue).toBeUndefined()`: the created ticket still carries the issue.

Not confirmed, a guess from the test's steps: it picks an issue and clicks "Feature" right away. If the issue's prefill (loaded asynchronously) finishes after the form switch, it links the issue again.

## What should happen

Switching to another form always unlinks the issue, whatever order the prefill and the click land in. The test passes reliably (e.g. 30 runs in a row).

## Steps to reproduce

1. `for i in $(seq 1 10); do npx playwright test -g "unlinking an issue" 2>&1 | grep -cE "1 failed"; done`
2. About half the runs print 1.

## How often

Sometimes

## Constraints

Fix the race in the dialog, not by adding waits to the test.

From GitHub issue yonatankarp/SDLCopilot#77: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time
https://github.com/yonatankarp/SDLCopilot/issues/77
