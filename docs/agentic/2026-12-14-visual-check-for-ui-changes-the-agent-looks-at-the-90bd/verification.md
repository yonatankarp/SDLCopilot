# Verification: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-14 10:34:44 UTC | item 1 | build | passed | 0 | 0.3s |
| 2 | 2026-12-14 10:36:10 UTC | item 2 | build | passed | 0 | 0.2s |
| 3 | 2026-12-14 10:38:47 UTC | item 3 | build | passed | 0 | 0.2s |
| 4 | 2026-12-14 10:40:26 UTC | item 4 | build | passed | 0 | 0.3s |
| 5 | 2026-12-14 10:44:16 UTC | item 5 | build | passed | 0 | 0.4s |
| 6 | 2026-12-14 10:44:47 UTC | item 6 | build | passed | 0 | 0.5s |

## Run 1

Command: `node --test test/core/runner.test.ts test/features/gates/gates.test.ts`

End of the output:

```
✔ Bash waits for approval, then the run completes and is stored (3.699333ms)
✔ AskUserQuestion answers are keyed by the question text (1.572125ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.235375ms)
✔ a run that throws is marked failed with the error (0.865041ms)
✔ an error result followed by the SDK's throw shows one error, not two (2.895208ms)
✔ resume passes the stored session id (1.222791ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.01425ms)
✔ a resumed session's run cost is its own, not the session's running total (1.684125ms)
✔ view adds the owning feature's summary (0.961875ms)
✔ view uses coreSummary for core statuses (0.82325ms)
✔ summary is null when the owner has none or it throws (0.753792ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.361583ms)
✔ session mcpServers and allowedTools reach query options (1.21325ms)
✔ function schema resolved per run (1.072209ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (3.227333ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.239917ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.647625ms)
✔ cancelling while a plan waits closes the plan (1.159416ms)
✔ planning returns structured output: the plan and a proposed check command (1.109208ms)
✔ approving saves the command as edited; the build is checked and passes (6.48625ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (6.551416ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (8.586ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (12.543792ms)
✔ cancelling a spec waiting for review (1.28475ms)
✔ a plan you sent back comes back to you, not to the plan check (2.258084ms)
✔ spec_review summary counts the spec's acceptance criteria (0.688042ms)
✔ plan schema and prompt include feature outputs (1.063125ms)
✔ the plan text includes the rendered visual check (0.8965ms)
ℹ tests 28
ℹ suites 0
ℹ pass 28
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 192.462083
```

## Run 2

Command: `node --test "test/features/visual/*.test.ts"`

End of the output:

```
✔ a valid visual check parses unchanged and renders for approval (0.871625ms)
✔ skip, malformed and view-less checks are skips with a reason (0.131875ms)
✔ touchesUi matches globs against changed files (1.678625ms)
✔ the schema requires skip, uiPatterns and surfaces (0.064834ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.909667ms)
✔ cursor moves place text (0.193333ms)
✔ erasing line and display (0.179667ms)
✔ the alternate screen shows its own content and restores the main one (0.24575ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.694583ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 90.767125
```

## Run 3

Command: `node --test test/features/visual/driver.test.ts`

End of the output:

```
✔ web: 2 views × 2 schemes = 4 shots (8.30375ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (3.609792ms)
✔ mac desktop captures only the window (0.97175ms)
✔ android uses uimode, screencap, emu kill (1.438333ms)
✔ terminal renders at size (1.76025ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.599417ms)
✔ stop runs on success, failure and timeout (1.063666ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.565333ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 110.518167
```

## Run 4

Command: `node --test test/features/visual/capture.test.ts test/features/checks/sandbox.test.ts`

End of the output:

```
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.749417ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.095292ms)
﹣ a check runs in the worktree and reports exit code and output (0.044625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.036ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.034375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.035542ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.0415ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ a check that runs too long is killed, with what it started (0.038292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ cancelling the ticket kills the check (0.038542ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ checks get a private HOME and none of your other env vars (0.067333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.042084ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.189792ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.035708ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-75082-0.sock

✔ writable folders are readable and writable in the policy, on top of the usual grants (0.084875ms)
✔ prerequisites: Windows skips everything (AC25) (0.588958ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.1065ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.072292ms)
✔ prerequisites: Linux desktop names each missing tool (0.132583ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.06025ms)
✔ prerequisites: web and terminal need the lab's chromium (0.054875ms)
✔ a missing prerequisite skips without running anything (1.032ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (3.611042ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.271292ms)
✔ a timeout is reported as one (1.003333ms)
✔ allowed domains and denied-host output reach the note (AC18) (1.422792ms)
✔ the driver's result is returned with absolute file paths (1.431458ms)
✔ two darwin desktop captures run one after the other (AC6) (65.239625ms)
✔ web captures on darwin are not queued (33.12025ms)
ℹ tests 28
ℹ suites 0
ℹ pass 18
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 235.473042
```

## Run 5

Command: `node --test test/features/visual/visual.test.ts`

End of the output:

```
✔ AC1: a skip in the plan is noted, and no image is ever taken (4.33025ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (8.311917ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.958917ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (6.563459ms)
✔ the base is captured once for the same commit and config (8.229667ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.57025ms)
✔ a view that is gone from the branch is 'removed' with its before image (4.905375ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (3.70075ms)
✔ AC23: the route serves the latest images as data URLs (5.803334ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.547458ms)
✔ the reviewer is told which views were captured, and how to look at them (6.241417ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 291.00375
```

## Run 6

Command: `node --test "test/features/review/*.test.ts"`

End of the output:

```
✔ review.md: each round with its verdict and who reviewed (128.322375ms)
✔ review.md lists captured screens (119.350875ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (7.985375ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (47.99775ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.181459ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (1.800916ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.439042ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (4.521583ms)
✔ visual text and blocking rule in prompt (0.123292ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 412.949333
```
