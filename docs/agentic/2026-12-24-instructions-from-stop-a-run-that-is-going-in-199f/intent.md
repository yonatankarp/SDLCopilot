# Intent: Instructions from: Stop a run that is going in circles: the same failing command

| | |
|---|---|
| Ticket | `t-my1qdv6s-199f` |
| Created | 2026-12-24 15:43:14 UTC |
| Branch | `agent/instructions-from-stop-a-run-that-is-going-in-199f` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

Stop card showed raw backticks because plain text was used instead of md().

Add:

```

## UI text
- Text a feature or the server writes for a card (for example a stop reason) can contain markdown backticks. Render it with `md()` like user and assistant cards, not as plain text, so the backticks do not show.
```

Evidence:

- review round 1 finding 2: The stop card shows raw backticks: registerItem("stopped") and the "Why it stopped" <p> put stop.text in as plain text; user and assistant cards go through md().

### 2. CLAUDE.md (append)

A test passed even if the stopped run's cost was dropped.

Add:

```

## Test strength
- When a fake reports a running total (for example `total_cost_usd` for the whole session), do not assert only the final value. Also assert an intermediate value that fails if the earlier step were dropped (for example `costUsd >= 0.02` right after the trip).
```

Evidence:

- review round 1 finding 1: costUsd === 0.04 holds whether or not the stopped run's $0.02 was added... check costUsd >= 0.02 right after the trip.

From ticket `t-my1fib20-ac40`: Stop a run that is going in circles: the same failing command, or the same file edited back and forth
