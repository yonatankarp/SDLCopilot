# Report: Risky changes wait for a human before auto-merge

As of 2026-12-19 15:53:05 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 2s | 6 |
| Running | 8m | 4 |
| Answer needed | 1m | 1 |
| Approve spec | 15m | 1 |
| Checking the plan | 2m | 1 |
| Approve plan | 2h 15m | 1 |
| Running checks | 48s | 1 |
| Reviewing | 1m | 1 |
| Security review | 52s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 12m | 8% |
| Lab working | 48s | 0% |
| Waiting for you | 2h 30m | 92% |
| Waiting for CI | 0s | 0% |
| Queued | 2s | 0% |
| Total | 2h 43m | 100% |

## Asks

Needed you 7 times: 4 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 3 |
| The agent asked a question | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.51 |
| plan | 1 | 0 | strong (high), opus | $0.87 |
| plancheck | 1 | 0 | strong (high), opus | $0.71 |
| build | 1 | 0 | balanced (medium), sonnet | $0.68 |
| review | 1 | 0 | strong (high), opus | $0.62 |
| security | 1 | 0 | strong (high), opus | $0.42 |

Total: 6 runs, $3.82
