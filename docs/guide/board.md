# The board

## What it does

The page is an inbox: one column of your tickets in four sections, with what needs you first.

## When it happens

Always: it is the front door.

## What you see and do

- **Needs you:** one row per ticket, oldest-waiting first: the title, what is waiting ("the spec is ready: 9 acceptance criteria · waiting 12 min") and one button naming the action ("Review spec", "Answer", "See what failed", "Merge"). Only the oldest-waiting row's button is filled. The button opens the ticket with that decision in view. The count is red when something failed, orange otherwise.
- **Working on it:** queued and running tickets, longest first, with the repo and phase on one line, a thin progress bar once it runs, and how long it has run.
- **On GitHub:** tickets with an open PR, with the PR number and its state.
- **Done this week:** merged tickets since Monday as chips (title and cost); "Show all" reveals those past the first 8.
- **N stopped:** failed, interrupted, cancelled and PR-closed tickets this week, kept apart from done; click to show them.
- Empty sections are hidden, except Needs you ("Nothing needs you").
- **Side menu:** **Tickets** (this board; its badge counts the tickets that need you), **Backlog** (the open GitHub issues you could start: [Starting from a GitHub issue](github-issues.md); its badge counts them) and **Report** ([Report](report.md)). Each screen has its own address (`#backlog`, `#report`), so a reload or a bookmark lands on it. The menu shrinks to icons in a narrow window or while a ticket is open.
- **Header:** a repository filter (remembered across reloads) and "N running · $X today" (all repositories, spend since midnight), then how much of your plan's weekly limit is left, as of the last run (hover it for when it resets; it shows once a run has reported it, and not at all on an API key). A tab is a folder your tickets work in: if you rename or move that folder, its tab says the folder is gone. Pick where it is now and click **Move tickets**: they move there, history included, and the old tab goes away.
- **Ticket drawer:** click a card. The Conversation tab reads like a chat: the agent's work and your approvals in time order, then what is happening now, last (the spec or question waiting for you, with its buttons pinned below). It opens scrolled to that end; a Changes section shows the diff; the Debug tab shows the record of runs ([Debug tab](debug.md)). A follow-up box resumes the session once the run stops.
- **New ticket:** the button opens a dialog: repository, an intent form (or Blank), a title, "Spec first", "Auto-approve" (off unless you tick it: [the ticket runs without stopping for you](gates.md#auto-approve)), and a tier and effort per phase ([Models and effort](models.md)).
- **When a ticket needs you:** the tab's title starts with how many do, e.g. "(2) SDLCopilot". Click **Notify me** in the header once to also get a desktop notification while the tab is in the background; click it to open the ticket.
- **Start it from your own checkout.** The server refuses to start from inside a ticket's worktree: it would run that ticket's code, and the ticket's merge would delete it.

## Settings

None.
