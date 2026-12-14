# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:38:48 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 8 |
| Running | 13m | 11 |
| Answer needed | 4m | 4 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 2s | 3 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 16m | 11% |
| Lab working | 2s | 0% |
| Waiting for you | 2h 06m | 88% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 23m | 100% |

## Asks

Needed you 12 times: 8 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 4 |
| Sandboxed Bash the SDK flagged | 4 |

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
| build | 3 | 0 | balanced (medium), sonnet | $1.13 |

Total: 8 runs, $4.73
