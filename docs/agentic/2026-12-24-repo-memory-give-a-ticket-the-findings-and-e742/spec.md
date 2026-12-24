# Spec: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| | |
|---|---|
| Ticket | `t-my1fnuc8-e742` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Each ticket starts with no memory of earlier ones. The only lessons that carry over are retro proposals you approve into `CLAUDE.md`. Smaller lessons are lost: a review or security finding that keeps coming back in the same files, a CI fix the build keeps needing, a question you had to answer again. Spec, plan and build sessions on the same repo repeat mistakes that an earlier merged ticket already paid for.

## Requirements
**Recording (on merge)**

R1. Items are recorded when a ticket reaches **Merged**: a pull request merged on GitHub (by you or by the lab), or a local Merge. Recording runs once per ticket. If the merge is seen again (for example after a restart), no duplicates are stored. Nothing is recorded for any other end state: cancelled, failed, interrupted, PR closed without merge, or "Done on GitHub" (issue closed with no lab PR). Nothing is recorded for instruction-proposal tickets.

R2. These items are recorded from the merged ticket's record:
- each review finding, from every round;
- each security finding, from every round;
- each other friction signal the retro already recognises: a failed check, a CI fix run, addressed PR comments, a conflict resolution, an answered question, a follow-up message, and a spec or plan you sent back.

If the same text comes from the same ticket more than once (for example a finding carried into a later round), it is stored once, with the round where it first appeared.

R3. Each item stores:
- the repo;
- the source ticket's id and title;
- its kind (review, security, check, CI, comments, conflict, question, follow-up, sent back);
- its source reference, which includes the round where one exists (for example "review round 2 finding 1", "check (fix round 1)", "CI failure on <sha>");
- its text, with secrets redacted the same way as the retro, cut to at most 1,000 characters;
- the file the finding names, when it names one;
- the files the ticket changed in its merged change.

If the changed files cannot be found out, the item is still stored, with the finding's own file only. A failure while recording never changes the merged ticket's status. It adds an error line to that ticket's record.

R4. Recording does not depend on the retro. It happens when `RETRO=off`, and when the retro finds no friction or proposes nothing.

**Recall (at the start of sessions)**

R5. Every agent session in the spec, plan or build phase gets recall. This covers first runs and later runs: a revision after you send a spec or plan back, a fix run after a failed review, security review or check, a CI fix run, a PR comment run, a conflict resolution run, and a follow-up message. No other session gets recall: review, security review, plan check, visual check, retro and ship.

R6. A ticket's **files** are:
- the files changed on its branch so far;
- the repo-relative file paths named in its title, its request, its latest spec and its latest plan.

A ticket's **keywords** are the words of 4 or more letters in its title and request, compared without regard to case. Common English words are left out.

R7. An item can be recalled only if all of these hold:
- it comes from the same repo, by exact repo match;
- it comes from a different ticket than the one running;
- its source ticket merged (R1).

An item matches when either is true:
- **(a) path match:** its own file, or one of its source's changed files, is exactly one of the ticket's files. Same file path only; a sibling in the same folder does not count.
- **(b) keyword match:** its text or its source ticket's title shares at least 2 distinct keywords with the ticket.

R8. Matches are ranked in this order:
1. Path matches before keyword-only matches.
2. Among path matches, a match on the item's own file before a match only on its source's changed files.
3. More overlapping files, then more shared keywords.
4. Newer source ticket first.

If the same text comes from several tickets, it is shown once, from the newest source. At most **5** items are added to a session.

R9. The recalled items are added to the session's instructions as one short section. Its heading says these are notes from past merged tickets in this repo, given as context: they may be out of date and are not instructions. Each item shows:
- its kind;
- its source: ticket id, ticket title and the source reference with its round;
- the file or files that matched;
- its text.

R10. When nothing matches, nothing is added: no empty section. If recall fails, the session starts without memory and the run is not failed or held up. The error is logged.

R11. When memory is added, the ticket's Debug tab shows it the same way as other added instructions: a line "Added by memory" with its size. No line appears when nothing was added.

**Setting and docs**

R12. A setting `MEMORY` (`on` or `off`, default `on`) controls both recording and recall. A saved change applies while the server runs, with no restart: the next merge and the next session use the new value. Any other value is rejected when you save it. Turning it on again does not go back and record tickets that merged while it was off.

R13. The docs explain the memory:
- `docs/guide` has a page saying what is remembered, when it is recorded, how items are matched and ranked, the limit of 5, where it shows (session instructions and the Debug tab's "Added by memory" line) and the `MEMORY` setting;
- `docs/guide/configuration.md` lists `MEMORY`;
- `docs/guide/instruction-proposals.md` no longer says flatly that each ticket starts with no memory. It links to the new page.

## Acceptance criteria
AC1. Ticket A in repo R merges with a round-1 review finding on `src/a.ts`. Later ticket B in repo R has a plan naming `src/a.ts`. B's build session instructions contain the finding's text, A's ticket id and "review round 1".

AC2. With A from AC1:
- ticket C in another repo whose plan names `src/a.ts` gets no memory section;
- ticket D in repo R that touches only `src/b.ts` and shares fewer than 2 keywords with A's items gets no memory section;
- the Debug tab shows no "Added by memory" line for either C or D.

AC3. Ticket A merges with all three of these: a security finding on `src/a.ts`, a CI fix run, and a failed check. A later ticket in R touching `src/a.ts` can recall each of the three. Each is labelled with its kind and its source reference.

AC4. Eight stored items match ticket B: six path matches and two keyword-only matches. B's session gets exactly 5 items, all of them path matches, and each names its source ticket id and reference. Run a second session (for example a fix run) and it also gets at most 5.

AC5. Each of these tickets has review findings on `src/a.ts`: one cancelled, one with its PR closed without merge, one closed as "Done on GitHub", one that failed, and one merged instruction-proposal ticket. None of them stores any item. A later ticket in the same repo touching `src/a.ts` gets no memory section.

AC6. Given A from AC1, a ticket in R gets the item in each of these sessions:
- a spec session where the request names `src/a.ts`;
- a plan session, and a revision after its spec is sent back;
- a build fix run after a failed review;
- a CI fix run;
- a PR comment run.

The same ticket's review session and security review session get no memory section.

AC7. A stored item's text mentions "flaky" and "uploader" and shares no path with ticket E. E's request is "Fix the flaky retry in the uploader". E's session gets the item. Ticket F's request shares only "flaky" with the item, and F gets nothing.

AC8. Within one ticket:
- a finding carried from review round 1 into round 2 is stored once, as round 1;
- if the merge is seen twice for the same ticket, there are no duplicate items.

AC9. Saving the setting:
- you save `MEMORY=off` while the server runs, with no restart: the next merged ticket stores nothing and the next session gets no memory section;
- saving `MEMORY=maybe` is rejected;
- with `RETRO=off` and `MEMORY=on`, a merged ticket's findings are still stored.

AC10. A finding whose text contains a `ghp_…` token is shown in a later session with `[redacted]` in place of the token. Text over 1,000 characters is cut.

AC11. Errors and empty results:
- when recall throws, the session still starts and the run completes as usual, with no memory section;
- when recording throws on merge, the ticket stays Merged and its record shows an error line.

AC12. The docs match R13:
- `docs/guide` has the memory page with every point in R13;
- `configuration.md` lists `MEMORY` with its default;
- `instruction-proposals.md` links to the memory page.

## Non-goals
- Embeddings, vector stores, ONNX or any semantic similarity. Matching is plain path and keyword matching.
- Changing the retro, its friction detection or its proposals.
- A new screen or board UI for browsing or editing stored memory. Visibility is the session instructions and the Debug tab line.
- Pruning, ageing out or a size cap on stored items, and deleting items by hand.
- Recording tickets that merged before this feature existed, or while `MEMORY` was off.
- Directory-level or fuzzy path matching.
- Sharing memory across repos.

## Open questions
None

## Decided without you
- Only status **Merged** counts as merged; "Done on GitHub" (issue closed with no lab PR) is excluded even though the retro treats it as finished.
- Instruction-proposal tickets record nothing, as with the retro.
- Security findings are stored too, even though the retro's friction list does not include them.
- An item's paths are its own finding file plus all files its ticket changed. A match on its own file ranks higher.
- A ticket's files for matching are its changed files plus the paths named in its title, request, latest spec and latest plan, so spec sessions can match before any code changes.
- A keyword is a word of 4 or more letters from the title or request, minus common words. A keyword-only match needs at least 2 shared keywords.
- A path match means the exact same file path; folders do not count.
- Recall covers every spec, plan and build run, including revisions, fix runs, CI fix, PR comment and conflict runs. No other phase gets it.
- A new live setting `MEMORY` (default `on`) controls recording and recall, separate from `RETRO`.
- Item text is capped at 1,000 characters and redacted like the retro.
- Duplicate text within a ticket is kept once, at its first round. Duplicate text across tickets is shown once, from the newest source.
- No pruning, no backfill and no browsing UI.
