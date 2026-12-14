# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 11:14:19 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 21 |
| Running | 24m | 28 |
| Answer needed | 17m | 11 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 5m | 13 |
| Reviewing | 6m | 3 |
| Review failed | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 34m | 19% |
| Lab working | 5m | 3% |
| Waiting for you | 2h 19m | 78% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 58m | 100% |

## Asks

Needed you 43 times: 38 tool asks, 5 gates.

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

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 3 | 0 | strong (high), opus | $0.77 |
| plan | 1 | 0 | strong (high), opus | $1.77 |
| plancheck | 1 | 0 | strong (high), opus | $1.06 |
| build | 13 | 0 | balanced (medium), sonnet | $3.93 |
| review | 3 | 0 | strong (high), opus | $3.63 |

Total: 21 runs, $11.15
