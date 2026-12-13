# The board

## What it does

The page is an inbox: one column of your tickets in four sections, with what needs you first.

## When it happens

Always: it is the front door.

## What you see and do

- **Needs you:** one row per ticket, oldest-waiting first: the title, what is waiting ("the spec is ready: 9 acceptance criteria · waiting 12 min") and one button naming the action ("Review spec", "Answer", "See what failed", "Merge"). The button opens the ticket with that decision in view. The count is red when something failed, orange otherwise.
- **Working on it:** queued and running tickets, longest first, with the phase in words, a thin progress bar and how long it has run.
- **On GitHub:** tickets with an open PR, with the PR number and its state.
- **Done this week:** merged tickets since Monday as chips (title and cost); "Show all" reveals those past the first 8. Stopped tickets (failed, interrupted, cancelled, PR closed) show when you click "N stopped".
- Empty sections are hidden, except Needs you ("Nothing needs you").
- **Header:** a repository filter (remembered across reloads) and "N running · $X today" (all repositories, spend since midnight).
- **Ticket drawer:** click a card. The Conversation tab shows the agent's work, your approvals and the decision waiting for you, pinned; a Changes section shows the diff; the Debug tab shows the record of runs ([Debug tab](debug.md)). A follow-up box resumes the session once the run stops.
- **New ticket:** the button opens a dialog: repository, an intent form (or Blank), a title, "Spec first", and a tier and effort per phase ([Models and effort](models.md)).
- **When a ticket needs you:** the tab's title starts with how many do, e.g. "(2) SDLCopilot". Click **Notify me** in the header once to also get a desktop notification while the tab is in the background; click it to open the ticket.
- **Start it from your own checkout.** The server refuses to start from inside a ticket's worktree: it would run that ticket's code, and the ticket's merge would delete it.

## Settings

None.
