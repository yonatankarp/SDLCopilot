# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:53:21 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 16 |
| Running | 22m | 24 |
| Answer needed | 6m | 9 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 3m | 11 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 25m | 16% |
| Lab working | 3m | 2% |
| Waiting for you | 2h 08m | 82% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 37m | 100% |

## Asks

Needed you 33 times: 29 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 20 |
| asked you (test change) | 5 |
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
| build | 11 | 0 | balanced (medium), sonnet | $3.48 |

Total: 16 runs, $7.07
