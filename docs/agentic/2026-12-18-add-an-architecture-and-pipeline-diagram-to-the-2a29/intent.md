# Intent: Add an architecture and pipeline diagram to the README

| | |
|---|---|
| Ticket | `t-mxsrf5bp-2a29` |
| Created | 2026-12-18 09:02:16 UTC |
| Branch | `agent/add-an-architecture-and-pipeline-diagram-to-the-2a29` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#102: Add an architecture and pipeline diagram to the README
https://github.com/yonatankarp/SDLCopilot/issues/102

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Problem

The README shows what the board looks like, but not how it works. Nothing in it explains the systems problems SDLCopilot solves, and the repo has no architecture diagram at all (no Mermaid anywhere in `README.md` or `docs/`). Today a reader has to go through 25 design-note steps to learn the pipeline.

## Why it matters

Engineers evaluating agentic SDLC tooling want the pipeline and its safety boundaries on one screen. Those are the parts other agent setups usually lack:

- **Worktree isolation:** each ticket gets its own branch and git worktree under `DATA_DIR`, and your checkout is never touched (`src/core/worktree.ts`).
- **Spec and plan gates:** you approve the spec, then a plan check holds the plan against every acceptance criterion before the build starts (`src/features/gates/`).
- **Sandboxed verification:** checks, and the agent's Bash, run in Anthropic's sandbox runtime, with no network unless allowed (`src/features/checks/sandbox.ts`). Commands that leave the sandbox ask you first, through the permission gate.
- **Review loop:** a fresh-context reviewer judges the change against the spec and plan, with acceptance-criterion rows decided in code (`src/features/review/`).
- **PR babysitting:** the lab keeps the PR up to date with its base branch, sends failed CI and your review comments back to the agent, and merges once CI passes (`src/features/ship/`).

## Acceptance criteria

- [ ] A Mermaid flowchart shows the pipeline: intent → spec (gate) → plan → plan check → build in a worktree → checks in the sandbox → review → PR → CI and comments loop → merge. Human gates and feedback loops are visibly distinct.
- [ ] Next to it, one short paragraph per problem above: what goes wrong without it and how SDLCopilot handles it, linking to the matching design note.
- [ ] It renders on GitHub (Mermaid fenced block) in light and dark mode.
- [ ] Placement: the README's `## ` sections are pinned by `test/docs/docs.test.ts` ("Requirements", "Install and first start", "Your first ticket", "Common settings", "Documentation"), and source paths such as `src/core/` are banned there. Either add a `## How it works` section and update that test deliberately, or put the deep dive in `docs/architecture.md` with a short diagram and a link in the README. Decide which in the PR.
- [ ] `npm test` passes.
</issue>

<comment author="@yonatankarp" role="owner">
An agent started on this issue in SDLCopilot (ticket `t-mxn6hlca-8bd9`, branch `agent/add-an-architecture-and-pipeline-diagram-to-the-8bd9`). It will link its pull request here.
</comment>

<comment author="@yonatankarp" role="owner">
An agent started on this issue in SDLCopilot (ticket `t-mxn6hmec-9fee`, branch `agent/add-an-architecture-and-pipeline-diagram-to-the-9fee`). It will link its pull request here.
</comment>
