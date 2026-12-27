# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:27:29 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.7s | 10 |
| Running | 15m 44s | 7 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 4m 22s | 4 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 24m 50s | 61% |
| SDLCopilot working | 4m 22s | 11% |
| Waiting for you | 11m 24s | 28% |
| Waiting for CI | 0s | 0% |
| Queued | 5.7s | 0% |
| Total | 40m 42s | 100% |

## Asks

Needed you 5 times: 4 tool asks, 1 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 4 |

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
| build | 4 | 0 | balanced (medium), sonnet | $0.95 |

Total: 9 runs, $8.09
