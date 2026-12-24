# Report: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

As of 2026-12-24 12:00:13 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.8s | 15 |
| Running | 13m 28s | 9 |
| Checking the plan | 2m 31s | 1 |
| Approve plan | 9m 56s | 1 |
| Running checks | 13m 26s | 7 |
| Reviewing | 3m 43s | 4 |
| Review failed | 33m 33s | 1 |
| Security review | 27.4s | 1 |
| Ready to merge | 30ms | 1 |
| Shipping | 7ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 20m 9s | 26% |
| SDLCopilot working | 13m 26s | 17% |
| Waiting for you | 43m 29s | 56% |
| Waiting for CI | 0s | 0% |
| Queued | 5.8s | 0% |
| Total | 1h 17m | 100% |

## Asks

Needed you 12 times: 9 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 7 |
| auto-approve: denied without asking | 2 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 1 |
| Review failed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.50 |
| plan | 1 | 0 | strong (high), opus | $2.31 |
| plancheck | 1 | 1 | strong (high), opus | $1.09 |
| build | 7 | 0 | balanced (medium), sonnet | $1.12 |
| review | 4 | 0 | strong (high), opus | $2.01 |
| security | 1 | 0 | strong (high), opus | $0.32 |

Total: 15 runs, $7.34
