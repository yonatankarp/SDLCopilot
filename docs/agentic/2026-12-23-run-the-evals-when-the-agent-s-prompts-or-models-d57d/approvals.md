# Approvals: Run the evals when the agent's prompts or models change

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-23 08:27:56 UTC | AskUserQuestion | `When should the evals run? (They cost real API money. Today `npm run eval` covers only the build phase, on 5 small tasks.) / What should a PR's eval results be compared with to get the 'vs main' numbers? / If the PR's pass rate (or cost/turns) is worse than main's, what happens? / Where should eval ` | answered ({"When should the evals run? (They cost real API money. Today `npm run eval` covers only the build phase, on 5 small tasks.)":"we should probably run them on my machine using Claude Code subscription","What should a PR's eval results be compared with to get the 'vs main' numbers?":"Latest stored mai) |
| 2026-12-23 08:30:38 UTC | AskUserQuestion | `The evals run locally on your Claude Code subscription. How should the results reach the PR? / Should CI remind you when a PR changes prompts, schemas or model defaults but has no eval results for its latest commit? (It needs no secret and spends no tokens.) / What counts as a pass-rate drop that tu` | answered ({"The evals run locally on your Claude Code subscription. How should the results reach the PR?":"Comment + commit status (Recommended)","Should CI remind you when a PR changes prompts, schemas or model defaults but has no eval results for its latest commit? (It needs no secret and spends no tokens.)) |
