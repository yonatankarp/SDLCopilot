# Intent: Instructions from: Tests first: a test step writes failing tests before the buil

| | |
|---|---|
| Ticket | `t-my679d48-4c58` |
| Created | 2026-12-27 18:46:42 UTC |
| Branch | `agent/instructions-from-tests-first-a-test-step-writes-4c58` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

Adding the tests phase broke app.test.ts and two e2e tests that a rule could have flagged up front.

Add:

```

## New phase
- A new phase adds a column to the steps track. Do not set a `label` that differs from the capitalised phase name: `test/core/app.test.ts` asserts the steps list, and only a differing label is listed. Check that the e2e test "no step name is cut off" still passes at the track's width, and that e2e assertions on `.item.<feature>` match by text, not `.first()`.
```

Evidence:

- check (fix round 1): Removed label: "Tests first" from the tests phase because the steps track lists a label only when it differs from the capitalised phase name; app.test.ts asserts the steps list.
- follow-up: e2e is failing: `.item.testsfirst` `.first()` matched the start card, and the new Tests step column made "Security" not fit in the track.

### 2. CLAUDE.md (append)

A copied constant can drift, and the move to core was not mentioned in the handoff.

Add:

```

## Shared constants
- A feature may not import another feature. If two features need the same constant or helper (for example `docs/agentic`, the artifacts root), move it to `src/core` and import it in both. Do not copy it. Say in the handoff what moved to core.
```

Evidence:

- review round 1 finding 1: `const AUDIT_ROOT = "docs/agentic"` repeats `ARTIFACTS_ROOT`... this constant could move to core too. The handoff should also mention that the shared helpers moved into core.

From ticket `t-my62yu9y-4476`: Tests first: a test step writes failing tests before the build
