# Intent: A ticket waits for the issues GitHub says block it

| | |
|---|---|
| Ticket | `t-my62z5ze-53aa` |
| Created | 2026-12-27 16:46:47 UTC |
| Branch | `agent/a-ticket-waits-for-the-issues-github-says-block-it-53aa` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

The four UI tickets (#67 to #70) ran in parallel and all edited `drawer.js`, `ship.ts` and `lab.spec.ts`. Each time one merged, the others conflicted: the agent resolved the merge, then the checks and review ran again.

- #68 resolved conflicts 3 times and went through 11 reviews ($25.80, failed).
- The inbox (#67) resolved conflicts twice and went through 8 reviews ($15.27).
- The brief (#66) gave an order, but the lab can't make one ticket wait for another.

## Proposed outcome

GitHub already records dependencies between issues ("blocked by", in the issue's Relationships; `GET /repos/{o}/{r}/issues/{n}/dependencies/blocked_by`). The lab reads them for a ticket made from an issue:

- **The spec runs at once.** It describes behaviour and doesn't conflict, so you can review it while the blocker builds.
- **The plan and build wait** until every blocking issue is closed (its PR merged). The ticket then brings its branch up to date with the base branch and starts the plan, so the plan reads the code it will change. The branch holds only the audit trail at that point, so the merge can't conflict on code.
- **While it waits**, the ticket says so: "Waiting for #67 to merge", with a link to each blocker, in the inbox and on its Now screen. It counts as the lab's turn, not yours.
- **The issue picker** shows "blocked by #67" next to an issue.
- **It checks again** when a blocker's PR merges in the lab, and on the PR poll for blockers merged elsewhere.
- Approving the spec while blockers are open records the approval. The plan starts once they close.
- A blocker closed without merging (not planned) unblocks too: closing it is your call.

## Affected users and systems

The issues feature (reading blocked_by), the gates feature (when the plan starts), the inbox and Now screens, the issue picker.

## Constraints

- Only tickets made from an issue. Others have no dependencies (nothing to record them in).
- No new place to store the graph: GitHub is the source of truth, read when needed.
- gh failing, or a repo without issue dependencies: the ticket doesn't wait, and its Now screen says the lab couldn't read the blockers.
- Waiting starts no agent run and costs no tokens.

## Open questions

Should Cancel on a waiting ticket ask first, since it isn't running anything?

From GitHub issue yonatankarp/SDLCopilot#81: A ticket waits for the issues GitHub says block it
https://github.com/yonatankarp/SDLCopilot/issues/81
