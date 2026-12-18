# Intent: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxsr9qw2-baeb` |
| Created | 2026-12-18 08:58:04 UTC |
| Branch | `agent/add-an-open-source-license-and-a-license-badge-baeb` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#101: Add an open-source LICENSE and a license badge
https://github.com/yonatankarp/SDLCopilot/issues/101

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Problem

The repository has no `LICENSE` file and `package.json` has no `license` field. Without a license, nobody can legally use, fork or adapt the code, however public the repo is.

## Why it matters

SDLCopilot is meant as a reference for agentic SDLC patterns: spec and plan gates, worktree isolation, sandboxed checks, PR babysitting and evals. Engineers evaluating those patterns need to know they may copy them. Many companies won't let their engineers read code that has no license, let alone reuse it.

## Acceptance criteria

- [ ] The owner picks MIT or Apache-2.0. Apache-2.0 adds an explicit patent grant; MIT is shorter.
- [ ] A root `LICENSE` file has the full license text, the year and the copyright holder.
- [ ] `package.json` has a matching `"license"` field (`"MIT"` or `"Apache-2.0"`), and `package-lock.json` is regenerated if it records it.
- [ ] `README.md` shows a license badge next to the existing ones, linking to `LICENSE`.
- [ ] `test/docs/docs.test.ts` currently forbids `img.shields.io/github/license` badges in the README (the `!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/` assertion). Either use a static badge (`img.shields.io/badge/license-MIT-blue`), or update that rule deliberately. In both cases add an assertion that the badge and `LICENSE` exist.
- [ ] `npm test` passes.
</issue>

<comment author="@yonatankarp" role="owner">
An agent started on this issue in SDLCopilot (ticket `t-mxn6h0kc-300c`, branch `agent/add-an-open-source-license-and-a-license-badge-300c`). It will link its pull request here.
</comment>
