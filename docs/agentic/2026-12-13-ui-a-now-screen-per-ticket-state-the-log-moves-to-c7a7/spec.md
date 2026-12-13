# Spec: UI: a "Now" screen per ticket state; the log moves to History

| | |
|---|---|
| Ticket | `t-mxlhdmib-c7a7` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
When the user opens a ticket, the drawer shows one long log of every card every feature has added (about 300 on #27). The one decision the user has to make is buried in that log, and the header is crowded with details they don't need (branch, model tier, a disabled composer). When a PR is open, the screen starts with a raw diff and then the whole approved spec again. The user can't tell at a glance whose turn it is or what to do. (Part of #66.)

## Requirements

**Tabs**
- R1. The ticket view has three tabs: **Now**, **History** and **Debug**. A ticket always opens on **Now**, even if a different tab was open for the ticket viewed before.
- R2. If the ticket's status changes while it is open, the current tab stays open and Now updates to the new status. If the user is on History or Debug when it becomes their turn, the Now tab shows a marker until they open it.

**Now: the parts every status shares**
- R3. Each status has its own Now screen, and the feature that owns the status provides it, the same way features already add cards today. A status with no Now screen of its own falls back to a generic one: the top block (R4), the status label, and the reply box when a reply is possible.
- R4. Every Now screen starts with:
  - a whose-turn line, in colour and plain words. "Your turn" (attention colour) when the ticket waits for the user, for example "Your turn: approve the spec". "Nothing for you" (neutral colour) otherwise, for example "Nothing for you: it merges when CI is green".
  - the ticket title.
  - one muted line with the repo, the issue as a link (when there is one), the PR as a link (when there is one), and what happens next.
- R5. The reply box shows only when the status allows a reply. It sits on Now and on History, and sending it does what sending a follow-up does today. When a reply is not possible, no reply box is shown, not even a disabled one.

**Now: one screen per status**
- R6. **Spec review and plan review** (owned by gates; statuses Approve spec and Approve plan):
  - The document is shown as a readable page. Nothing from the document is left out.
  - Acceptance criteria are a compact numbered list, with each AC id in monospace beside its text. A list of more than 8 shows the first 5 and a "Show N more" control that reveals the rest.
  - Problem and Out of scope (Non-goals) are short sections of their own.
  - A folded "Run details" line gives the model, the cost and the time of the run that wrote the document.
  - Plan review also shows the check command, which the user can still edit. If the plan check handed the plan to the user, its findings are shown too.
  - Approve, Send back and the note field are pinned to the bottom of the screen and stay in view however long the document is.
  - Send back still requires a note and says so at the note field when it is empty. Approving with an optional note works as it does today.
- R7. **Question** (owned by core; status Answer needed):
  - A question shows the question and its options. All of today's question behaviour stays: one question at a time with Next and Back, multi-select, an "Other" answer, Send answer, and Decline.
  - A tool approval request shows the command or input with Approve and Deny.
- R8. **Checks failed** (owned by checks):
  - It shows the command that failed, its exit code (or that it timed out), and the last 20 lines of its output. The full output is one click away.
  - It offers three actions:
    - Reply: sends the agent back to work with the user's message.
    - Retry: runs the same agreed check command again on the current change, without an agent run. While it runs, the ticket shows as running. If the checks pass, the ticket continues as it does after any passing check. If they fail, it returns to Checks failed with the new output.
    - Cancel.
- R9. **Review failed** (owned by review):
  - It shows the blocking findings of the last review, and the acceptance criteria that are not met (missing or changed).
  - It offers Reply and Cancel.
- R10. **PR open** (owned by ship), in this order:
  - (a) Three status rows:
    - Checks: the result of the lab's last check run, or "no checks".
    - Review: "X of Y criteria met" from the last review. If the ticket had no spec, the review's verdict instead.
    - CI: each check from the last CI result the lab read, by name and state (pending, passed, failed or skipped), with when it was read. Before the first read, it says "not checked yet". With no CI at all, it says there is no CI, so the lab will not merge and the user merges on GitHub.
  - (b) The "Decided without you" list from the build summaries, or "none".
  - (c) Changes: a list of the changed files, each with its added and removed line counts, and two links. One opens the PR's files on GitHub (when there is a PR). The other opens the full coloured diff in the lab (while the ticket's working copy still exists). When the change can't be loaded, the screen says why and the GitHub link stays.
  - (d) The actions:
    - **Hold the merge**: turns the PR into a draft on GitHub, so the lab does not merge it.
    - **Ask for a change**: takes the user to the reply box.
  - (e) One muted line with the ticket's total cost, its number of agent runs, and its total agent time.
  - The raw diff and the full spec are not shown on this screen.
- R11. **Hold the merge**:
  - While the PR is a draft (held from the lab or made a draft on GitHub), the PR screen says it is held and offers **Release hold**. Release hold marks the PR ready for review, and auto-merge resumes on the next poll.
  - The whose-turn line reads "Nothing for you: held, it won't merge until you release it".
  - If GitHub rejects Hold or Release, the error is shown and nothing else changes.
  - If the PR has already merged or closed, the screen says so instead of holding it.
- R12. **PR needs you** (owned by ship): the PR screen from R10, with the reason the lab stopped at the top (the lab's last note, for example "CI still fails on the same commit" or "Could not merge"). It offers Reply, plus Hold or Release when they apply.
- R13. **Ready to merge** (the work is finished but not shipped) and **Ship failed** (owned by ship):
  - They show the Changes list (R10 c).
  - They offer the button that exists today: Open pull request, Retry pull request, or Merge into the base branch (the local merge keeps its confirmation).
  - Ship failed also shows the error message.
- R14. **Running, queued, shipping, checking, plan checking, reviewing**:
  - These statuses show one line with the phase and what the agent is doing now: the latest activity, such as the current tool call or "writing…" while text streams in.
  - The line updates live.
  - Queued says the ticket is waiting for a free slot.
- R15. **Finished and stopped statuses** (Merged, PR closed, Done, Failed, Interrupted, Cancelled):
  - They say what happened in one line: merged with a PR link, closed, the error for Failed, or that the user cancelled it.
  - They show the cost line from R10 (e), and the reply box where a follow-up is possible today.

**History**
- R16. History shows the conversation as the drawer shows it today (messages, specs, plans, plan checks, checks, reviews, answered questions and approvals, ship notes, and live streamed text), with these differences:
  - Tool calls are not shown there. They stay in Debug.
  - Thinking is folded.
  - Only the newest version of each document (spec or plan) is unfolded. Earlier versions are folded under a one-line summary with the version number and the feedback that sent it back.
  - Pending decisions appear as read-only records. The user acts on Now.
- R17. History keeps today's scrolling behaviour: it stays at the bottom as new items arrive, if the user was already at the bottom.

**Debug**
- R18. Debug keeps everything it shows today, and adds the ticket's branch and the model tier per phase, which leave the header.

**Header**
- R19. The header no longer shows the branch, the phase and model tier, or the disabled composer with "Answer the card above first". The issue link, the PR link and the ship buttons move to Now (R4, R10, R13).
- R20. Cancel moves into a menu in the header. It shows only for statuses that can be cancelled today, and behaves as Cancel does today.

**Data**
- R21. Each time ship reads an open PR, it keeps the CI result: each check's name and state, and when it was read. The PR screen can then show it, including after the lab restarts.

**Reachability and quality**
- R22. Every action available in the drawer today stays reachable:
  - approve or send back the spec and plan, and edit the check command
  - answer or decline a question, and approve or deny a tool
  - reply, cancel, open, retry or merge the PR, and view the diff
  - open the issue and PR links
  - everything on the Debug tab
- R23. The screens are checked against a real long ticket's data (#27, about 300 items), not only the demo tickets.
- R24. The end-to-end tests that click through the drawer are updated to the new tabs and screens, and they cover each Now screen.

## Acceptance criteria
- AC1. Given a ticket was last viewed on Debug, when the user opens any ticket, then the Now tab is selected.
- AC2. Given a ticket in Approve spec, when it is opened, then the top reads "Your turn: approve the spec" in the attention colour, followed by the title and one muted line with the repo, the issue link and what happens next. The header shows no branch, no model tier and no composer.
- AC3. Given a spec with 14 acceptance criteria, when its review screen shows, then AC1 to AC5 are listed with their ids in monospace, and "Show 9 more" reveals AC6 to AC14. Given a spec with 8 criteria, all 8 show and there is no "Show more" control.
- AC4. Given a long spec, when the user scrolls to its top, then Approve, Send back and the note field are still visible. Clicking Send back with an empty note marks the note field as needing text and sends nothing.
- AC5. Given a plan in review, then its check command is shown in an editable field, and approving sends the edited command. Given the plan check handed the plan over, its findings are shown on the screen.
- AC6. Given a pending question with two sub-questions, then Now shows question 1 with its options, and Next, Back, Other, Send answers and Decline work as they do today. Given a pending Bash approval, then Now shows the command with Approve and Deny.
- AC7. Given Checks failed with 200 lines of output, then Now shows the command, the exit code and the last 20 lines, and the full output opens with one click. When the user clicks Retry, the checks run again with no new agent run. If they pass, the ticket moves on as it does after a passing check. If they fail, Checks failed shows the new output.
- AC8. Given a PR open with a review of 14 of 14 criteria met and CI checks "test (ubuntu)" passed and "test (macos)" pending, then the rows read Checks passed, Review "14 of 14 criteria met", and CI with both checks and their states. Below them come the "Decided without you" list, a Changes list with +/− counts per file and both diff links, Hold the merge and Ask for a change, and a muted line with the total cost, runs and agent time. No raw diff and no spec text appear.
- AC9. Given a PR open whose CI has not been read yet, then the CI row says "not checked yet". Given a repo with no CI, then the CI row says the lab won't merge and the user merges on GitHub.
- AC10. Given a PR open, when the user clicks Hold the merge, then the PR becomes a draft on GitHub, the screen shows it is held with Release hold, and the lab does not merge it even when CI is green. When the user clicks Release hold, the PR is marked ready and the lab merges on a later poll once CI and review have passed. If GitHub returns an error, it is shown and the screen is unchanged.
- AC11. Given the lab has read a PR's CI, when the lab restarts and the ticket is opened, then the CI row still shows each check with its state and when it was read.
- AC12. Given PR needs you because CI still fails on the same commit, then that reason appears at the top of the PR screen, with the reply box.
- AC13. Given a running ticket, then Now shows one line with the phase and current activity, which updates as the agent calls tools or streams text. Given a queued ticket, it says it is waiting for a free slot.
- AC14. Given a merged ticket whose working copy is gone, then Now says it was merged, links the PR, and shows the cost line. The in-lab diff link is not offered, or it says why the diff can't load.
- AC15. Given a ticket whose spec was sent back once, when History is opened, then spec v1 is folded with the feedback that sent it back, spec v2 is unfolded, no tool calls appear, and the tool calls are still listed in Debug.
- AC16. Given a ticket in Approve spec, then there is no reply box on Now or History. Given Checks failed, then the reply box is shown and sending it resumes the session as a follow-up does today.
- AC17. Given a cancellable ticket, then Cancel is inside the header menu and works as Cancel does today. Given a merged ticket, the menu has no Cancel.
- AC18. Given the user is on History when the ticket moves to Approve plan, then the tab stays on History and the Now tab shows a marker until it is opened.
- AC19. Given #27's real data (about 300 items), when the ticket is opened, then what the user has to do is visible on Now without scrolling, and History and Debug render the full record.
- AC20. Every action listed in R22 can be performed in the end-to-end tests through the new screens, and the suite passes.

## Non-goals
- Changing the board, the new-ticket dialog, or how statuses move. The only new actions are Hold, Release hold and Retry for checks.
- Merging a PR from the lab with a button. Merging stays automatic when CI and review pass, or the user merges on GitHub.
- Redesigning the Debug tab, beyond taking the branch and model tier from the header.
- A full diff viewer on the PR screen. The diff opens through its links.
- Tickets other than the selected one. This covers the drawer only.

## Open questions
None
