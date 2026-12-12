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
