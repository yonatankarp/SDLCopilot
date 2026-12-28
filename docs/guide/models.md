# Models and effort

## What it does

Each phase (spec, plan, build, review and so on) runs on a model you choose. A phase picks a **tier** (strong, balanced or fast) and an **effort**, and each tier stands for one Claude model. The review and the security review can also run on OpenAI's Codex.

## When it happens

A ticket takes its models when you create it and keeps them. The choice of Codex is read at each run, so it reaches tickets already going too.

## What you see and do

Find what you want to change:

| I want to… | Change | Where |
|---|---|---|
| use another model for one ticket | the phase's tier and effort | New ticket dialog |
| use another tier for a phase, on every new ticket | `TIER_<PHASE>` | Settings, **Models** |
| use another Claude model for a tier | `MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST` | Settings, **Models** |
| have Codex do a review | `AGENT_REVIEW`, `AGENT_SECURITY` | Settings, **Agents** |
| use another OpenAI model for Codex | `CODEX_MODEL` | Settings, **Agents** |

Every one of these except the first can also be a start flag or an environment variable. A value saved in Settings wins over both.

### Examples

**Build on the strong tier, and plan with less effort:**

```
npm start -- --tier-build=strong:high --tier-plan=strong:medium
```

**Pin a tier to one exact model.** Use an alias (`opus`, `sonnet`, `haiku`) or a full model id:

```
npm start -- --model-balanced=<model id>
```

**Let another vendor check Claude's work.** Install Codex and sign in once ([Reviews by Codex](agents.md)), then:

```
npm start -- --agent-review=codex --agent-security=codex
```

### Which phase can run on what

| Phase | Default | Claude | Codex |
|---|---|---|---|
| Spec, plan, plan check | strong, high | yes | no |
| Tests first, build | balanced, medium | yes | no |
| Review, security review | strong, high | yes | yes |
| Retro | balanced, medium | yes | no |

Effort is low, medium, high, xhigh or max. The last fix round runs on the plan's model.

Codex takes its effort from the phase, but not its model: it runs on `CODEX_MODEL` whatever the tier. If your OpenAI account doesn't offer that model or effort, the review stops and lists what it does offer.

Other vendors can't be chosen yet. Adding one means writing an adapter: see [the design note](../design-notes/steps/13-agents.md).

### Did it help?

The Report screen's **Tiers per phase** section shows how each tier did: first-pass rate, average fix rounds and cost.

## Settings

`TIER_SPEC`, `TIER_PLAN`, `TIER_PLANCHECK`, `TIER_TESTS`, `TIER_BUILD`, `TIER_REVIEW`, `TIER_SECURITY`, `TIER_RETRO`, `MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST`, `AGENT_REVIEW`, `AGENT_SECURITY`, `CODEX_MODEL`. Defaults and limits: [Configuration](configuration.md).
