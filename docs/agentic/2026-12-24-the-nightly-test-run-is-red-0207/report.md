# Report: The nightly test run is red

As of 2026-12-25 11:10:03 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 6.1s | 11 |
| Running | 3m 46s | 11 |
| Answer needed | 15m 2s | 4 |
| Approve spec | 22s | 1 |
| Checking the plan | 52.3s | 1 |
| Approve plan | 5.6s | 1 |
| Running checks | 11m 28s | 4 |
| Reviewing | 1m 34s | 3 |
| Decision needed | 7h 56m | 1 |
| Review failed | 10h 28m | 1 |
| Ready to merge | 45ms | 1 |
| Shipping | 5ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 6m 12s | 1% |
| SDLCopilot working | 11m 28s | 1% |
| Waiting for you | 18h 39m | 98% |
| Waiting for CI | 0s | 0% |
| Queued | 6.1s | 0% |
| Total | 18h 57m | 100% |

## Asks

Needed you 9 times: 4 tool asks, 5 gates.

### Tool asks

| Reason | Count |
|---|---|
| Not covered by SDLCopilot's rules | 3 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Decision needed | 1 |
| Review failed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.37 |
| plan | 1 | 0 | strong (high), opus | $0.46 |
| plancheck | 1 | 0 | strong (high), opus | $0.34 |
| build | 5 | 0 | balanced (medium), sonnet | $0.55 |
| review | 3 | 0 | strong (high), opus | $0.75 |

Total: 11 runs, $2.48
