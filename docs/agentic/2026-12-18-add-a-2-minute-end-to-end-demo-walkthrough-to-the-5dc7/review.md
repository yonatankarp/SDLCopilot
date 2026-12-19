# Review: Add a 2-minute end-to-end demo walkthrough to the README

| | |
|---|---|
| Ticket | `t-mxt5m0yz-5dc7` |
| Rounds | 1 |

## Round 1: passed

2026-12-18 20:19:45 UTC · strong (high), opus

The change does what the spec and plan ask. `npm run demo` (record-demo.ts with playwright.demo.config.ts) records from the e2e server with `E2E_DEMO=1`, using the fake agent and the fake gh. It checks for ffmpeg first, speeds up idle stretches, enforces the 2:00 and 10 MB limits, and copies the video and poster into place only after every check passes. The README embed, the board.png removal, the dev doc and the docs test match R15–R18. The demo-only behaviour is gated on `E2E_DEMO`. `MAX_PARALLEL: "3"` is the same as app.ts's default, and the playwright.config.ts projects already pick only lab and real-sdk specs, so `npm run e2e` and `npm run screenshots` are unaffected.

### Acceptance criteria

- ✓ **AC1**: record-demo.ts main(): runs the Playwright demo config, converts with ffmpeg into the temp dir, then copies to docs/images/demo.mp4 and demo.png. package.json "demo" script. Both files are committed.
- ✓ **AC2**: record-demo.ts reads the duration with ffprobe and checks `seconds <= 120` and `bytes < 10 MiB` before copying. segments() aims for 110 s. The docs test re-checks the size.
- ✓ **AC3**: demo.spec.ts steps 1–6 each assert in order: Bug form and typing, 'Approve and plan', 'Plan check: passed' (gates.js:126), running count >= 2, 'PR open', 'CI failed (test (ubuntu)): the agent fixes it.' (ship.ts:285), and 'Merged' in #now-body. demoGh fails the first sha of the 'Fix add()' PR and passes the fix commit. ship.ts merges and calls closed(t, true), which sets status merged.
- ✓ **AC4**: In serve.ts the plan-check branch returns a passing verdict when demo is set. demo.spec.ts asserts the 'Approve and build' button has count 0 after 'Plan check: passed'.
- ✓ **AC5**: serve.ts uses the fake query (E2E_MODEL unset) and demoGh, sets GH_TOKEN=e2e-no-access, and pushes go to a local bare repo through insteadOf. No API key is read.
- ✓ **AC6**: noPrivate() checks for the home folder, '#token=' and '<username>/' after every step. Only octo/demo URLs are used. Watching the committed video to confirm can't be done in review.
- ✓ **AC7**: record-demo.ts runs `ffmpeg -version` and `ffprobe -version` before spawning Playwright. If either fails it prints the ffmpeg-required message and exits 1. docs/images is not touched.
- ✓ **AC8**: A failed Playwright step gives exit 1 with the recording-failed message. A segments() error string and the duration/size check both exit before the copy. In each case it prints a message and docs/images is unchanged.
- ✓ **AC9**: The demo behaviour is gated on E2E_DEMO. PR_POLL_MIN stays 60 without it. MAX_PARALLEL 3 equals app.ts's default. playwright.config.ts testMatch picks only lab/real-sdk specs. The screenshots.spec.ts board screenshot is removed.
- ✓ **AC10**: README.md line 7: the linked poster [![Demo walkthrough … merge](docs/images/demo.png)](docs/images/demo.mp4) sits above the mermaid block, and its alt text names the flow.
- ✓ **AC11**: board.png is deleted and the README reference removed. The docs test asserts that no board.png remains in the README or on disk.
- ✓ **AC12**: docs/development.md has a new '## Demo video' section covering the command, ffmpeg/ffprobe, the six steps, the speed-up and limits, and when to retake. 'four screenshots' becomes 'three screenshots'.
- ✓ **AC13**: docs.test.ts checks the linked-poster regex, both files non-empty, mp4 < 10 MiB, the order demo.png < mermaid < Install, and 'npm run demo' and 'ffmpeg' in development.md.

### Planned tests

- ✓ **test/e2e/demo.spec.ts "demo walkthrough"**: New file with setTimeout 240_000, the idle-mark wait(), noPrivate with the username check, steps 1–8 as planned, and marks.json/raw.webm written to sdlcopilot-demo-out.
- ✓ **test/docs/docs.test.ts README test (demo embed replaces board checks)**: Screenshot list cut to three, plus the demo regex, existence, size and order checks and the board.png absence checks.
- ✓ **test/docs/docs.test.ts developer-doc test adds "npm run demo" and "ffmpeg"**: Both strings are added to the list.
- ✓ **"demo segments: idle sped up to fit, too much normal time is an error"**: Checks 3 segments, middle speed >= 4, total <= 110 s, segments([], 200_000) returning a string, and overlapping intervals merging into 3 segments.
- ✓ **test/e2e/screenshots.spec.ts board screenshot removed**: noPrivate and page.screenshot(board.png) are removed. The drawer close is kept.

### Suggestions

- **The parallel-builds check counts every ticket in the Running column, not just builds** (`test/e2e/demo.spec.ts`): `running()` reads the `#today` counter ("N running"). board.js counts every ticket whose status sits in the Running column, and that includes plan_checking, checking, reviewing and shipping as well as build. So `>= 2` can pass with one ticket building while another is checked or reviewed. With 6 s fake builds that start almost together, the recording will most likely show two real builds, but AC3/R4.3 asks for 'two or more tickets building'. A stricter check would count board rows whose pill or phase reads 'Building' (coreSummary gives phase "Building" for status running with phase build).
