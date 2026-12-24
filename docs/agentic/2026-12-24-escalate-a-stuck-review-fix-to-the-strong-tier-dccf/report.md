# Report: Escalate a stuck review fix to the strong tier before stopping

As of 2026-12-24 15:50:34 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6.3s | 11 |
| Running | 7m 2s | 9 |
| Answer needed | 1m 34s | 1 |
| Split the ticket? | 49.8s | 1 |
| Approve spec | 35.8s | 1 |
| Checking the plan | 2m 47s | 1 |
| Approve plan | 14m 7s | 1 |
| Running checks | 7m 28s | 6 |
| Reviewing | 1m 20s | 2 |
| Ready to merge | 45ms | 2 |
| Shipping | 14.7s | 4 |
| PR open | 4h 32m | 3 |
| Ready to merge | 3m 18s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 11m 8s | 4% |
| SDLCopilot working | 7m 42s | 2% |
| Waiting for you | 20m 24s | 7% |
| Waiting for CI | 4h 32m | 87% |
| Queued | 6.3s | 0% |
| Total | 5h 11m | 100% |

## Asks

Needed you 9 times: 3 tool asks, 6 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 2 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 3 |
| Split the ticket? | 1 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $1.13 |
| plancheck | 1 | 0 | strong (high), opus | $1.01 |
| build | 6 | 0 | balanced (medium), sonnet | $0.65 |
| review | 2 | 0 | strong (high), opus | $0.85 |

Total: 11 runs, $4.01
