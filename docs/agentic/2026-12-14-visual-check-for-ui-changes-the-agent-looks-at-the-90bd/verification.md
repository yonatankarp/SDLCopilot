# Verification: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-14 10:34:44 UTC | item 1 | build | passed | 0 | 0.3s |
| 2 | 2026-12-14 10:36:10 UTC | item 2 | build | passed | 0 | 0.2s |
| 3 | 2026-12-14 10:38:47 UTC | item 3 | build | passed | 0 | 0.2s |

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
