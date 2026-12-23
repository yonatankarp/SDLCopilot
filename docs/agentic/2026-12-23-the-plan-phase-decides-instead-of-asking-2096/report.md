# Report: The plan phase decides instead of asking

As of 2026-12-23 08:56:51 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6s | 6 |
| Running | 17m | 7 |
| Answer needed | 3m | 2 |
| Approve spec | 3m | 2 |
| Checking the plan | 3m | 1 |
| Approve plan | 0s | 1 |
| Running checks | 2m | 2 |
| Checks failed | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 20m | 69% |
| Lab working | 2m | 9% |
| Waiting for you | 6m | 22% |
| Waiting for CI | 0s | 0% |
| Queued | 6s | 0% |
| Total | 28m | 100% |

## Asks

Needed you 10 times: 6 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 4 |
| The agent asked a question | 2 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 2 |
| Approve plan | 1 |
| Checks failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 2 | 0 | strong (high), opus | $0.73 |
| plan | 1 | 0 | strong (high), opus | $2.33 |
| plancheck | 1 | 0 | strong (high), opus | $1.01 |
| build | 2 | 0 | balanced (medium), sonnet | $0.93 |

Total: 6 runs, $5.00
