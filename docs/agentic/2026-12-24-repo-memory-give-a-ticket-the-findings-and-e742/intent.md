# Intent: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| | |
|---|---|
| Ticket | `t-my1fnuc8-e742` |
| Created | 2026-12-24 10:43:03 UTC |
| Branch | `agent/repo-memory-give-a-ticket-the-findings-and-e742` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#216: Repo memory: give a ticket the findings and friction from past tickets that touched the same files
https://github.com/yonatankarp/SDLCopilot/issues/216

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Why
Each ticket starts with no memory of earlier ones (`docs/guide/instruction-proposals.md`). The only lessons that carry over are retro proposals you approve into `CLAUDE.md`. Smaller lessons are lost, such as a review finding that keeps coming back in the same files, or a CI fix the build keeps needing.

## What
A small repo memory, either a new `memory` feature or part of `features/retro`:
- **On merge:** store each review and security finding, and each friction signal (`frictionOf()` in `features/retro/record.ts`), with the repo and the paths it touched.
- **At the start of spec, plan and build sessions:** add up to 5 past items from the same repo whose paths overlap the ticket's files, or that match keywords in the request. Say where each came from (ticket id and round).
- **Matching:** plain SQLite path and keyword matching. No embeddings or vector store.

## Acceptance criteria
- A finding from a merged ticket appears in a later ticket's build prompt when the later ticket touches the same file. It does not appear for a ticket in another repo or one that touches unrelated files.
- Each session gets at most 5 items, and each names its source ticket.
- Cancelled tickets, and tickets that were never merged, add nothing.
- `docs/guide` says what is remembered and where it shows.

## Notes
Size M. The idea comes from ruflo's ReasoningBank ([source](https://github.com/ruvnet/ruflo/blob/497369c/v3/@claude-flow/hooks/src/reasoningbank/index.ts)), without its vector and ONNX backends.
</issue>
