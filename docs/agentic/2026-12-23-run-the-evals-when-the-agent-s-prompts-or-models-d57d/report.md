# Report: Run the evals when the agent's prompts or models change

As of 2026-12-23 12:33:35 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5s | 9 |
| Running | 17m | 9 |
| Answer needed | 6m | 3 |
| Approve spec | 1m | 1 |
| Checking the plan | 2m | 1 |
| Approve plan | 8m | 2 |
| Running checks | 5m | 3 |
| Checks failed | 3h 24m | 1 |
| Reviewing | 2m | 1 |
| Security review | 35s | 1 |
| Ready to merge | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 22m | 9% |
| Lab working | 5m | 2% |
| Waiting for you | 3h 39m | 89% |
| Waiting for CI | 0s | 0% |
| Queued | 5s | 0% |
| Total | 4h 06m | 100% |

## Asks

Needed you 12 times: 7 tool asks, 5 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 4 |
| The agent asked a question | 3 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 2 |
| Approve spec | 1 |
| Checks failed | 1 |
| Ready to merge | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.49 |
| plan | 2 | 0 | strong (high), opus | $2.05 |
| plancheck | 1 | 0 | strong (high), opus | $0.76 |
| build | 3 | 0 | balanced (medium), sonnet | $1.42 |
| review | 1 | 0 | strong (high), opus | $0.80 |
| security | 1 | 0 | strong (high), opus | $0.47 |

Total: 9 runs, $5.98
