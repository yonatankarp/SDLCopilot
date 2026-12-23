# Report: The plan phase decides instead of asking

As of 2026-12-23 15:14:22 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6s | 19 |
| Running | 23m | 13 |
| Answer needed | 3m | 2 |
| Approve spec | 3m | 2 |
| Checking the plan | 3m | 1 |
| Approve plan | 0s | 1 |
| Running checks | 14m | 7 |
| Checks failed | 3h 31m | 1 |
| Decision needed | 1h 15m | 1 |
| Reviewing | 4m | 4 |
| Security review | 37s | 3 |
| Ready to merge | 1s | 3 |
| Shipping | 28s | 7 |
| PR open | 21m | 5 |
| Ready to merge | 49m | 3 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 30m | 7% |
| Lab working | 14m | 4% |
| Waiting for you | 5h 41m | 84% |
| Waiting for CI | 21m | 5% |
| Queued | 6s | 0% |
| Total | 6h 46m | 100% |

## Asks

Needed you 19 times: 8 tool asks, 11 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 6 |
| The agent asked a question | 2 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 6 |
| Approve spec | 2 |
| Approve plan | 1 |
| Checks failed | 1 |
| Decision needed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 2 | 0 | strong (high), opus | $0.73 |
| plan | 1 | 0 | strong (high), opus | $2.33 |
| plancheck | 1 | 0 | strong (high), opus | $1.01 |
| build | 8 | 0 | balanced (medium), sonnet | $3.16 |
| review | 4 | 0 | strong (high), opus | $3.10 |
| security | 3 | 0 | strong (high), opus | $1.00 |

Total: 19 runs, $11.33
