# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:49:13 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 14 |
| Running | 21m | 20 |
| Answer needed | 5m | 7 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 2m | 9 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 24m | 16% |
| Lab working | 2m | 1% |
| Waiting for you | 2h 07m | 83% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 33m | 100% |

## Asks

Needed you 28 times: 24 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 17 |
| The agent asked a question | 4 |
| asked you (test change) | 3 |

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
| build | 9 | 0 | balanced (medium), sonnet | $3.17 |

Total: 14 runs, $6.76
