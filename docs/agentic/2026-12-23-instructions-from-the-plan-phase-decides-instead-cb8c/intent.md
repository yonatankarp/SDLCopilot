# Intent: Instructions from: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-my0bok6e-cb8c` |
| Created | 2026-12-23 16:03:52 UTC |
| Branch | `agent/instructions-from-the-plan-phase-decides-instead-cb8c` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

The plan told the agent to widen settings.css selectors, which the guard test forbids. That caused a review round and a deviation.

Add:

```

## CSS
- Every selector in `public/css/core/settings.css` must start with `#settings` (guarded by `test/core/ui-style.test.ts`). To share a style with another screen, put it in `base.css`. Do not widen the selector with `:is(...)` and do not copy the rules into a feature stylesheet.
```

Evidence:

- review round 1 finding 1: `test/core/ui-style.test.ts` requires every selector in `settings.css` to start with `#settings`... I moved the six switch rules... into `base.css`

### 2. CLAUDE.md (append)

A stale function name in a design note was flagged in review and came back in later rounds.

Add:

```

## Docs
- When you replace or rename a function, grep `docs/` for its old name and update design notes that still name it (for example `docs/design-notes/steps/09-autonomy.md`).
```

Evidence:

- review round 1 finding 4: The note still names decisions() as the PR copier; prBody now uses decidedSection().

From ticket `t-mxzvf3ad-2096`: The plan phase decides instead of asking
