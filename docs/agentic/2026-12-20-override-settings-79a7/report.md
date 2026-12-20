# Report: Override settings

As of 2026-12-20 16:13:35 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 19 |
| Running | 12m | 16 |
| Answer needed | 5m | 7 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 9m | 7 |
| Reviewing | 6m | 6 |
| Interrupted | not counted (finished) | 1 |
| Security review | 2m | 3 |
| Ready to merge | 0s | 3 |
| Shipping | 7s | 2 |
| PR open | 2m | 2 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 21m | 51% |
| Lab working | 9m | 21% |
| Waiting for you | 10m | 24% |
| Waiting for CI | 2m | 4% |
| Queued | 3s | 0% |
| Total | 42m | 100% |

## Asks

Needed you 27 times: 22 tool asks, 5 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 15 |
| asked you (test change) | 6 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 3 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 7 | 0 | balanced (medium), sonnet | $1.85 |
| review | 6 | 0 | strong (high), opus | $2.86 |
| security | 3 | 0 | strong (high), opus | $1.30 |

Total: 19 runs, $7.34
