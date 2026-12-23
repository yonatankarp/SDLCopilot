# Report: The plan phase decides instead of asking

As of 2026-12-23 15:03:09 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6s | 16 |
| Running | 22m | 12 |
| Answer needed | 3m | 2 |
| Approve spec | 3m | 2 |
| Checking the plan | 3m | 1 |
| Approve plan | 0s | 1 |
| Running checks | 12m | 6 |
| Checks failed | 3h 31m | 1 |
| Decision needed | 1h 15m | 1 |
| Reviewing | 3m | 3 |
| Security review | 26s | 2 |
| Ready to merge | 0s | 2 |
| Shipping | 23s | 5 |
| PR open | 13m | 4 |
| Ready to merge | 49m | 3 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 29m | 7% |
| Lab working | 12m | 3% |
| Waiting for you | 5h 41m | 86% |
| Waiting for CI | 13m | 3% |
| Queued | 6s | 0% |
| Total | 6h 35m | 100% |

## Asks

Needed you 18 times: 8 tool asks, 10 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 6 |
| The agent asked a question | 2 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 5 |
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
| build | 7 | 0 | balanced (medium), sonnet | $3.07 |
| review | 3 | 0 | strong (high), opus | $2.55 |
| security | 2 | 0 | strong (high), opus | $0.70 |

Total: 16 runs, $10.39
