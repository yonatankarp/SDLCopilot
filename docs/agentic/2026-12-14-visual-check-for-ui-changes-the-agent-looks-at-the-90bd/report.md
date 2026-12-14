# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:44:47 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 11 |
| Running | 19m | 14 |
| Answer needed | 4m | 4 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 4s | 6 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 22m | 15% |
| Lab working | 4s | 0% |
| Waiting for you | 2h 06m | 85% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 29m | 100% |

## Asks

Needed you 21 times: 17 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 13 |
| The agent asked a question | 4 |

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
| build | 6 | 0 | balanced (medium), sonnet | $2.56 |

Total: 11 runs, $6.15
