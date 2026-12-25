# Report: Record each phase's outcome per tier and show it on the Report

As of 2026-12-25 00:25:45 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.2s | 7 |
| Running | 13m 2s | 6 |
| Answer needed | 1m 54s | 1 |
| Approve spec | 2.7s | 1 |
| Checking the plan | 3m 46s | 1 |
| Approve plan | 7h 50m | 1 |
| Running checks | 3m 1s | 3 |
| Reviewing | 1m 23s | 1 |
| Ready to merge | 11ms | 1 |
| Shipping | 2ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 18m 10s | 4% |
| SDLCopilot working | 3m 1s | 1% |
| Waiting for you | 7h 52m | 96% |
| Waiting for CI | 0s | 0% |
| Queued | 5.2s | 0% |
| Total | 8h 14m | 100% |

## Asks

Needed you 6 times: 3 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 2 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.71 |
| plan | 1 | 0 | strong (high), opus | $1.68 |
| plancheck | 1 | 0 | strong (high), opus | $1.26 |
| build | 3 | 0 | balanced (medium), sonnet | $0.73 |
| review | 1 | 0 | strong (high), opus | $0.58 |

Total: 7 runs, $4.95
