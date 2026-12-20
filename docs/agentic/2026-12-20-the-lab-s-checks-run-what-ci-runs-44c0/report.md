# Report: The lab's checks run what CI runs

As of 2026-12-20 15:43:34 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 9 |
| Running | 8m | 5 |
| Answer needed | 2m | 1 |
| Approve spec | 5s | 1 |
| Checking the plan | 55s | 1 |
| Approve plan | 6m | 1 |
| Running checks | 2m | 2 |
| Reviewing | 1m | 2 |
| Security review | 16s | 2 |
| Ready to merge | 0s | 2 |
| Shipping | 4s | 1 |
| PR open | 4m | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 10m | 41% |
| Lab working | 2m | 9% |
| Waiting for you | 9m | 34% |
| Waiting for CI | 4m | 16% |
| Queued | 3s | 0% |
| Total | 25m | 100% |

## Asks

Needed you 6 times: 2 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 1 |
| Sandboxed Bash the SDK flagged | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 2 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.40 |
| plan | 1 | 0 | strong (high), opus | $0.74 |
| plancheck | 1 | 0 | strong (high), opus | $0.44 |
| build | 2 | 0 | balanced (medium), sonnet | $0.48 |
| review | 2 | 0 | strong (high), opus | $0.65 |
| security | 2 | 0 | strong (high), opus | $0.38 |

Total: 9 runs, $3.10
