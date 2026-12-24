# Instruction proposals

## What it does

Apart from the [repo memory](memory.md), which shows a later ticket findings from earlier merged ones, each ticket starts with no memory of earlier ones. After a ticket merges, a short retro reads that ticket's record and, if something went wrong on it, proposes up to three small changes to the repo's own instructions (its `CLAUDE.md`, the files it imports, its existing skills). You decide; nothing changes without your approval.

## When it happens

When a ticket is merged (a pull request merged on GitHub, or a local Merge). Not for closed, cancelled, failed or interrupted tickets, and not for proposal tickets themselves.

It runs only if the record has friction: a review finding, a failed check, a CI fix run, an addressed PR comment, a question you answered, a follow-up message, a spec or plan you sent back, or a conflict resolution. No friction: no run and no cost. It may also decide that nothing is worth proposing; then no ticket appears, and the source ticket's Debug tab shows "Proposed nothing."

## What you see and do

A new ticket, **Instructions from: <ticket>**, appears under **Needs you**. For each change it shows the target file, the exact text, a one-line reason and the evidence from the source ticket's record, and it links to the source ticket.

- **Approve:** the lab writes exactly those changes on the proposal ticket's branch and ships it like any ticket: a pull request on GitHub repos (the evidence is in its description), the Merge button otherwise.
- **Send back:** write feedback ("drop change 2"); the proposal is revised and shown again.
- **Reject:** the ticket stops and no files change.

If the retro fails, the source ticket stays merged and its Debug tab shows the error. The retro's cost counts toward the day's spend. Secrets in logs are redacted before anything is read; the redaction is pattern-based, so check the proposal before approving.

## Settings

`RETRO` (`on` by default; `off` turns it off for all repositories) and `TIER_RETRO` (default `balanced:medium`). See [Configuration](configuration.md) and [Models and effort](models.md).
