# Spec and plan gates

## What it does

Two approval points before any code is written.

## When it happens

After you create a ticket: first the spec, then the plan.

## What you see and do

1. **Spec:** what and why, with acceptance criteria. Read it, then **Approve and plan**, or write feedback and **Request changes**; the agent revises.
2. **Plan:** how, plus the check command to run. After an approved spec, a **plan check** reads it first: one row per acceptance criterion, covered or not. All covered and nothing else wrong: the build starts without you. Otherwise the plan waits for you with the check's findings above it: **Approve and build**, or **Request changes** with feedback. A plan you sent back always comes back to you.

Untick "Spec first" in the dialog to skip the spec and start at the plan; with no spec to check it against, the plan always waits for you.

During the build the agent can't ask questions: it decides open details and lists them under "Decided without you" in the pull request.

## Settings

`TIER_SPEC`, `TIER_PLAN`. See [Models and effort](models.md).

## Task lists

The plan also returns an ordered task list: small items, each with the acceptance criteria it helps prove and its own check command. The plan review and `plan.md` show it; you approve or send back the plan and list together, and you can edit only the full check command. With an approved spec, the plan check also flags an acceptance criterion that no item lists and an item without a check command (only for lists of three or more items).

A list of three or more items is built item by item. Each item runs in a fresh session that sees the spec, the plan, the list and `tasks.md`. Then the item's check runs (with the usual fix rounds), and the server commits it to the ticket branch (never the audit trail) as `<product>: <ticket> item N/M: <title>`. The server keeps `tasks.md` in the audit trail with each item's status, commit, last check and a note. After the last item the full check and the review run on the whole change. An item that stops on a turn or budget limit gets one automatic continuation; after that, or after any other failure, the ticket stops at that item and the card says "stopped at item N of M". A retry or message resumes at that item; done items are not run again. Lists of one or two items build in one run, as before.
