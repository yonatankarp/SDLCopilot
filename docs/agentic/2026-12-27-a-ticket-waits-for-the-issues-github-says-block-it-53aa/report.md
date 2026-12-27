# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 18:54:38 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 8.3s | 25 |
| Running | 25m 11s | 14 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 20m 11s | 11 |
| Reviewing | 6m 26s | 6 |
| Review failed | 3m 1s | 1 |
| Security review | 1m 40s | 3 |
| Ready to merge | 38ms | 3 |
| Shipping | 21.2s | 5 |
| PR open | 50m 22s | 4 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 42m 24s | 33% |
| SDLCopilot working | 20m 32s | 16% |
| Waiting for you | 14m 25s | 11% |
| Waiting for CI | 50m 22s | 39% |
| Queued | 8.3s | 0% |
| Total | 2h 8m | 100% |

## Asks

Needed you 20 times: 15 tool asks, 5 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 13 |
| auto-approve: denied without asking | 2 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 3 |
| Approve plan | 1 |
| Review failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 11 | 0 | balanced (medium), sonnet | $3.35 |
| review | 6 | 0 | strong (high), opus | $4.26 |
| security | 3 | 0 | strong (high), opus | $1.28 |

Total: 25 runs, $16.03
