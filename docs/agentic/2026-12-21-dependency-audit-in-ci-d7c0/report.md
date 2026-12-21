# Report: Dependency audit in CI

As of 2026-12-21 09:24:23 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 9 |
| Running | 5m | 6 |
| Answer needed | 14m | 1 |
| Approve spec | 16m | 1 |
| Checking the plan | 54s | 1 |
| Approve plan | 32m | 1 |
| Running checks | 3m | 2 |
| Reviewing | 3m | 2 |
| Decision needed | 5m | 1 |
| Security review | 12s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 9m | 11% |
| Lab working | 3m | 4% |
| Waiting for you | 1h 06m | 85% |
| Waiting for CI | 0s | 0% |
| Queued | 3s | 0% |
| Total | 1h 18m | 100% |

## Asks

Needed you 5 times: 1 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Decision needed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.21 |
| plan | 1 | 0 | strong (high), opus | $0.52 |
| plancheck | 1 | 0 | strong (high), opus | $0.31 |
| build | 3 | 0 | balanced (medium), sonnet | $0.42 |
| review | 2 | 0 | strong (high), opus | $0.71 |
| security | 1 | 0 | strong (high), opus | $0.20 |

Total: 9 runs, $2.37
