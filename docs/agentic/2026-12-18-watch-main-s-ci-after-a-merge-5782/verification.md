# Verification: Watch main's CI after a merge

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-18 14:54:18 UTC | item 1 | build | passed | 0 | 0.5s |

## Run 1

Command: `npm run check && node --test test/features/ship/watch.test.ts`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ commitChecks maps REST check runs and statuses to Check (0.612042ms)
✔ beforeOf (0.105291ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.066ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.193875ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85.638958
```
