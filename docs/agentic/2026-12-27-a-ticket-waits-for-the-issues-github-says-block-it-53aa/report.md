# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 18:57:47 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 8.6s | 27 |
| Running | 25m 57s | 16 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 20m 12s | 13 |
| Reviewing | 6m 26s | 6 |
| Review failed | 3m 1s | 1 |
| Security review | 1m 40s | 3 |
| Ready to merge | 38ms | 3 |
| Shipping | 25.7s | 6 |
| PR open | 52m 39s | 5 |
| Checks failed | 11ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 43m 10s | 33% |
| SDLCopilot working | 20m 37s | 16% |
| Waiting for you | 14m 25s | 11% |
| Waiting for CI | 52m 39s | 40% |
| Queued | 8.6s | 0% |
| Total | 2h 11m | 100% |

## Asks

Needed you 26 times: 20 tool asks, 6 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 16 |
| auto-approve: denied without asking | 4 |

### Gates

| Reason | Count |
|---|---|
| Ready to merge | 3 |
| Approve plan | 1 |
| Review failed | 1 |
| Checks failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 13 | 0 | balanced (medium), sonnet | $3.76 |
| review | 6 | 0 | strong (high), opus | $4.26 |
| security | 3 | 0 | strong (high), opus | $1.28 |

Total: 27 runs, $16.44
