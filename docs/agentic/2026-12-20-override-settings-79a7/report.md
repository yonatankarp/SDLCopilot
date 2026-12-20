# Report: Override settings

As of 2026-12-20 17:30:35 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 24 |
| Running | 37m | 22 |
| Answer needed | 49m | 11 |
| Approve spec | 1m | 1 |
| Checking the plan | 57s | 1 |
| Approve plan | 4m | 1 |
| Running checks | 11m | 9 |
| Reviewing | 8m | 8 |
| Interrupted | not counted (finished) | 1 |
| Security review | 3m | 4 |
| Ready to merge | 1s | 4 |
| Shipping | 9s | 3 |
| PR open | 3m | 3 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 50m | 42% |
| Lab working | 11m | 9% |
| Waiting for you | 55m | 46% |
| Waiting for CI | 3m | 3% |
| Queued | 3s | 0% |
| Total | 1h 59m | 100% |

## Asks

Needed you 34 times: 28 tool asks, 6 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 17 |
| asked you (test change) | 10 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 4 |
| Approve spec | 1 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.36 |
| plan | 1 | 0 | strong (high), opus | $0.65 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 9 | 0 | balanced (medium), sonnet | $2.46 |
| review | 8 | 0 | strong (high), opus | $4.19 |
| security | 4 | 0 | strong (high), opus | $1.89 |

Total: 24 runs, $9.87
