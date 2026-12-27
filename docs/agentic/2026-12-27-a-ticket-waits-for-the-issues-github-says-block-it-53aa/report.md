# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:21:42 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.1s | 6 |
| Running | 14m 13s | 4 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 5.9s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 23m 20s | 67% |
| SDLCopilot working | 5.9s | 0% |
| Waiting for you | 11m 24s | 33% |
| Waiting for CI | 0s | 0% |
| Queued | 5.1s | 0% |
| Total | 34m 55s | 100% |

## Asks

Needed you 3 times: 2 tool asks, 1 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 2 |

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
| build | 1 | 0 | balanced (medium), sonnet | $0.37 |

Total: 6 runs, $7.52
