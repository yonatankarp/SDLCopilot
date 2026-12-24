# Report: The nightly test run is red

As of 2026-12-24 16:20:39 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 4.9s | 6 |
| Running | 2m 23s | 5 |
| Answer needed | 53.1s | 1 |
| Approve spec | 22s | 1 |
| Checking the plan | 52.3s | 1 |
| Approve plan | 5.6s | 1 |
| Running checks | 1m 52s | 1 |
| Reviewing | 38.6s | 1 |
| Decision needed | 3ms | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 3m 54s | 54% |
| SDLCopilot working | 1m 52s | 26% |
| Waiting for you | 1m 21s | 19% |
| Waiting for CI | 0s | 0% |
| Queued | 4.9s | 1% |
| Total | 7m 11s | 100% |

## Asks

Needed you 4 times: 1 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Decision needed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.37 |
| plan | 1 | 0 | strong (high), opus | $0.46 |
| plancheck | 1 | 0 | strong (high), opus | $0.34 |
| build | 2 | 0 | balanced (medium), sonnet | $0.15 |
| review | 1 | 0 | strong (high), opus | $0.20 |

Total: 6 runs, $1.52
