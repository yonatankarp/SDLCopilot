# Report: Run the evals when the agent's prompts or models change

As of 2026-12-23 22:05:58 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5s | 12 |
| Running | 17m | 10 |
| Answer needed | 6m | 3 |
| Approve spec | 1m | 1 |
| Checking the plan | 2m | 1 |
| Approve plan | 8m | 2 |
| Running checks | 7m | 4 |
| Checks failed | 3h 24m | 1 |
| Reviewing | 3m | 2 |
| Security review | 1m | 2 |
| Ready to merge | 0s | 2 |
| Shipping | 1m | 18 |
| PR open | 9h 28m | 18 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 23m | 3% |
| Lab working | 8m | 1% |
| Waiting for you | 3h 39m | 27% |
| Waiting for CI | 9h 28m | 69% |
| Queued | 5s | 0% |
| Total | 13h 39m | 100% |

## Asks

Needed you 13 times: 7 tool asks, 6 gates.

### Tool asks

| Reason | Count |
|---|---|
| Sandboxed Bash the SDK flagged | 4 |
| The agent asked a question | 3 |

### Gates

| Reason | Count |
|---|---|
| Approve plan | 2 |
| Ready to merge | 2 |
| Approve spec | 1 |
| Checks failed | 1 |

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.49 |
| plan | 2 | 0 | strong (high), opus | $2.05 |
| plancheck | 1 | 0 | strong (high), opus | $0.76 |
| build | 4 | 0 | balanced (medium), sonnet | $1.86 |
| review | 2 | 0 | strong (high), opus | $1.94 |
| security | 2 | 0 | strong (high), opus | $0.91 |

Total: 12 runs, $8.00
