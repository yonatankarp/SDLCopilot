# Approvals: The lab picks up issues marked ready

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-20 15:22:46 UTC | AskUserQuestion | `Which repos should be watched for 'agent: ready' issues? (Today the lab offers every git repo under REPO_ROOTS plus TARGET_REPO; issues are only read for those that are on GitHub.) / Polling interval for looking for ready issues? / What does 'up to MAX_PARALLEL' mean for auto-starting? / Should the ` | answered ({"Which repos should be watched for 'agent: ready' issues? (Today the lab offers every git repo under REPO_ROOTS plus TARGET_REPO; issues are only read for those that are on GitHub.)":"All offered GitHub repos","Polling interval for looking for ready issues?":"Setting, default 5 min (Recommended)",") |
| 2026-12-20 15:24:46 UTC | AskUserQuestion | `Auto-started tickets: should their gates (spec/plan approval) wait for you as normal, or auto-approve? / Which auto-started tickets count toward the MAX_PARALLEL cap of in-flight auto tickets? / How should auto-start be switched on, and is the label name fixed?` | answered ({"Auto-started tickets: should their gates (spec/plan approval) wait for you as normal, or auto-approve?":"Wait for you (Recommended)","Which auto-started tickets count toward the MAX_PARALLEL cap of in-flight auto tickets?":"Until PR opens or it stops (Recommended)","How should auto-start be switch) |
| 2026-12-20 15:42:38 UTC | Edit | `A fix run wants to change a test. Edit: /Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxvzvlmy-b32f/test/features/issues/issues.test.ts` | approved |
