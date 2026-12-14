# Intent: Fix: The reviewer rates the same finding differently from one round to the next

| | |
|---|---|
| Ticket | `t-mxlwt1wz-9289` |
| Created | 2026-12-13 13:58:40 UTC |
| Branch | `agent/fix-the-reviewer-rates-the-same-finding-9289` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

On ticket #67, the same missing test (the keyboard e2e test the plan names for AC16) was a blocking finding in review round 1, a suggestion in round 2, and blocking again in round 3. Nothing about it changed between rounds. A finding that flips to "suggestion" lets a round pass it by. Flipping back costs a round at the end, after the fix runs were spent on other things.

## What should happen

The severity of a finding follows a rule, not the reviewer's mood:
- a test the plan names that is missing is always blocking (09d's rows already say so for planned tests: check that the review's `tests` rows cover it);
- a later round sees the previous round's findings and says for each whether it is fixed, still open (keeping its severity unless it explains why), or no longer applies.

## Steps to reproduce

1. Ticket #67 (UI: the inbox replaces the board).
2. Compare the "Findings" and "Suggestions" sections of review rounds 1, 2 and 3 for "keyboard".

## How often

Sometimes

## Constraints

The reviewer still runs with fresh context per round; it gets the previous findings as input, not the previous session.

From GitHub issue yonatankarp/SDLCopilot#74: Fix: The reviewer rates the same finding differently from one round to the next
https://github.com/yonatankarp/SDLCopilot/issues/74
