# Intent: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxwzquqb-d7c0` |
| Created | 2026-12-21 08:06:24 UTC |
| Branch | `agent/dependency-audit-in-ci-d7c0` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

CI runs typecheck and tests only. Dependabot updates dependencies, but nothing fails a PR that adds a dependency with a known vulnerability.

## Proposed outcome

- CI runs `npm audit` (high and above) and fails on findings, with a way to accept a specific advisory.

## Affected users and systems

CI (`.github/workflows/test.yml`), the required checks in the `main` ruleset.

## Constraints

Must not make CI flaky on new advisories for existing dependencies: maybe only fail on dependencies the PR changes.

From GitHub issue yonatankarp/SDLCopilot#57: Dependency audit in CI
https://github.com/yonatankarp/SDLCopilot/issues/57
