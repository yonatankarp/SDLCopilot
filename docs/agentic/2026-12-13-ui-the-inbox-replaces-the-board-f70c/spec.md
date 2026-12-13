# Spec: UI: the inbox replaces the board

| | |
|---|---|
| Ticket | `t-mxlh9gwg-f70c` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The home screen is a six-column kanban board with a swimlane per repo. A single user with a handful of tickets sees them spread across the screen, and "Needs you", the only column that asks for action, is third. The cards show internals (unlabelled step dashes, "Next: you", "now", cost) rather than what is waiting and what to do, so deciding what to do next takes more effort than it should. This is one part of #66.

## Requirements
**Layout**
- R1. The home screen is one centred column, at most about 920px wide, made of four sections in this order: **Needs you**, **Working on it**, **On GitHub**, **Done this week**. The six status columns, per-repo lanes (and their fold state), duplicate per-column/per-lane counts, step dashes, "Next: …" lines and "now" labels are removed.
- R2. Every status belongs to exactly one section: statuses in today's "Needs you" group go to Needs you; "Queued" and "Running" go to Working on it; "In review" goes to On GitHub; "Done" and "Stopped" go to Done this week.
- R3. Header: the product name, a segmented repo filter, a muted "N running · $X today" line, and the New ticket button.
  - R3a. The repo filter has an "All" segment plus one segment for each repo that has at least one ticket, named by short repo name. The choice is remembered across reloads. If the remembered repo no longer has tickets, the filter falls back to All.
  - R3b. The filter limits all four sections. The "N running · $X today" line and the browser tab title always cover all repos.
  - R3c. "N running" is the number of tickets whose status is in the Running group (not Queued). "$X today" is the total agent spend since local midnight across all tickets, including spend today on tickets created before today. Both use the same money format as the rest of the page.

**Needs you**
- R4. The heading shows a count of the tickets in it. The count uses the danger tone when any of them is in a danger-toned status, and the attention tone otherwise.
- R5. One row per ticket, oldest-waiting first. Each row shows a dot in the status's tone, the title, one plain-language line, and exactly one action button.
  - The line reads: short repo name · issue number (when the ticket has one) · what is waiting · "waiting <duration>". Examples: "the spec is ready: 9 acceptance criteria · waiting 12 min" and "checks failed 3 times on the same error · waiting 4 min".
  - The button names the action in words, for example "Review spec", "Review plan", "Answer", "See what failed", "Merge".
- R6. "Waiting" is measured from when the ticket entered its current status. That moment is recorded for every status change and survives a server restart. For a ticket that has no recorded moment (it predates this change), the duration uses the best time available, and the row must not fail to render.
- R7. When Needs you is empty, the section still shows, with a calm line such as "Nothing needs you".

**Working on it**
- R8. One row per ticket, longest-running first. Each row shows the title, the short repo name, the phase in words with a thin progress bar (for example "Building · step 3 of 5"), and how long it has been running.
  - "Step n of m" and the bar's fill come from the ticket's position in the same ordered list of phases and steps the page uses today.
  - A queued ticket reads, for example, "Queued · waiting to start", and its time counts from when it was queued.

**On GitHub**
- R9. One row per ticket, oldest-opened first. Each row shows the title, the PR number, one line of state (for example "Review passed · CI 3 of 4 · merges when green"), and the time since the PR opened.
- R9a. If a piece of the state isn't known, it is left out of the line, never shown as blank or "undefined". If nothing is known, the line is the status label.

**Done this week**
- R10. Contains tickets that reached a Done or Stopped status since Monday 00:00 local time. Older finished tickets don't appear on the home screen.
- R11. The section heading shows "N done · M stopped". The "· M stopped" part is left out when M is 0.
- R12. Finished tickets show as chips (title and cost), most recently finished first. Only the first 8 show; a "Show all" control reveals the rest of this week's chips, and that same control collapses them again.
- R13. Stopped tickets don't show as chips by default. Clicking "M stopped" (or "Show all") reveals them as chips, visually marked as stopped, so they can still be opened to retry or follow up.

**Hidden and empty sections**
- R14. Working on it, On GitHub and Done this week are hidden when they're empty under the current filter.
- R15. When there are no tickets at all, the page shows one message: "No tickets yet. Start one with New ticket." In that case Needs you is not shown separately.

**Per-status wording, supplied by features**
- R16. The wording for each status comes from whichever part of the product defines that status: the core for core statuses, and each feature for its own. The home screen never names a specific feature or status. The wording covers:
  - the Needs you line and button label;
  - the Working on it phase words;
  - the On GitHub state line.

  The wording may use the ticket's data, such as the acceptance-criteria count or how many times checks failed on the same error.
- R17. If a status supplies no wording, the row falls back to the status label for the line, and to "Open" for the button. The row still renders.

**Interaction**
- R18. Clicking a row, or a chip, anywhere other than its button opens that ticket, just as clicking a card does today. The open ticket's row is shown as selected.
- R19. A Needs you row's button opens the ticket with the decision it names already in view, for example the spec to approve, the question to answer, or the failure output. The click doesn't also trigger the row's own click.
- R20. Keyboard: each row and chip can be focused, and Enter opens it. The button can be focused on its own, and Enter or Space activates it. Rows and sections have accessible names, so a screen reader announces the section and the ticket.
- R21. The page updates live, without a reload, as tickets change status. Rows move between sections. Waiting and running times refresh at least once a minute.
- R22. Durations read in plain words: "just now" (under 1 min), "12 min", "3 h", "2 d".

**Tests**
- R23. The end-to-end tests that find tickets by column instead find them by section, and they cover the new behaviour.

## Acceptance criteria
- AC1. Given tickets in every status group, when the home screen loads, then it shows the sections in the order Needs you, Working on it, On GitHub, Done this week, in one column no wider than about 920px. It shows no kanban columns, repo lanes, step dashes, "Next: …" text or "now" labels.
- AC2. Given ticket A has waited 12 min in spec review with a 9-criterion spec, and ticket B has waited 4 min after checks failed 3 times on the same error, then Needs you shows "2" in the danger tone. A is listed first, with the line "<repo> · #<issue> · the spec is ready: 9 acceptance criteria · waiting 12 min" and a "Review spec" button. B is listed second, with "… checks failed 3 times on the same error · waiting 4 min" and a "See what failed" button.
- AC3. Given only attention-toned tickets are waiting, then the Needs you count is in the attention tone. Given none are waiting, then the section shows "Nothing needs you" with no count.
- AC4. Given a ticket entered spec review 30 min ago and the server restarts, when the page reloads, then the row still says "waiting 30 min" (give or take a minute), not "just now".
- AC5. Given a row in Needs you, when you click its "Review spec" button, then the ticket opens with the spec approval in view. When you click the row's title instead, then the ticket opens as it does today.
- AC6. Given a ticket in its build phase, which is step 3 of 5 and started 7 min ago, then Working on it shows its title, repo, "Building · step 3 of 5" with a bar about 60% full, and "7 min".
- AC7. Given a ticket with an open PR #42 whose review passed and 3 of 4 checks are green, then On GitHub shows "#42", "Review passed · CI 3 of 4 · merges when green", and the time since the PR opened. Given the CI state is unknown, then the line leaves the CI part out.
- AC8. Given it is Wednesday, with 10 tickets merged since Monday, 1 merged last Friday, and 2 cancelled since Monday, then Done this week reads "10 done · 2 stopped". It shows 8 chips with title and cost, most recent first. "Show all" reveals the other 2. Last Friday's ticket isn't shown. Clicking "2 stopped" reveals the 2 cancelled tickets as stopped-marked chips, and clicking one opens it.
- AC9. Given there are no tickets in Running, Queued or In review, then Working on it and On GitHub are not shown at all.
- AC10. Given no tickets exist, then the page shows only the header and "No tickets yet. Start one with New ticket."
- AC11. Given tickets in repos "alpha" and "beta", then the filter shows All, alpha, beta. Selecting beta shows only beta's tickets in every section, while "N running · $X today" and the tab title still count both repos. After a reload, beta is still selected. Given every beta ticket is later deleted, then the filter shows All.
- AC12. Given 2 tickets are running and $1.20 has been spent today (including $0.50 today on a ticket created yesterday), then the header reads "2 running · $1.20 today", in a muted style.
- AC13. Given a status whose feature supplies no wording, then its Needs you row shows the status label as the line and an "Open" button, and nothing on the page breaks.
- AC14. Given the home screen code, then it contains no feature or feature-status names. Adding a new feature status with wording changes only that feature.
- AC15. Given a running ticket, when it moves to spec review, then its row leaves Working on it and appears in Needs you without a reload. After a minute without other changes, its waiting time has gone up.
- AC16. Using only the keyboard, you can Tab to a row and press Enter to open the ticket, and you can Tab to its button and press Enter or Space to go to the decision.
- AC17. The updated end-to-end tests find tickets by section, and they pass.

## Non-goals
- Changing the ticket view (drawer) itself, beyond opening it with the named decision in view.
- Changing which statuses exist, their tones, or what they allow.
- Showing finished tickets older than this calendar week, or any history or search view.
- A new "New ticket" flow. The button keeps its current behaviour.
- The other parts of #66.

## Open questions
None
