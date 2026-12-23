# Report: The plan phase decides instead of asking

As of 2026-12-23 13:56:54 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6s | 13 |
| Running | 22m | 11 |
| Answer needed | 3m | 2 |
| Approve spec | 3m | 2 |
| Checking the plan | 3m | 1 |
| Approve plan | 0s | 1 |
| Running checks | 9m | 5 |
| Checks failed | 3h 31m | 1 |
| Decision needed | 1h 15m | 1 |
| Reviewing | 3m | 2 |
| Security review | 13s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 27m | 8% |
| Lab working | 9m | 3% |
| Waiting for you | 4h 52m | 89% |
| Waiting for CI | 0s | 0% |
| Queued | 6s | 0% |
| Total | 5h 28m | 100% |

## Asks

Needed you 13 times: 7 tool asks, 6 gates.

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
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 2 | 0 | strong (high), opus | $0.73 |
| plan | 1 | 0 | strong (high), opus | $2.33 |
| plancheck | 1 | 0 | strong (high), opus | $1.01 |
| build | 6 | 0 | balanced (medium), sonnet | $2.34 |
| review | 2 | 0 | strong (high), opus | $1.52 |
| security | 1 | 0 | strong (high), opus | $0.35 |

Total: 13 runs, $8.29
