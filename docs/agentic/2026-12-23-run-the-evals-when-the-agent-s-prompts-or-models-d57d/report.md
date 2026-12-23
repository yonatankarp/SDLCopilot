# Report: Run the evals when the agent's prompts or models change

As of 2026-12-23 09:03:32 UTC (in progress)

## Time in each status

| Status | Time | Entries |
|---|---|---|
| Queued | 5s | 6 |
| Running | 17m | 8 |
| Answer needed | 6m | 3 |
| Approve spec | 1m | 1 |
| Checking the plan | 2m | 1 |
| Approve plan | 8m | 2 |
| Running checks | 2m | 2 |
| Checks failed | 0s | 1 |

## Where the time went

|  | Time | Share |
|---|---|---|
| Agent working | 19m | 52% |
| Lab working | 2m | 6% |
| Waiting for you | 15m | 41% |
| Waiting for CI | 0s | 0% |
| Queued | 5s | 0% |
| Total | 36m | 100% |

## Asks

Needed you 11 times: 7 tool asks, 4 gates.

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

## Runs and cost per phase

| Phase | Runs | Failed | Models | Cost |
|---|---|---|---|---|
| spec | 1 | 0 | strong (high), opus | $0.49 |
| plan | 2 | 0 | strong (high), opus | $2.05 |
| plancheck | 1 | 0 | strong (high), opus | $0.76 |
| build | 2 | 0 | balanced (medium), sonnet | $0.98 |

Total: 6 runs, $4.27
