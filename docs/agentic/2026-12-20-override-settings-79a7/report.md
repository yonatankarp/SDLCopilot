# Report: Override settings

As of 2026-12-20 16:08:47 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 16 |
| Running | 11m | 15 |
| Answer needed | 5m | 7 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 8m | 6 |
| Reviewing | 5m | 5 |
| Interrupted | not counted (finished) | 1 |
| Security review | 1m | 2 |
| Ready to merge | 0s | 2 |
| Shipping | 4s | 1 |
| PR open | 1m | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 18m | 48% |
| Lab working | 8m | 21% |
| Waiting for you | 10m | 27% |
| Waiting for CI | 1m | 3% |
| Queued | 3s | 0% |
| Total | 37m | 100% |

## Asks

Needed you 26 times: 22 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 15 |
| asked you (test change) | 6 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 2 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 6 | 0 | balanced (medium), sonnet | $1.67 |
| review | 5 | 0 | strong (high), opus | $2.18 |
| security | 2 | 0 | strong (high), opus | $0.86 |

Total: 16 runs, $6.04
