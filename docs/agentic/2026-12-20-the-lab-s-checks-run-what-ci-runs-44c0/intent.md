# Intent: The lab's checks run what CI runs

| | |
|---|---|
| Ticket | `t-mxvzr5c4-44c0` |
| Created | 2026-12-20 15:18:51 UTC |
| Branch | `agent/the-lab-s-checks-run-what-ci-runs-44c0` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

The plan picks one check command, while CI runs more (here: Windows, macOS and e2e). Failures CI would catch only show up after the PR opens, costing a CI round and a fix run.

## Proposed outcome

- The plan phase reads the repo's CI config (e.g. `.github/workflows`) and proposes a check command that covers the same steps that can run locally.
- Steps that can't run locally (another OS, secrets) are listed in `verification.md` as "CI only".

## Affected users and systems

Gates (plan), checks, verification.md.

## Constraints

Never runs a workflow's commands that need secrets or the network beyond `VERIFY_ALLOWED_DOMAINS`.

## Open questions

Parse workflows in code, or let the planner read them?

From GitHub issue yonatankarp/SDLCopilot#52: The lab's checks run what CI runs
https://github.com/yonatankarp/SDLCopilot/issues/52
