# Report: Override settings

As of 2026-12-20 16:00:54 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 11 |
| Running | 9m | 13 |
| Answer needed | 5m | 7 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 6m | 4 |
| Reviewing | 3m | 3 |
| Interrupted | not counted (finished) | 1 |
| Security review | 33s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 13m | 46% |
| Lab working | 6m | 20% |
| Waiting for you | 10m | 34% |
| Waiting for CI | 0s | 0% |
| Queued | 3s | 0% |
| Total | 29m | 100% |

## Asks

Needed you 22 times: 19 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 12 |
| asked you (test change) | 6 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 4 | 0 | balanced (medium), sonnet | $1.33 |
| review | 3 | 0 | strong (high), opus | $1.08 |
| security | 1 | 0 | strong (high), opus | $0.41 |

Total: 11 runs, $4.14
