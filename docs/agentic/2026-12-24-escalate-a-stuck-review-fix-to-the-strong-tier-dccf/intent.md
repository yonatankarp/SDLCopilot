# Intent: Escalate a stuck review fix to the strong tier before stopping

| | |
|---|---|
| Ticket | `t-my1fj6pj-dccf` |
| Created | 2026-12-24 10:39:26 UTC |
| Branch | `agent/escalate-to-the-strong-tier-before-giving-up-and-dccf` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

When a review is stuck (the fix before it fixed none of the blocking findings) and that fix did not run on `strong`, run one more fix round on `strong` before the ticket stops for you.

- The strong round uses the build's effort and counts against `maxRounds`.
- It is skipped when the round limit is reached, or when what is left under `MAX_TICKET_USD` is less than one `MAX_BUILD_BUDGET_USD` run.
- Only that one round escalates. Later fix rounds go back to the ticket's build tier, and the saved build choice never changes.
- The timeline shows that the round was escalated.

**Acceptance criteria**
- A stuck review after a `balanced` fix queues one strong fix with the same findings.
- A stuck review after a strong fix stops, as today.
- No escalation at the round limit, or when the budget left is under one build run. The budget case says so in the stop message.
- After a strong round that makes progress, the next fix uses the build tier.
- Tests cover the escalation and each no-escalation case.
- The user guide's review page describes the rule.

This ticket was narrowed to this part. The other parts are separate work now:
- Record each phase's outcome per tier and show it on the Report: https://github.com/yonatankarp/SDLCopilot/issues/223

The original request, for context only:

Resolve GitHub issue yonatankarp/SDLCopilot#219: Escalate to the strong tier before giving up, and record each phase's results per tier
https://github.com/yonatankarp/SDLCopilot/issues/219

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Why
- **Tickets stop too early:** when a fix round fixes none of its findings, the ticket stops for you right away, although a stronger model might have fixed them.
- **The defaults are guesses:** the lab picks each phase's model from fixed `TIER_*` defaults, and nothing records which tier did well. Nothing shows where a cheaper model would do.

## What
1. **Escalate before giving up.** When a fix round fixes zero findings and it did not run on `strong`, run one more round on `strong` before stopping. It stays inside the ticket budget and the round limits, and the item says it was escalated.
2. **Record outcomes per phase and tier.** For each run, store the phase, tier, effort and model, whether it passed first time, the number of fix rounds and the cost. On the Report screen, add a table per phase and tier, so the `TIER_*` defaults can be set from data.
3. **Later, a separate issue once the data is in:** the plan phase suggests the build tier from what it knows, with the reason, and you see it at plan approval. What it knows: the size of the task list, the files touched, and whether any match `RISKY_PATHS`.

## Acceptance criteria
- A fix round on balanced that fixes nothing is followed by one round on strong. It is not followed by one when that round would exceed the budget or the round limit.
- A fix round that was already on strong stops for you, as today.
- Each run records its phase, tier, effort, model, first-pass result, fix rounds and cost. The Report shows them per phase and tier.
- Tests cover the escalation, the no-escalation cases and the record.

## Notes
- **Size:** S for parts 1 and 2.
- **From ruflo** ([output verifier](https://github.com/ruvnet/ruflo/blob/497369c/v3/@claude-flow/cli/src/ruvector/output-verifier.ts), [model router](https://github.com/ruvnet/ruflo/blob/497369c/v3/@claude-flow/cli/src/ruvector/model-router.ts)):
  - **Taken:** escalation, which is wired up there.
  - **Not taken:** keyword complexity scoring, which is crude ("fix a typo in the security audit doc" scores high), and the Thompson bandit, where nothing shows it beats fixed rules.
</issue>
