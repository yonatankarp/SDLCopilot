# Intent: Add a 2-minute end-to-end demo walkthrough to the README

| | |
|---|---|
| Ticket | `t-mxt5m0yz-5dc7` |
| Created | 2026-12-18 15:39:32 UTC |
| Branch | `agent/add-a-2-minute-end-to-end-demo-walkthrough-to-the-5dc7` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet, security: strong (high), opus |

Resolve GitHub issue yonatankarp/SDLCopilot#103: Add a 2-minute end-to-end demo walkthrough to the README
https://github.com/yonatankarp/SDLCopilot/issues/103

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Problem

The README has four still screenshots. None of them shows the part that makes SDLCopilot different: a ticket moving through the gates and loops on its own, including the agent fixing a failed CI run.

## Why it matters

A two-minute walkthrough is the fastest way for an engineer to judge whether the end-to-end agentic flow is real. That flow is a spec gate, parallel builds, CI failures fixed automatically, and a merged PR. Reading the docs alone can't show it.

## Acceptance criteria

- [ ] A recording of about 2 minutes or less, sped up where idle, covering:
  - [ ] New ticket: repo, intent form, description.
  - [ ] The spec drafted, then approved at the gate.
  - [ ] Plan check passes; builds of two or more tickets run in parallel.
  - [ ] Checks and review pass; the PR opens.
  - [ ] CI fails on the PR; the lab sends the failure to the agent, which pushes a fix.
  - [ ] CI goes green and the PR merges; the ticket shows Merged.
- [ ] Embedded near the top of `README.md` as a GIF (under 10 MB) or a linked video with a poster image, with alt text.
- [ ] Reproducible: preferably recorded from the e2e server with its fake agent, as `npm run screenshots` already does for the stills (Playwright can record video), so it can be retaken when the UI changes. Document how in `docs/development.md`.
- [ ] No real repo names, tokens or personal data in the recording.
- [ ] `test/docs/docs.test.ts` checks the embed, like it checks the screenshots.
</issue>
