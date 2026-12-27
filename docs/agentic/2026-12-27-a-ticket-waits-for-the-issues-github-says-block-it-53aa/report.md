# Report: A ticket waits for the issues GitHub says block it

As of 2026-12-27 17:30:13 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5.9s | 10 |
| Running | 16m 33s | 8 |
| Checking the plan | 9m 6s | 2 |
| Approve plan | 11m 24s | 1 |
| Running checks | 6m 16s | 5 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 25m 40s | 59% |
| SDLCopilot working | 6m 16s | 14% |
| Waiting for you | 11m 24s | 26% |
| Waiting for CI | 0s | 0% |
| Queued | 5.9s | 0% |
| Total | 43m 25s | 100% |

## Asks

Needed you 7 times: 6 tool asks, 1 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 6 |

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
| build | 5 | 0 | balanced (medium), sonnet | $1.29 |

Total: 10 runs, $8.43
