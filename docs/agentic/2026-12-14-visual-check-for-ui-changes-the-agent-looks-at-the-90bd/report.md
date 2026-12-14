# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:44:16 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 10 |
| Running | 19m | 13 |
| Answer needed | 4m | 4 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 3s | 5 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 22m | 15% |
| Lab working | 3s | 0% |
| Waiting for you | 2h 06m | 85% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 28m | 100% |

## Asks

Needed you 20 times: 16 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 12 |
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
| build | 5 | 0 | balanced (medium), sonnet | $2.37 |

Total: 10 runs, $5.96
