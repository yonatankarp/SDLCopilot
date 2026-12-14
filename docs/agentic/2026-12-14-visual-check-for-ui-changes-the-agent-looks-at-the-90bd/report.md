# Report: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

As of 2026-12-14 10:40:27 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 11s | 9 |
| Running | 15m | 12 |
| Answer needed | 4m | 4 |
| Approve spec | 7m | 3 |
| Checking the plan | 3m | 1 |
| Approve plan | 1h 55m | 1 |
| Running checks | 2s | 4 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 18m | 12% |
| Lab working | 2s | 0% |
| Waiting for you | 2h 06m | 87% |
| Waiting for CI | 0s | 0% |
| Queued | 11s | 0% |
| Total | 2h 24m | 100% |

## Asks

Needed you 15 times: 11 tool asks, 4 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 7 |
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
| build | 4 | 0 | balanced (medium), sonnet | $1.53 |

Total: 9 runs, $5.12
