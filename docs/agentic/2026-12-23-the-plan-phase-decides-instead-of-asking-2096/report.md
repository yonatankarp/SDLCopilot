# Report: The plan phase decides instead of asking

As of 2026-12-23 12:31:29 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6s | 8 |
| Running | 18m | 9 |
| Answer needed | 3m | 2 |
| Approve spec | 3m | 2 |
| Checking the plan | 3m | 1 |
| Approve plan | 0s | 1 |
| Running checks | 5m | 3 |
| Checks failed | 3h 31m | 1 |
| Decision needed | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 20m | 8% |
| Lab working | 5m | 2% |
| Waiting for you | 3h 37m | 89% |
| Waiting for CI | 0s | 0% |
| Queued | 6s | 0% |
| Total | 4h 03m | 100% |

## Asks

Needed you 12 times: 7 tool asks, 5 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 5 |
| The agent asked a question | 2 |

### Gates

| Reason | Count |
|---|---|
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
| build | 4 | 0 | balanced (medium), sonnet | $1.52 |

Total: 8 runs, $5.59
