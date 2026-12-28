### 1. CLAUDE.md (append)

Review blocked the build because the plan's named tests and helper were never written.

Add:

```

## Named tests
- Before handoff, list every test the plan names (for example in a "tests" change) and grep `test/` for each name or helper (for example `waitLab`). Write each one, with its helper, in the existing feature test file. A plan test with no match is a blocking review finding.
```

Evidence:

- review round 1 finding 1: The plan's wait unit tests (change 13) are missing, apart from the picker test... nothing tests the wait logic
- review round 1 finding 4: waitLab helper is missing. Not in test/features/issues/issues.test.ts
- review round 1 finding 18: Cancel on a waiting ticket: a later check doesn't start it; Resume checks again (AC11) is missing. Not found

From ticket `t-my62z5ze-53aa`: A ticket waits for the issues GitHub says block it

State: approved
