# Intent: Instructions from: Repo memory: give a ticket the findings and friction from pas

| | |
|---|---|
| Ticket | `t-my1p9p6j-6290` |
| Created | 2026-12-24 15:12:00 UTC |
| Branch | `agent/instructions-from-repo-memory-give-a-ticket-the-6290` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

The AC4 test used data that did not match the plan's description, so reviewers raised the same blocking finding in 3 rounds.

Add:

```

## Test data
- When the plan describes a test's data (for example "two follow-ups that match by keywords only"), build data that really has that property. Check that no other field makes it match another way (for example the ticket's changed files). Also assert the source reference the AC names, not only the ticket id.
```

Evidence:

- review round 1 finding 1: The plan says the AC4 test uses 'two follow-ups that match by keywords only'... t-a's changed files make the follow-ups path matches... path-before-keyword ranking is untested... not that each line names its source reference.
- review round 3 finding 1: The same blocking finding was raised again in round 3, and the assistant then rewrote the AC4 test with the keyword-only follow-ups on a separate ticket t-k.
- review round 2 finding 4: the AC4 test has no keyword-only items, since t-a's changed files make the follow-ups path matches, and it does not assert each item's source reference

From ticket `t-my1fnuc8-e742`: Repo memory: give a ticket the findings and friction from past tickets that touched the same files
