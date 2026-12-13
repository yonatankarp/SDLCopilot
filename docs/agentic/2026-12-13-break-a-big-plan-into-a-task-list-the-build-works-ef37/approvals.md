# Approvals: Break a big plan into a task list the build works through one item at a time

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-13 14:10:05 UTC | AskUserQuestion | `Task list (issue #48): what checks run after each item when the build goes one item at a time? Today one agreed check command runs after the whole build, and failures get up to MAX_FIX_ROUNDS fix runs. / Should the plan check also fail the plan when the task list leaves out an acceptance criterion (` | answered ({"Task list (issue #48): what checks run after each item when the build goes one item at a time? Today one agreed check command runs after the whole build, and failures get up to MAX_FIX_ROUNDS fix runs.":"Item check + full at end (Recommended)","Should the plan check also fail the plan when the tas) |
| 2026-12-13 14:11:26 UTC | AskUserQuestion | `Task list (issue #48): where does the build's progress file live, and does it reach the pull request? Today the audit trail (spec.md, plan.md, verification.md…) is committed to docs/agentic/<ticket>/ by the server, and the agent can't write there without asking. / With one commit per item, what shou` | answered ({"Task list (issue #48): where does the build's progress file live, and does it reach the pull request? Today the audit trail (spec.md, plan.md, verification.md…) is committed to docs/agentic/<ticket>/ by the server, and the agent can't write there without asking.":"Server-kept, in audit trail (Reco) |
| 2026-12-13 20:14:07 UTC | Read | `Read: /Users/yonatankarp-rudin/Projects/_private_projects/SDLCopilot/.git/worktrees/t-mxlx6881-ef37/logs/HEAD` | approved |
