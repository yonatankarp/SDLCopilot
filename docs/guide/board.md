# The board

## What it does

The page is a kanban board of your tickets.

## When it happens

Always: it is the front door.

## What you see and do

- **Columns:** a card moves by itself as its ticket's status changes.
  - **Queued:** waiting for its turn.
  - **Running:** the lab is working (including shipping).
  - **Needs you:** you act: approve a spec or plan, answer a question, or merge. "Ready to merge" is a built ticket on a local repo.
  - **In review:** the PR is open on GitHub and waits for review ("PR open").
  - **Done:** merged tickets only.
  - **Stopped:** failed, interrupted, cancelled, or the PR closed without merging.
- **Who acts next:** every card says "Next: you", "Next: the lab" or "Next: GitHub review"; the pill says what to do.
- **Swimlanes:** the board has a swimlane per repository.
- **Cards:** a status pill (for example "Approve spec", "Answer needed", "PR open"), the title, a progress bar, the repository, the age and the cost.
- **Ticket drawer:** click a card. The Conversation tab shows the agent's work, your approvals and the decision waiting for you, pinned; a Changes section shows the diff; the Debug tab shows the record of runs ([Debug tab](debug.md)). A follow-up box resumes the session once the run stops.
- **New ticket:** the button opens a dialog: repository, an intent form (or Blank), a title, "Spec first", and a tier and effort per phase ([Models and effort](models.md)).
- **Filter:** the select in the header shows one repository's tickets, or all.
- **When a ticket needs you:** the tab's title starts with how many do, e.g. "(2) SDLCopilot". Click **Notify me** in the header once to also get a desktop notification while the tab is in the background; click it to open the ticket.
- **Start it from your own checkout.** The server refuses to start from inside a ticket's worktree: it would run that ticket's code, and the ticket's merge would delete it.

## Settings

None.
