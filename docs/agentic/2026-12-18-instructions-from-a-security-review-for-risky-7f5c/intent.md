# Intent: Instructions from: A security review for risky changes

| | |
|---|---|
| Ticket | `t-mxt54phg-7f5c` |
| Created | 2026-12-18 15:26:04 UTC |
| Branch | `agent/instructions-from-a-security-review-for-risky-7f5c` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet, security: strong (high), opus |

### 1. CLAUDE.md (append)

The test was loosened to accept the generic 'failed' status, and review blocked it three times.

Add:

```
## Acceptance criteria
- If code does not meet a named AC or plan test (for example a specific status), fix the code. Do not change the test to accept the current behaviour.
```

Evidence:

- review round 1 finding 1: The test's third case instead awaits statusIs("failed")... Fix: map a thrown error ... then make the test assert security_failed.
- review round 1 finding 6: AC13 is changed ... The test was changed to accept 'failed'.
- review round 1 finding 7: The throwing-query case asserts status 'failed', not 'security_failed'

### 2. CLAUDE.md (append)

Copied follow-up logic could drift from the original, and the same finding came back in three review rounds.

Add:

```
## Reuse
- When the plan says to import a helper or type from another module (for example followUp from ../review/prompts.ts), import it. Do not paste a copy. Put imports at the top of the file. If the import is really not allowed, say so in the handoff.
```

Evidence:

- review round 1 finding 4: The plan says to import FollowedUp and followUp from ../review/prompts.ts. Instead this file redefines Handoff, FollowUp, FollowedUp and a private followUp
- review round 2 finding 3: Copies review's Handoff, FollowUp, FollowedUp and followUp instead of importing them as the plan says; an import sits in the middle of the file

### 3. CLAUDE.md (append)

The e2e CI run failed because the fake model did not handle the new schema.

Add:

```
## E2E
- When you add a new review-like phase or output schema, update the e2e fake model so it answers that schema. Do this in the same change, or CI e2e fails.
```

Evidence:

- CI failure on f0da9d72b1f08f394f26d2b6060314df85f677f7: CI failed (e2e). The fake model answers review schemas; it probably doesn't handle the new schema.

From ticket `t-mxsv69sb-55e2`: A security review for risky changes
