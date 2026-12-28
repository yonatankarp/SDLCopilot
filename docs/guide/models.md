# Models and effort

## What it does

Each phase (spec, plan, build, review) runs on a model tier with an effort level.

## When it happens

Chosen when the ticket is created; applied per phase.

## What you see and do

- Tiers: strong, balanced, fast, each mapped to a model by `MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST`.
- Defaults per phase: spec and plan `strong:high`, build `balanced:medium`, review `strong:high`. Effort: low, medium, high, xhigh, max.
- Override any phase for one ticket in the New ticket dialog.
- The build runs in a fresh session, from the approved documents alone.
- A phase that runs on Codex ([Reviews by Codex](agents.md)) takes its effort from here, and its model from `CODEX_MODEL`.
- The last fix round runs on the plan's model.

## Settings

`TIER_SPEC`, `TIER_PLAN`, `TIER_BUILD`, `TIER_REVIEW`, `MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST`.

The Report screen's **Tiers per phase** section shows how each tier did, to help you choose these.
