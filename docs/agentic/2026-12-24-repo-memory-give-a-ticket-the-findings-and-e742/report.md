# Report: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

As of 2026-12-24 11:20:11 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.1s | 11 |
| Running | 12m 1s | 7 |
| Checking the plan | 2m 31s | 1 |
| Approve plan | 9m 56s | 1 |
| Running checks | 9m 29s | 5 |
| Reviewing | 3m 7s | 3 |
| Review failed | 4ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 17m 38s | 47% |
| SDLCopilot working | 9m 29s | 26% |
| Waiting for you | 9m 56s | 27% |
| Waiting for CI | 0s | 0% |
| Queued | 5.1s | 0% |
| Total | 37m 8s | 100% |

## Asks

Needed you 11 times: 9 tool asks, 2 gates.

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

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.50 |
| plan | 1 | 0 | strong (high), opus | $2.31 |
| plancheck | 1 | 1 | strong (high), opus | $1.09 |
| build | 5 | 0 | balanced (medium), sonnet | $0.93 |
| review | 3 | 0 | strong (high), opus | $1.60 |

Total: 11 runs, $6.42
