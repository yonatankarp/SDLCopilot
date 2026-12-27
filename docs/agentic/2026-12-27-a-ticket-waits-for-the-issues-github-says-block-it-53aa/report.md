# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:52:02 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 7.2s | 18 |
| Running | 22m 4s | 11 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 14m 33s | 8 |
| Reviewing | 4m 31s | 4 |
| Review failed | 3m 1s | 1 |
| Security review | 28.3s | 1 |
| Ready to merge | 12ms | 1 |
| Shipping | 5ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 36m 10s | 55% |
| SDLCopilot working | 14m 33s | 22% |
| Waiting for you | 14m 25s | 22% |
| Waiting for CI | 0s | 0% |
| Queued | 7.2s | 0% |
| Total | 1h 5m | 100% |

## Asks

Needed you 16 times: 13 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 12 |
| auto-approve: denied without asking | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 1 |
| Review failed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 8 | 0 | balanced (medium), sonnet | $2.72 |
| review | 4 | 0 | strong (high), opus | $2.84 |
| security | 1 | 0 | strong (high), opus | $0.40 |

Total: 18 runs, $13.11
