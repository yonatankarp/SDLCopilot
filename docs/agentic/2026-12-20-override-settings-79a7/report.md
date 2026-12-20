# Report: Override settings

As of 2026-12-20 17:49:49 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 32 |
| Running | 39m | 25 |
| Answer needed | 49m | 11 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 14m | 12 |
| Reviewing | 12m | 11 |
| Interrupted | not counted (finished) | 1 |
| Security review | 4m | 6 |
| Ready to merge | 1s | 6 |
| Shipping | 16s | 6 |
| PR open | 14m | 6 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 55m | 40% |
| Lab working | 14m | 10% |
| Waiting for you | 55m | 40% |
| Waiting for CI | 14m | 10% |
| Queued | 3s | 0% |
| Total | 2h 18m | 100% |

## Asks

Needed you 38 times: 30 tool asks, 8 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 19 |
| asked you (test change) | 10 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 6 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 12 | 0 | balanced (medium), sonnet | $2.86 |
| review | 11 | 0 | strong (high), opus | $6.22 |
| security | 6 | 0 | strong (high), opus | $2.80 |

Total: 32 runs, $13.20
