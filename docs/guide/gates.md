# Spec and plan gates

## What it does

Two approval points before any code is written.

## When it happens

After you create a ticket: first the spec, then the plan.

## What you see and do

1. **Spec:** what and why, with acceptance criteria. Read it, then **Approve and plan**, or write feedback and **Send back**; the agent revises.
2. **Plan:** how, plus the check command to run. After an approved spec, a **plan check** reads it first: one row per acceptance criterion, covered or not. All covered and nothing else wrong: the build starts without you. Otherwise the plan waits for you with the check's findings above it. **Send back with these findings** is the main button: one click sends them to the planner (with your note, if you wrote one). **Approve and build** builds it as it is, and **Send back** takes your own feedback. A plan you sent back always comes back to you. The plan shows the list of CI steps the check can't run ("CI only"), and the plan check flags CI steps that are in neither the check command nor that list.

**A ticket that is too big.** The spec can propose a split instead: which part this ticket keeps, and the others. **Split** makes a new issue for each other part (a new ticket, when this one has no issue); **Keep as one** writes the spec again for the whole request. A part marked "After this ticket" builds on the kept one: its issue says "Depends on" this ticket's issue, so the lab waits until that is closed.

**A blocked plan.** When the plan can't be built from the ticket's branch as it is (the code it changes lives on another branch, or it needs access or a decision only you have), the planner says so instead of planning around it. The plan skips the plan check and waits for you, on auto-approve too, with the reason first and no **Approve and build**: the lab refuses to build it. Either name the branch that has the code under **Start from this branch**, or answer in the feedback box and **Send back**. Both write the plan again.

**Start from another branch.** While the spec or plan waits for you, nothing has been built yet, so the ticket can still move: open **Wrong branch? Start from another one** (it is the main action on a blocked plan) and name a branch. The ticket's commits so far (its audit trail) move onto that branch, its pull request will target it, and the spec or plan is written again there. After the build starts, the ticket stays on its branch. API: `POST /api/tickets/<id>/base` with `{"branch": "..."}`.

Untick "Spec first" in the dialog to skip the spec and start at the plan; with no spec to check it against, the plan always waits for you.

During the build the agent can't ask questions: it decides open details and lists them under "Decided without you" in the pull request.

## Auto-approve

Tick **Auto-approve** in the dialog to let one ticket run the whole pipeline without stopping for your approval. It is off by default and applies only to the ticket you make with it.

- **Spec:** approved as soon as it's written.
- **Plan:** the plan check still reads it. A plan it flags goes back to the planner with what the check found, up to 2 times, then it is built anyway; the plan check's card says which. A plan check with no verdict, or a plan with no spec to check against, is built as it is.
- **Questions:** the spec and plan can't ask. Like the build, they decide and list each choice under "Decided without you".
- **Commands outside the sandbox** (and anything else that would ask you) are denied without asking. The agent is told to do without and say what it couldn't do; Debug and the conversation keep the request, marked "denied without asking: auto-approve".
- **Shipping:** as for any ticket, a GitHub repo gets its pull request and the lab merges it once CI and the review pass. A repo without GitHub still waits for you to merge into your checkout.

- **Fix runs** (after failed checks or a review) are told nobody will read a "Needs you" section. If one writes one anyway, the ticket goes on: the checks and review run again, instead of stopping at "Decision needed".

Failures still stop for you: checks still failing after the fix rounds, a failed review, the cost cap, a PR that needs you, a blocked plan, a build that changed no code. [Instruction proposals](instruction-proposals.md) are tickets of their own and still wait for you. The ticket shows **Auto-approve** in its header, and the conversation says what was approved without you.

## Settings

`TIER_SPEC`, `TIER_PLAN`. See [Models and effort](models.md).

## Task lists

The plan also returns an ordered task list: small items, each with the acceptance criteria it helps prove and its own check command. The plan review and `plan.md` show it; you approve or send back the plan and list together, and you can edit only the full check command. With an approved spec, the plan check also flags an acceptance criterion that no item lists and an item without a check command (only for lists of three or more items).

A list of three or more items is built item by item. Each item runs in a fresh session that sees the spec, the plan, the list and `tasks.md`. Then the item's check runs (with the usual fix rounds), and the server commits it to the ticket branch (never the audit trail) as `<product>: <ticket> item N/M: <title>`. The server keeps `tasks.md` in the audit trail with each item's status, commit, last check and a note. After the last item the full check and the review run on the whole change. An item that stops on a turn or budget limit gets one automatic continuation; after that, or after any other failure, the ticket stops at that item and the card says "stopped at item N of M". A retry or message resumes at that item; done items are not run again. Each item that names tests in the plan first gets its own tests-first step: its tests are written, shown to fail and committed before the item is built, and stay protected for the rest of the build. An item with no named tests skips that step, with a note. Lists of one or two items build in one run, as before.
