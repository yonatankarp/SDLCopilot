# Report: Escalate a stuck review fix to the strong tier before stopping

As of 2026-12-24 11:09:30 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.8s | 8 |
| Running | 6m 25s | 7 |
| Answer needed | 1m 34s | 1 |
| Split the ticket? | 49.8s | 1 |
| Approve spec | 35.8s | 1 |
| Checking the plan | 2m 47s | 1 |
| Approve plan | 14m 7s | 1 |
| Running checks | 2m 46s | 4 |
| Reviewing | 53.8s | 1 |
| Ready to merge | 18ms | 1 |
| Shipping | 2ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 10m 6s | 34% |
| SDLCopilot working | 2m 46s | 9% |
| Waiting for you | 17m 6s | 57% |
| Waiting for CI | 0s | 0% |
| Queued | 5.8s | 0% |
| Total | 30m 4s | 100% |

## Asks

Needed you 7 times: 3 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 2 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Split the ticket? | 1 |
| Approve spec | 1 |
| Approve plan | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $1.13 |
| plancheck | 1 | 0 | strong (high), opus | $1.01 |
| build | 4 | 0 | balanced (medium), sonnet | $0.47 |
| review | 1 | 0 | strong (high), opus | $0.40 |

Total: 8 runs, $3.38
