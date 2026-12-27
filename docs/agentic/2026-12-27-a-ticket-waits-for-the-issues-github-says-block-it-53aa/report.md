# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:22:42 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.4s | 7 |
| Running | 15m 9s | 5 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 10.1s | 2 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 24m 15s | 68% |
| SDLCopilot working | 10.1s | 0% |
| Waiting for you | 11m 24s | 32% |
| Waiting for CI | 0s | 0% |
| Queued | 5.4s | 0% |
| Total | 35m 55s | 100% |

## Asks

Needed you 4 times: 3 tool asks, 1 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 3 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.76 |
| plan | 2 | 0 | strong (high), opus | $3.14 |
| plancheck | 2 | 1 | strong (high), opus | $3.25 |
| build | 2 | 0 | balanced (medium), sonnet | $0.69 |

Total: 7 runs, $7.84
