# Repo memory

## What it does

When a ticket is merged, the lab remembers what went wrong on it. Later spec, plan and build sessions in the same repo get the matching notes, so they don't repeat a mistake an earlier ticket already paid for. The notes are context, not instructions.

## What is remembered

- Review findings and security findings, from every round.
- Failed checks and CI fix runs.
- Addressed PR comments and conflict resolutions.
- Questions you answered and follow-up messages.
- A spec or plan you sent back.

Each item keeps the repo, the source ticket's id and title, its kind, where it came from (for example "review round 2 finding 1"), its text, the file it names and the files the ticket changed. Text is redacted the same way as in the retro and cut to 1,000 characters. The same text from one ticket is kept once, at the round where it first appeared.

## When it is recorded

Only when a ticket is Merged: a pull request merged on GitHub (by you or by the lab), or a local Merge. Nothing is recorded for cancelled, failed or interrupted tickets, a PR closed without merge, "Done on GitHub" tickets or instruction-proposal tickets. Recording runs once per ticket and does not depend on `RETRO`. If recording fails, the ticket stays Merged and its record gets an error line. Tickets that merged before the memory existed, or while it was off, are not recorded later.

## How items are picked

Only items from the same repo, from a different ticket that merged. An item matches when:

- **Path match:** it names, or its ticket changed, exactly one of the files of the running ticket (the files changed on its branch so far, plus the paths named in its title, request, spec and plan). A file in the same folder does not count.
- **Keyword match:** its text or its ticket's title shares at least 2 words of 4 or more letters with the title and request of the running ticket. Common words are left out.

Ranking: path matches before keyword-only matches; a match on the item's own file before a match only on its ticket's changed files; more overlapping files, then more shared keywords; then the newer ticket. The same text from several tickets is shown once, from the newest. At most 5 items are added to a session.

## Where it shows

Matching items are added to the session's instructions as a section called "Notes from past merged tickets in this repo". Each shows its kind, its source ticket and reference, the files that matched and its text. Spec, plan and build sessions get it, including revisions, fix runs, CI fix, PR comment, conflict and follow-up runs. Review, security review, plan check, visual check, retro and ship sessions do not.

The ticket's Debug tab shows a line "Added by memory" with its size. When nothing matches, there is no section and no line. If recall fails, the session starts without memory.

## Settings

`MEMORY` (`on` by default; `off` turns off both recording and recall). A saved change applies at once, with no restart. See [Configuration](configuration.md).
