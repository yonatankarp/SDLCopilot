# Intent: Fix: A half-answered question goes back to question 1 when the Now screen redraws

| | |
|---|---|
| Ticket | `t-mxlwtpeg-4020` |
| Created | 2026-12-13 13:59:10 UTC |
| Branch | `agent/fix-a-half-answered-question-goes-back-to-question-4020` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

Since #79 (the Now screen), the Now screen redraws on every item or delta event. A question card with several questions is rebuilt at question 1 with its choices cleared. If you're on "2 of 2" when an event arrives, you're sent back to "1 of 2" and lose your answers.

The e2e test "the agent's requests: approve a command, answer a question, and the build goes on" catches it about 2 runs in 3 locally. It picks "+", sees "2 of 2", then times out waiting for the `math.js` checkbox. The page snapshot at the timeout shows "1 of 2 · Which operator?" again.

## What should happen

A redraw keeps a pending question where you left it: the same question shown, your choices and any "Other" text kept. Events don't interrupt answering. The same goes for any form on Now you're filling in (send-back feedback, a reply, the check command).

## Steps to reproduce

1. `for i in 1 2 3; do npx playwright test -g "the agent's requests: approve" 2>&1 | grep -E "passed|failed"; done`
2. Usually 1 or 2 of the 3 runs fail at `lab.spec.ts:141`.

## How often

Sometimes

## Constraints

Don't fix it by adding waits to the test. Keep the e2e test as it is: it's the check.

From GitHub issue yonatankarp/SDLCopilot#86: Fix: A half-answered question goes back to question 1 when the Now screen redraws
https://github.com/yonatankarp/SDLCopilot/issues/86
