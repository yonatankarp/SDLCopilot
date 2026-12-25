# Report: The nightly test run is red

As of 2026-12-25 00:19:02 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.2s | 8 |
| Running | 2m 37s | 7 |
| Answer needed | 59.2s | 2 |
| Approve spec | 22s | 1 |
| Checking the plan | 52.3s | 1 |
| Approve plan | 5.6s | 1 |
| Running checks | 3m 44s | 2 |
| Reviewing | 1m 9s | 2 |
| Decision needed | 7h 56m | 1 |
| Review failed | 2ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 4m 39s | 1% |
| SDLCopilot working | 3m 44s | 1% |
| Waiting for you | 7h 57m | 98% |
| Waiting for CI | 0s | 0% |
| Queued | 5.2s | 0% |
| Total | 8h 6m | 100% |

## Asks

Needed you 6 times: 2 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 1 |
| Not covered by SDLCopilot's rules | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Decision needed | 1 |
| Review failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.37 |
| plan | 1 | 0 | strong (high), opus | $0.46 |
| plancheck | 1 | 0 | strong (high), opus | $0.34 |
| build | 3 | 0 | balanced (medium), sonnet | $0.30 |
| review | 2 | 0 | strong (high), opus | $0.41 |

Total: 8 runs, $1.88
