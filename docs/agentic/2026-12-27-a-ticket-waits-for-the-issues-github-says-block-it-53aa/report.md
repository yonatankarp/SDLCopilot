# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:45:38 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6.8s | 15 |
| Running | 21m 39s | 10 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 12m 56s | 7 |
| Reviewing | 3m 38s | 3 |
| Review failed | 5ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 34m 24s | 58% |
| SDLCopilot working | 12m 56s | 22% |
| Waiting for you | 11m 24s | 19% |
| Waiting for CI | 0s | 0% |
| Queued | 6.8s | 0% |
| Total | 58m 51s | 100% |

## Asks

Needed you 14 times: 12 tool asks, 2 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 11 |
| auto-approve: denied without asking | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 1 |
| Review failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 7 | 0 | balanced (medium), sonnet | $2.60 |
| review | 3 | 0 | strong (high), opus | $2.16 |

Total: 15 runs, $11.90
