# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 18:09:13 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 7.6s | 21 |
| Running | 22m 39s | 12 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 16m 18s | 9 |
| Reviewing | 5m 48s | 5 |
| Review failed | 3m 1s | 1 |
| Security review | 1m 2s | 2 |
| Ready to merge | 24ms | 2 |
| Shipping | 11.9s | 3 |
| PR open | 12m 48s | 2 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 38m 35s | 47% |
| SDLCopilot working | 16m 30s | 20% |
| Waiting for you | 14m 25s | 17% |
| Waiting for CI | 12m 48s | 16% |
| Queued | 7.6s | 0% |
| Total | 1h 22m | 100% |

## Asks

Needed you 18 times: 14 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 12 |
| auto-approve: denied without asking | 2 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 2 |
| Approve plan | 1 |
| Review failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 9 | 0 | balanced (medium), sonnet | $3.00 |
| review | 5 | 0 | strong (high), opus | $3.67 |
| security | 2 | 0 | strong (high), opus | $0.81 |

Total: 21 runs, $14.62
