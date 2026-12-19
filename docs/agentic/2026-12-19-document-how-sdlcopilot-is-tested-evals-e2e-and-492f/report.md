# Report: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

As of 2026-12-19 12:51:28 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 3s | 6 |
| Running | 3m | 4 |
| Answer needed | 1m | 1 |
| Approve spec | 7m | 1 |
| Checking the plan | 38s | 1 |
| Approve plan | 35s | 1 |
| Running checks | 39s | 1 |
| Reviewing | 37s | 1 |
| Security review | 4s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 4m | 29% |
| Lab working | 39s | 5% |
| Waiting for you | 9m | 65% |
| Waiting for CI | 0s | 0% |
| Queued | 3s | 0% |
| Total | 13m | 100% |

## Asks

Needed you 5 times: 2 tool asks, 3 gates.

### Tool asks

| Reason | Count |
|---|---|
| The agent asked a question | 1 |
| Sandboxed Bash the SDK flagged | 1 |

### Gates

| Reason | Count |
|---|---|
| Approve spec | 1 |
| Approve plan | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.40 |
| plan | 1 | 0 | strong (high), opus | $0.52 |
| plancheck | 1 | 0 | strong (high), opus | $0.32 |
| build | 1 | 0 | balanced (medium), sonnet | $0.20 |
| review | 1 | 0 | strong (high), opus | $0.29 |
| security | 1 | 0 | strong (high), opus | $0.11 |

Total: 6 runs, $1.85
