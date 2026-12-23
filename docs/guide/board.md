# The board

## What it does

The page is an inbox: a summary on top, then your tickets in sections, with what needs you first.

## When it happens

Always: it is the front door.

## What you see and do

- **Summary:** four tiles: how many tickets need you (and how many of those failed, wait for an answer, or are ready to merge), how many run (and how many are queued), how many pull requests are open, and what today cost across all repositories, with how much of your plan's weekly limit is left as of the last run (hover it for when it resets; it shows once a run has reported it, and not at all on an API key).
- **Needs you:** grouped by what it asks of you: **Something failed** (red), **Waiting for your answer** (blue: a spec, a plan, a question) and **Ready to merge** (green), oldest-waiting first in each. A row has an icon in its group's colour, the title, the repo, what is waiting ("the spec is ready: 9 acceptance criteria"), how long it has waited, and one button naming the action ("Approve spec", "Answer", "See what failed", "Merge"). Only the oldest-waiting row's button is filled. The button opens the ticket with that decision in view; for a failure, the cursor goes to the reply box.
- **Working on it:** queued and running tickets, longest first, with the repo, the phase and how long it has run. A running ticket shows the phases by name (Spec, Plan, Plan check, Build, Review, Security, Retro, Ship), with the current one in bold; a queued one says it waits for a free slot.
- **On GitHub:** tickets with an open PR, with the PR number and its state. On a wide window it sits beside Working on it.
- **Claude Code:** the Claude Code sessions running on this computer (desktop app and CLI), read only, so you see every agent in one place. **Needs you** (waiting for your answer or approval) and **Working** (running a turn) list each session with its name, repo, current step ("Step 2 of 5 · Run the tests") and how long it has been in that state, with its task list as a track; click a session to see every step. Idle sessions are folded into one line ("4 idle") until you open it. Sessions started through the Agent SDK (this lab's own agents, which are tickets already, and background helpers) are hidden and counted. It reads `sessions/` and the session transcripts in Claude Code's config folder (`CLAUDE_CONFIG_DIR`, or `~/.claude`) every 10 seconds; the section is hidden when none run. Those files are Claude Code's own, undocumented: if a Claude Code update changes them, sessions or their steps may stop showing, while the rest of the board works as before.
- **Done this week:** merged tickets since Monday as chips (title and cost); "Show all" reveals those past the first 8.
- **N stopped:** cancelled and PR-closed tickets this week, kept apart from done; click to show them. A failed or interrupted ticket is not here: it is your turn, under **Something failed**, with **Retry**.
- Empty sections are hidden, except Needs you ("Nothing needs you").
- **Side menu:** **Tickets** (this board; its badge counts the tickets that need you), **Backlog** (the open GitHub issues you could start: [Starting from a GitHub issue](github-issues.md); its badge counts them) and **Report** ([Report](report.md)). Each screen has its own address (`#backlog`, `#report`), so a reload or a bookmark lands on it. The menu shrinks to icons in a narrow window or while a ticket is open.
- **Header:** a repository filter (remembered across reloads; the sections and the first three tiles follow it). A tab is a folder your tickets work in: if you rename or move that folder, its tab says the folder is gone. Pick where it is now and click **Move tickets**: they move there, history included, and the old tab goes away.
- **Ticket drawer:** click a card. The head has the title, the repo, the same phase track (the step that failed in red), and a banner saying whose turn it is and what happens next: blue when you need to act, red for a failure, grey when it's the lab's. The Conversation tab reads like a chat: the agent's work and your approvals in time order, then what is happening now, last (the spec or question waiting for you, with its buttons pinned below). It opens scrolled to that end; a Changes section shows the diff; the Debug tab shows the record of runs ([Debug tab](debug.md)). A follow-up box resumes the session once the run stops; it is the one place to reply, with the screen's other buttons (Retry, Cancel, Hold the merge, Merge) under it. A running step says how long it has run. **Retry** (a failed or interrupted ticket) and **Resume** (a cancelled one) send a message on the ticket's own session, so it goes on from where it stopped. **Cancel** asks first, in the page; a cancelled ticket keeps its worktree and session, so Resume or a reply picks it up again. An action that fails says why under its buttons. The spec and plan screens say under **Approve** what happens next, up to the merge.
- **New ticket:** the button opens a dialog: repository (one with no ticket yet offers a [setup ticket](repositories.md#a-repo-new-to-the-lab) first), an intent form (or Blank), a title, "Spec first", "Auto-approve" (off unless you tick it: [the ticket runs without stopping for you](gates.md#auto-approve)), each with a line on what it does, and under **More: base branch and models** the branch to start from and a tier and effort per phase ([Models and effort](models.md)).
- **When a ticket needs you:** the tab's title starts with how many do, e.g. "(2) SDLCopilot". Click **Notify me** in the header once to also get a desktop notification while the tab is in the background; click it to open the ticket.
- **Start it from your own checkout.** The server refuses to start from inside a ticket's worktree: it would run that ticket's code, and the ticket's merge would delete it.

## Settings

None.
