# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:36:10 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 7 |
| Running | 11m | 10 |
| Answer needed | 4m | 4 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 1s | 2 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 14m | 10% |
| Lab working | 1s | 0% |
| Waiting for you | 2h 06m | 90% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 20m | 100% |

## Asks

Needed you 11 times: 7 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 4 |
| Sandboxed Bash the SDK flagged | 3 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 3 |
| Approve plan | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 3 | 0 | strong (high), opus | $0.77 |
| plan | 1 | 0 | strong (high), opus | $1.77 |
| plancheck | 1 | 0 | strong (high), opus | $1.06 |
| build | 2 | 0 | balanced (medium), sonnet | $0.64 |

Total: 7 runs, $4.24
