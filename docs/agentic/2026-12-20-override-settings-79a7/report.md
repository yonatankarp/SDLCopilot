# Report: Override settings

As of 2026-12-20 17:43:15 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 29 |
| Running | 38m | 24 |
| Answer needed | 49m | 11 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 13m | 11 |
| Reviewing | 11m | 10 |
| Interrupted | not counted (finished) | 1 |
| Security review | 3m | 5 |
| Ready to merge | 1s | 5 |
| Shipping | 14s | 5 |
| PR open | 10m | 5 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 53m | 40% |
| Lab working | 13m | 10% |
| Waiting for you | 55m | 42% |
| Waiting for CI | 10m | 8% |
| Queued | 3s | 0% |
| Total | 2h 11m | 100% |

## Asks

Needed you 37 times: 30 tool asks, 7 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 19 |
| asked you (test change) | 10 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 5 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 11 | 0 | balanced (medium), sonnet | $2.70 |
| review | 10 | 0 | strong (high), opus | $5.56 |
| security | 5 | 0 | strong (high), opus | $2.37 |

Total: 29 runs, $11.96
