# Intent: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| | |
|---|---|
| Ticket | `t-my1fib20-ac40` |
| Created | 2026-12-24 10:38:45 UTC |
| Branch | `agent/stop-a-run-that-is-going-in-circles-the-same-ac40` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#217: Stop a run that is going in circles: the same failing command, or the same file edited back and forth
https://github.com/yonatankarp/SDLCopilot/issues/217

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Why
Inside a run, only `maxTurns` and the dollar cap stop the agent. A build that runs the same failing command again and again, or keeps rewriting the same file, burns budget until the cap. Then it stops with "budget exceeded" instead of the real reason. The lab's other guards (finding ids, "a fix that fixed none stops for you", `MAX_REVIEW_ROUNDS`) only work between rounds.

## What
A loop breaker in the runner's message loop (`src/core/runner.ts`), or in a feature's `on` hook:
- Count the same Bash command failing with the same exit code and the same output.
- Count the same file edited back and forth, for example the same hunk added and then removed.
- At a threshold (3 by default, set by a new setting), interrupt the run and move the ticket to Decision needed. Give the reason in plain words, for example "ran `npm test` 4 times with the same failure".
- Show the trip in the Debug tab.

## Acceptance criteria
- A run that repeats one failing command with the same output up to the threshold is stopped, and the ticket shows the command and the count.
- A run that reruns a command whose output changes, because it is making progress, is not stopped.
- The threshold is a live setting, declared by its feature and validated on save.
- Tests cover both the failing-command and the back-and-forth-edit cases.

## Notes
Size S. ruflo has this idea as `ContinueGate` ([source](https://github.com/ruvnet/ruflo/blob/497369c/v3/@claude-flow/guidance/src/continue-gate.ts)), but its own CLI never uses it, so only the idea carries over.
</issue>
