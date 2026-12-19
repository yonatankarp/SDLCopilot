# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 11:19:06 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 23 |
| Running | 25m | 29 |
| Answer needed | 17m | 11 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 6m | 14 |
| Reviewing | 9m | 4 |
| Review failed | 2m | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 36m | 20% |
| Lab working | 6m | 3% |
| Waiting for you | 2h 20m | 77% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 3h 03m | 100% |

## Asks

Needed you 44 times: 38 tool asks, 6 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 27 |
| asked you (test change) | 7 |
| The agent asked a question | 4 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 3 |
| Approve plan | 1 |
| Review failed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 3 | 0 | strong (high), opus | $0.77 |
| plan | 1 | 0 | strong (high), opus | $1.77 |
| plancheck | 1 | 0 | strong (high), opus | $1.06 |
| build | 14 | 0 | balanced (medium), sonnet | $3.96 |
| review | 4 | 0 | strong (high), opus | $4.40 |

Total: 23 runs, $11.95
