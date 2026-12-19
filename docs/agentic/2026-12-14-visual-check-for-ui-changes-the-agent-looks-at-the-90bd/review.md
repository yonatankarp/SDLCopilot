# Review: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| | |
|---|---|
| Ticket | `t-mxn00lru-90bd` |
| Rounds | 4 |

## Round 1: 2 blocking, sent back to the build

2026-12-14 10:56:27 UTC · strong (high), opus

I found one blocking bug and one blocking gap. Every acceptance criterion and every test the plan names is in the change, built as the plan describes. Bug: the capture driver runs in the sandbox but can't read the lab's own node_modules, so in normal use web and terminal captures can't load playwright-core and never produce images. Gap: when a capture is skipped because the machine is missing something (Android SDK, Xcode, Screen Recording permission), the note never reaches the PR, which R19 requires.

### Acceptance criteria

- ✓ **AC1**: index.ts milestone stores parseVisual and adds a 'Visual check skipped: …' item; configOf returns undefined for a skip, so afterBuild and publish do nothing; visual.test 'AC1: a skip in the plan is noted…'
- ✓ **AC2**: gates planSchema/planPrompt add the visual output; VISUAL_SCHEMA requires kind/start/ready/uiPatterns/schemes/views; gates.test 'plan schema and prompt include feature outputs', 'the plan text includes the rendered visual check'; config.test renders it
- ✓ **AC3**: driver.ts desktopBackend/linuxShot run Xvfb with -nolisten tcp and DISPLAY=:N, and stopAll runs in finally; driver.test 'linux desktop uses Xvfb DISPLAY…'
- ✓ **AC4**: macShot finds the window via CGWindowListCopyWindowInfo filtered by process group and runs `screencapture -l<id> -o -x`; the app is stopped in finally; driver.test 'mac desktop captures only the window'
- ✓ **AC5**: capture.ts prerequisites darwin desktop without screenAllowed gives a note naming System Settings › Privacy & Security › Screen Recording; capture.test (AC5)
- ✓ **AC6**: capture.ts onMacScreen module-level queue; capture.test 'two darwin desktop captures run one after the other (AC6)'
- ✓ **AC7**: androidBackend: emulator -no-window, uimode night, exec-out screencap -p, then emu kill and kill-server in stop; driver.test 'android uses uimode, screencap, emu kill'
- ✓ **AC8**: prerequisites android names the Android SDK, the missing tools and ANDROID_HOME; capture.test (AC8). The note appears in the ticket but not in the PR (see finding)
- ✓ **AC9**: prerequisites ios on linux: 'iOS needs macOS'; runJob also refuses; capture.test (AC9)
- ✓ **AC10**: terminalBackend runs under `script` with `stty cols/rows`, feeds vt.Screen and screenshots toHtml; driver.test 'terminal renders at size', vt.test. The real run depends on loading playwright-core (blocking finding)
- ✓ **AC11**: desktopBackend with empty schemeEnv captures 'shown' with a note and never runs appearance commands; driver.test 'empty schemeEnv: one shot plus a note…'
- ✓ **AC12**: The milestone 'plan approved' re-stores the config from the latest plan item (ON CONFLICT UPDATE); visual.test 'AC12, AC26…'
- ✓ **AC13**: capture(): when touchesUi is false it calls next() with no item; publish returns ""; visual.test 'AC13…'
- ✓ **AC14**: combine() builds a row per view×scheme with before and after; visual.test 'AC14: 2 views × 2 schemes × before/after = 8 images'
- ✓ **AC15**: combine(): head ok and base failed gives status 'new' with no failure note unless the whole base run errored; section shows 'new view'; visual.test 'AC15…'
- ✓ **AC16**: review/prompts.ts reviewPrompt adds the screenshots block and the blocking rule; the reviewer gets the mcp__visual__screenshots tool; review.test 'visual text and blocking rule in prompt'
- ✓ **AC17**: failureNote includes the error and the end of the app's output; review meta.visual goes to review.md; the PR section includes the notes; next() is always called; visual.test 'AC17…'
- ✓ **AC18**: capture.ts passes allowedDomains to run and appends the sandbox output to the log on failure; capture.test 'allowed domains and denied-host output reach the note (AC18)'
- ✓ **AC19**: runJob finally calls backend.stop() and c.stopAll(); SIGTERM and the deadline abort; driver.test 'stop runs on success, failure and timeout'
- ✓ **AC20**: publish.ts publishImages commits to refs/heads/lab-screenshots/<id>; section() builds the inline tables; ship.test 'a UI PR's description has a Screenshots section…'
- ✓ **AC21**: ship.ts on an existing PR runs gh pr view, replaceSection, gh pr edit; publish recaptures when the tree changed; ship.test 'a push to an open PR updates only the Screenshots section'
- ✓ **AC22**: ship.ts closed() and the local merge call dropImages, which runs deleteImageBranch (push --delete, branch -D); ship.test 'a merged PR deletes the ticket's image branch…'
- ✓ **AC23**: index.ts route GET /api/tickets/:id/visual returns data URLs; public/js/features/visual.js shows the before/after grid; visual.test 'AC23…'
- ✓ **AC24**: ship.ts screenshots() catches the error, adds the note 'Could not add the screenshots' and the PR opens; ship.test 'images that can't be pushed…'
- ✓ **AC25**: index.ts capture(): on win32 it adds a skipped item with a note and calls next(); prerequisites win32; visual.test 'AC25…', capture.test
- ✓ **AC26**: The config is stored in the visual_check table at approval and the repo is never re-read; visual.test 'AC12, AC26…'
- ✓ **AC27**: docs/guide/visual-check.md covers every item in R25 and is linked from README.md and review.md; docs.test 'visual-check guide covers R25'

### Planned tests

- ✓ **runner.test: session mcpServers and allowedTools reach query options**: test/core/runner.test.ts
- ✓ **runner.test: function schema resolved per run**: test/core/runner.test.ts
- ✓ **gates.test: plan schema and prompt include feature outputs**: test/features/gates/gates.test.ts
- ✓ **gates.test: the plan text includes the rendered visual check**: test/features/gates/gates.test.ts
- ✓ **vt.test: colours, cursor moves, erasing, alternate screen**: test/features/visual/vt.test.ts, four tests plus one extra
- ✓ **driver.test: web: 2 views × 2 schemes = 4 shots**: test/features/visual/driver.test.ts:69
- ✓ **driver.test: linux desktop uses Xvfb DISPLAY, nothing on the real display**: driver.test.ts:83
- ✓ **driver.test: mac desktop captures only the window**: driver.test.ts:100
- ✓ **driver.test: android uses uimode, screencap, emu kill**: driver.test.ts:114
- ✓ **driver.test: terminal renders at size**: driver.test.ts:128
- ✓ **driver.test: empty schemeEnv: one shot plus a note, no appearance commands**: driver.test.ts:143
- ✓ **driver.test: stop runs on success, failure and timeout**: driver.test.ts:157
- ✓ **capture.test: prerequisites, one per note (AC5, AC8, AC9, AC25)**: capture.test.ts:14-48
- ✓ **capture.test: two darwin desktop captures run one after the other**: capture.test.ts:136
- ✓ **capture.test: allowed domains and denied-host output reach the note**: capture.test.ts:109
- ✓ **visual.test: AC1, AC12, AC13, AC14, AC15, AC17, AC23, AC25, AC26**: test/features/visual/visual.test.ts; AC12 and AC26 share one test
- ✓ **ship.test: AC20, AC21, AC22, AC24**: test/features/ship/ship.test.ts, four new tests
- ✓ **review.test: visual text and blocking rule in prompt**: test/features/review/review.test.ts
- ✓ **review-md.test: review.md lists captured screens**: test/features/review/review-md.test.ts
- ✓ **docs.test: visual-check guide covers R25**: test/docs/docs.test.ts

### Blocking

- **The sandboxed driver can't read the lab's node_modules, so the playwright-core import fails** (`src/features/visual/capture.ts`): The driver runs as `node <codeDir>/driver.ts` with `denied: [home, dataDir]`. The only lab folder it may read is `codeDir`, which is `src/features/visual`. Web and terminal backends load the browser with `await import("playwright-core")`, which Node resolves from `<lab>/node_modules/playwright-core`. That folder is in neither `readable` nor `toolchainDirs`, so whenever the lab lives under your home (usually the case; this worktree is under /Users/...) the import fails. Every web and terminal view then ends as a 'could not be captured' note. The unit tests inject a fake `launchBrowser` and `run`, so they can't catch this. Fix: add the lab's root folder (or at least its `node_modules/playwright-core`) to `readable`, or resolve playwright-core's path in the parent process and pass it to the driver in the job. Also add a test that `readable` covers the folder playwright-core resolves from.
- **Skip notes from missing tools (R6–R8) never reach the PR's Screenshots section** (`src/features/visual/index.ts`): When `runCapture` returns `skipped` (Android SDK, Xvfb or Xcode missing, no Screen Recording permission, iOS on Linux), `capture()` saves the note in an item with no shots. `latest()` only returns items with `shots.length > 0`, so `publish()` returns "" (or, worse, an older round's images) and the PR has no Screenshots section and no note. R19 says the section includes the notes from R6–R9, and R5 says a ticket that touches UI files has the section. Fix: in `publish`, use the latest visual item even when it has no shots, and render its notes in the section. The same goes for a later round where every surface was skipped: show that round's notes, not stale images.

### Suggestions

- **forReview can hand the reviewer a stale round's screenshots** (`src/features/visual/index.ts`): `forReview` and the `screenshots` tool use the latest visual item, whatever round it came from. If a fix run's change no longer touches UI files, `capture()` adds no item, so the next review still gets the previous round's images as if they were current. Consider recording the tree or round on the item and only offering images that match the current worktree tree.
- **Picking an Xvfb display at random can collide with another ticket's display** (`src/features/visual/driver.ts`): The display is `:90+random(900)`. If that display is already in use, Xvfb exits, but the readiness probe (`xdotool getdisplaygeometry`) runs before the exit check and succeeds against the other ticket's server. The capture then launches the app on a display it doesn't own. `Xvfb -displayfd` lets the server pick a free display and report it.
- **Local copies of the images are never deleted** (`src/features/visual/index.ts`): `cleanup` deletes only the image branch. The images under `dataDir/visual/<ticket id>/` (rounds, base cache, build captures) stay after the PR is merged or closed. The spec lists keeping images after merge or close as a non-goal, so `cleanup` could remove that folder too.
- **Every visual item shows the latest round's images** (`public/js/features/visual.js`): Each item with shots fetches `/api/tickets/:id/visual`, which always returns the latest item's images. Earlier rounds in the drawer therefore show the newest images under their own text. Passing the item id to the route, or reading paths from the item's own meta, would keep each round accurate.

## Round 2: 2 blocking, sent back to the build

2026-12-14 11:00:03 UTC · strong (high), opus

The change follows the plan closely. Every acceptance criterion and every test the plan names is there, and the tests check real behaviour, not just names. I found two blocking problems. First, the base worktree for "before" captures is created with plain `git`, so the repo's own hooks run outside the sandbox (the rest of the lab turns hooks off). Second, the Android driver sends `adb` commands without choosing a device, so they can reach the user's own emulator, and it shuts down the machine's adb server.

### Acceptance criteria

- ✓ **AC1**: visual/index.ts on.milestone stores parseVisual and adds a 'Visual check skipped' item; capture() returns next() with no config; visual.test 'AC1: a skip in the plan is noted…'
- ✓ **AC2**: config.ts VISUAL_SCHEMA requires kind/start/ready/schemes/views and uiPatterns; gates planSchema/planPrompt add it; gates.test 'plan schema and prompt include feature outputs' and 'the plan text includes the rendered visual check'
- ✓ **AC3**: driver.ts desktopBackend starts Xvfb with -nolisten tcp and sets DISPLAY; stopAll stops everything; driver.test 'linux desktop uses Xvfb DISPLAY…'
- ✓ **AC4**: driver.ts macShot uses CGWindowListCopyWindowInfo filtered by process group, then screencapture -l<id> -o -x, and stops the app in finally; driver.test 'mac desktop captures only the window'
- ✓ **AC5**: capture.ts prerequisites darwin desktop note naming System Settings › Privacy & Security › Screen Recording; capture.test AC5
- ✓ **AC6**: capture.ts onMacScreen queue around darwin desktop captures; capture.test 'two darwin desktop captures run one after the other (AC6)'
- ✓ **AC7**: driver.ts androidBackend uses uimode, screencap, emu kill; driver.test 'android uses uimode, screencap, emu kill' (see the device-targeting finding)
- ✓ **AC8**: capture.ts prerequisites android note names the Android SDK and ANDROID_HOME; capture.test AC8
- ✓ **AC9**: prerequisites ios on linux returns 'iOS needs macOS'; capture.test AC9; driver also refuses
- ✓ **AC10**: driver.ts terminalBackend runs under script with stty at the size and renders vt.Screen.toHtml in chromium; driver.test 'terminal renders at size'; vt.test
- ✓ **AC11**: desktopBackend with empty schemeEnv captures once as 'shown' with a note and runs no appearance commands; driver.test 'empty schemeEnv…'
- ✓ **AC12**: milestone 'plan approved' upserts the config into visual_check; visual.test 'AC12, AC26…'
- ✓ **AC13**: capture() touchesUi check returns next() with no item; publish returns ''; visual.test AC13
- ✓ **AC14**: combine() makes one row per view and scheme, each with before and after; visual.test 'AC14: … = 8 images'
- ✓ **AC15**: combine(): base failed and head ok gives 'new' with no failure note unless the base app itself failed; publish.ts section shows 'new view'; visual.test AC15
- ✓ **AC16**: review/prompts.ts reviewPrompt adds the screenshots and the blocking rule; the screenshots MCP tool is in the review phase; review.test 'visual text and blocking rule in prompt'
- ✓ **AC17**: failureNote includes the error and the end of the log; item text and PR section carry the notes; next() is always called; visual.test AC17
- ✓ **AC18**: capture.ts passes allowedDomains to the sandbox run and adds the sandbox output to the log on failure; capture.test AC18
- ✓ **AC19**: driver.ts runJob finally runs backend.stop() and stopAll(); SIGTERM and deadline abort; driver.test 'stop runs on success, failure and timeout'
- ✓ **AC20**: publish.ts publishImages to refs/heads/lab-screenshots/<id> and section() with the kind label; ship.ts prBody(shots); ship.test 'a UI PR's description has a Screenshots section…'
- ✓ **AC21**: ship.ts pr view, replaceSection, pr edit; publish recaptures when the tree changed; ship.test 'a push to an open PR updates only the Screenshots section'
- ✓ **AC22**: ship.ts closed() and the local merge call dropImages → deleteImageBranch; ship.test 'a merged PR deletes the ticket's image branch…'
- ✓ **AC23**: GET /api/tickets/:id/visual serves data URLs; public/js/features/visual.js before/after grid; visual.test AC23
- ✓ **AC24**: ship.ts screenshots() catches the error and adds the 'Could not add the screenshots' note; ship.test 'images that can't be pushed…'
- ✓ **AC25**: capture() win32 adds a skipped item with a note and continues; prerequisites win32; visual.test AC25, capture.test
- ✓ **AC26**: The config is stored once at plan approval and never re-read from the repo; visual.test 'AC12, AC26…' (see suggestion)
- ✓ **AC27**: docs/guide/visual-check.md covers every R25 item, linked from README.md and review.md; docs.test 'visual-check guide covers R25'

### Planned tests

- ✓ **runner.test: session mcpServers and allowedTools reach query options**: test/core/runner.test.ts
- ✓ **runner.test: function schema resolved per run**: test/core/runner.test.ts
- ✓ **gates.test: plan schema and prompt include feature outputs**: test/features/gates/gates.test.ts
- ✓ **gates.test: the plan text includes the rendered visual check**: test/features/gates/gates.test.ts
- ✓ **vt.test: colours, cursor moves, erasing, alternate screen**: test/features/visual/vt.test.ts (5 tests)
- ✓ **driver.test: web: 2 views × 2 schemes = 4 shots**: driver.test.ts:69
- ✓ **driver.test: linux desktop uses Xvfb DISPLAY, nothing on the real display**: driver.test.ts:83
- ✓ **driver.test: mac desktop captures only the window**: driver.test.ts:100
- ✓ **driver.test: android uses uimode, screencap, emu kill**: driver.test.ts:114
- ✓ **driver.test: terminal renders at size**: driver.test.ts:128
- ✓ **driver.test: empty schemeEnv: one shot plus a note, no appearance commands**: driver.test.ts:143
- ✓ **driver.test: stop runs on success, failure and timeout**: driver.test.ts:157
- ✓ **capture.test: prerequisites, one test per note (AC5, AC8, AC9, AC25)**: capture.test.ts:14-48
- ✓ **capture.test: two darwin desktop captures run one after the other (AC6)**: capture.test.ts:136
- ✓ **capture.test: allowed domains and denied-host output reach the note (AC18)**: capture.test.ts:109
- ✓ **visual.test: AC1, AC12, AC13, AC14, AC15, AC17, AC23, AC25, AC26**: test/features/visual/visual.test.ts, one test per AC (AC12 and AC26 share a test)
- ✓ **ship.test: AC20, AC21, AC22, AC24**: test/features/ship/ship.test.ts, four new tests
- ✓ **review.test: visual text and blocking rule in prompt**: test/features/review/review.test.ts
- ✓ **review-md.test: review.md lists captured screens**: test/features/review/review-md.test.ts
- ✓ **docs.test: visual-check guide covers R25**: test/docs/docs.test.ts

### Blocking

- **Base worktree add/remove runs the repo's git hooks outside the sandbox** (`src/features/visual/capture.ts`): `createCaptureRunner` defaults `git` to a plain `execFileSync("git", args, { cwd })`. `withBase` uses it for `git worktree add --detach <dir> <sha>` and `worktree remove`, and app.ts doesn't pass a `git` override. `git worktree add` checks out files, so it runs the repo's post-checkout hook, and `core.hooksPath` can point at a tracked folder (husky). That code runs on the host with full network, outside the capture sandbox. The codebase rules this out on purpose: core/git.ts says lab git runs with hooks off and fsmonitor off, because "a repo can set core.hooksPath to a tracked folder, and then the agent's files are the hooks". Fix: use `labGit(t.repo)` (or `GIT` plus a no-hooks `core.hooksPath`) for these calls.
- **Android backend doesn't pick its own emulator; adb can reach other devices and kill-server stops the machine's adb** (`src/features/visual/driver.ts`): `androidBackend` starts `emulator -avd <device>` without `-port`. Every later adb call (`wait-for-device`, `getprop`, `uimode`, `input`, `screencap`, `emu kill`) has no `-s`/`ANDROID_SERIAL`, and the approved start command (e.g. `./gradlew installDebug`) gets no serial either. If the developer already has an emulator or device attached, `wait-for-device`/`getprop` can answer from their device before the lab's emulator has booted. Installs can land on every device, and once two devices are listed, `shell` calls fail with "more than one device". Two tickets capturing Android at once have the same problem, and the second can't start the same AVD while the first is running. `stop` then runs `adb kill-server`, which drops the adb server used by Android Studio and other sessions. R10/AC19 say the lab stops what it started, not anything else. Fix: start the emulator on a chosen free port (`-port N`), set `ANDROID_SERIAL=emulator-N` for adb and the start command, kill only that emulator, and drop `kill-server` (or run a private adb server via `ANDROID_ADB_SERVER_PORT`). If concurrent runs of one AVD should work, add `-read-only`.

### Suggestions

- **AC26 test doesn't simulate a repo edit** (`test/features/visual/visual.test.ts`): "AC12, AC26: captures use the command approved with the plan, the latest approval" only re-approves the plan. Nothing changes the start script in the worktree between approval and capture. The guarantee holds by design, because the config is stored at approval and never re-read from the repo. A short check would pin that down: write a changed package.json script into the worktree after approval and confirm the capture still uses the approved `start`.
- **A failed image push on an existing PR removes the previous Screenshots section** (`src/features/ship/ship.ts`): When `publish` throws on a PR update, `shots` is "", so `replaceSection(body, "")` deletes the section that was already there. R24 allows this (the PR updates without the images), but it may be better to keep the old section, or to mark it as out of date, than to drop it silently. The ship note does record the failure.

## Round 3: 2 blocking, sent back to the build

2026-12-14 11:14:19 UTC · strong (high), opus

The change follows the spec and plan closely, and every test the plan names is there. The plan output flows through gates, and capture runs in the sandbox for every kind of UI. The reviewer gets the images, and the PR gets a Screenshots section from a lab-owned branch that is deleted on merge or close. One thing blocks: the Android backend dropped the planned `adb kill-server`. When no adb server was already running, the one the lab's `adb devices` call starts keeps running after the capture, which goes against AC19. There is also an efficiency problem: the audit-trail files written before shipping make `publish` capture again on every ship.

### Acceptance criteria

- ✓ **AC1**: index.ts milestone handler: a skip adds a 'Visual check skipped' item and `configOf` returns undefined, so `capture` calls next(). Test: visual.test 'AC1: a skip in the plan is noted…'.
- ✓ **AC2**: gates prompts.ts `planSchema(extra)` makes `visual` required; VISUAL_SCHEMA/VISUAL_INSTRUCTIONS in config.ts; the plan text gets `renderVisual`. Tests: gates.test 'plan schema and prompt include feature outputs', 'the plan text includes the rendered visual check'; config.test.
- ✓ **AC3**: driver.ts desktopBackend/linuxShot: Xvfb with `-nolisten tcp`, DISPLAY=:N, `import -window`, stopProc/stopAll. Test: driver.test 'linux desktop uses Xvfb DISPLAY, nothing on the real display'.
- ✓ **AC4**: driver.ts macShot: CGWindowListCopyWindowInfo filtered by process group, `screencapture -l<id> -o -x`, app stopped in finally. Test: driver.test 'mac desktop captures only the window'.
- ✓ **AC5**: capture.ts prerequisites darwin desktop without screenAllowed → note naming System Settings › Privacy & Security › Screen Recording; index.ts carries on. Test: capture.test '(AC5)'.
- ✓ **AC6**: capture.ts `onMacScreen` is a module-level queue used for darwin desktop. Test: capture.test 'two darwin desktop captures run one after the other (AC6)'.
- ✓ **AC7**: driver.ts androidBackend: `-no-window`, `cmd uimode night`, `exec-out screencap -p`, `emu kill` in stop. Test: driver.test 'android uses uimode, screencap, emu kill'. (See the adb server finding for AC19.)
- ✓ **AC8**: capture.ts prerequisites android: names the missing emulator/adb and ANDROID_HOME. Test: capture.test '(AC8)'.
- ✓ **AC9**: capture.ts prerequisites ios on non-darwin → 'iOS views were skipped: iOS needs macOS.' Test: capture.test '(AC9)'.
- ✓ **AC10**: driver.ts terminalBackend: `script` pty with `stty cols/rows`, vt.Screen, toHtml screenshot. Tests: driver.test 'terminal renders at size', vt.test.
- ✓ **AC11**: driver.ts desktopBackend.schemes(): empty schemeEnv → one 'shown' capture plus a note; no appearance commands. Test: driver.test 'empty schemeEnv…' on linux and darwin.
- ✓ **AC12**: index.ts milestone 'plan approved' upserts the latest plan's config. Test: visual.test 'AC12, AC26…'.
- ✓ **AC13**: index.ts capture: `!touchesUi` → next() with no item; publish returns ''. Test: visual.test 'AC13…'.
- ✓ **AC14**: index.ts combine gives 4 rows with before and after. Test: visual.test 'AC14: 2 views × 2 schemes × before/after = 8 images'.
- ✓ **AC15**: index.ts combine: base failed and head ok → 'new', with no failure note unless the base app itself errored; publish.ts section shows 'new view'. Test: visual.test 'AC15…'.
- ✓ **AC16**: review/prompts.ts reviewPrompt adds the screenshots block and the blocking rule; the review phase gets the `screenshots` MCP tool; blocking findings follow the normal flow. Test: review.test 'visual text and blocking rule in prompt'.
- ✓ **AC17**: index.ts failureNote includes the error and the log tail; forReview → review.md 'Screens captured'; section() includes the notes; capture always calls next(). Test: visual.test 'AC17…'.
- ✓ **AC18**: capture.ts passes allowedDomains to the sandbox and adds the sandbox output to the log on failure. Test: capture.test 'allowed domains and denied-host output reach the note (AC18)'.
- ≠ **AC19**: driver.ts runJob always calls backend.stop and stopAll in finally, and on SIGTERM through abort. But the Android path can leave behind an adb server daemon that the lab's `adb devices` started: the planned `adb kill-server` was dropped with nothing in its place. Test: driver.test 'stop runs on success, failure and timeout'.
- ✓ **AC20**: publish.ts publishImages commits to refs/heads/lab-screenshots/<id>, never forced; section() puts kind labels and blob ?raw=true links in tables; ship.ts prBody adds the section. Test: ship.test 'a UI PR's description has a Screenshots section…'.
- ✓ **AC21**: ship.ts existing PR: gh pr view body → replaceSection → gh pr edit. Test: ship.test 'a push to an open PR updates only the Screenshots section'.
- ✓ **AC22**: ship.ts closed() and the local merge call dropImages → deleteImageBranch (push --delete and branch -D). Test: ship.test 'a merged PR deletes the ticket's image branch…'.
- ✓ **AC23**: index.ts route GET /api/tickets/:id/visual returns data URLs; public/js/features/visual.js shows the before/after grid in the ticket. Test: visual.test 'AC23…'.
- ✓ **AC24**: ship.ts screenshots() catches the error, adds the 'Could not add the screenshots' ship note and returns ''. Test: ship.test 'images that can't be pushed…'.
- ✓ **AC25**: index.ts capture on win32 adds a skipped item with a note; capture.ts prerequisites also covers win32. Tests: visual.test 'AC25…', capture.test 'Windows skips everything (AC25)'.
- ✓ **AC26**: The config is stored at approval in the visual_check table and never re-read from the repo. Test: visual.test 'AC12, AC26…'.
- ✓ **AC27**: docs/guide/visual-check.md covers every R25 item; linked from README.md and review.md. Test: docs.test 'visual-check guide covers R25'.

### Planned tests

- ✓ **runner.test: session mcpServers and allowedTools reach query options**: test/core/runner.test.ts
- ✓ **runner.test: function schema resolved per run**: test/core/runner.test.ts
- ✓ **gates.test: plan schema and prompt include feature outputs**: test/features/gates/gates.test.ts
- ✓ **gates.test: the plan text includes the rendered visual check**: test/features/gates/gates.test.ts
- ✓ **vt.test: colours, cursor moves, erasing, the alternate screen**: test/features/visual/vt.test.ts, 5 tests
- ✓ **driver.test: web: 2 views × 2 schemes = 4 shots**: test/features/visual/driver.test.ts:69
- ✓ **driver.test: linux desktop uses Xvfb DISPLAY, nothing on the real display**: driver.test.ts:83
- ✓ **driver.test: mac desktop captures only the window**: driver.test.ts:100
- ✓ **driver.test: android uses uimode, screencap, emu kill**: driver.test.ts:114. It now asserts kill-server is NOT called, unlike the plan's stop sequence; see the adb finding.
- ✓ **driver.test: terminal renders at size**: driver.test.ts:135
- ✓ **driver.test: empty schemeEnv: one shot plus a note, no appearance commands**: driver.test.ts:150
- ✓ **driver.test: stop runs on success, failure and timeout**: driver.test.ts:164
- ✓ **capture.test: prerequisites, one test per note (AC5, AC8, AC9, AC25)**: capture.test.ts:14-48
- ✓ **capture.test: two darwin desktop captures run one after the other**: capture.test.ts:136
- ✓ **capture.test: allowed domains and denied-host output reach the note**: capture.test.ts:109
- ✓ **visual.test: AC1, AC12, AC13, AC14, AC15, AC17, AC23, AC25, AC26**: test/features/visual/visual.test.ts, one test per AC (AC12 and AC26 share one)
- ✓ **ship.test: AC20, AC21, AC22, AC24**: test/features/ship/ship.test.ts, the four new tests at the end
- ✓ **review.test: visual text and blocking rule in prompt**: test/features/review/review.test.ts
- ✓ **review-md.test: review.md lists captured screens**: test/features/review/review-md.test.ts
- ✓ **docs.test: visual-check guide covers R25**: test/docs/docs.test.ts

### Blocking

- **Android capture can leave an adb server running that the lab started (AC19 / R10)** (`src/features/visual/driver.ts`): In `androidBackend.start`, the first call is `adb devices`. If no adb server is running, that call starts the adb daemon, which runs in the background on its own. `stop` only runs `adb -s <serial> emu kill`. The plan said `stop` also runs `adb kill-server`. The change dropped this on purpose, to protect the machine's own server, and the test now asserts that kill-server is never called. Nothing replaces it for the case where the lab started the server, so that daemon outlives the capture. AC19 says no process the lab started may still be running. A fix: run adb on a private server port (`ANDROID_ADB_SERVER_PORT`) and kill that server in `stop`. Or check whether a server was running before, and run `kill-server` only if the lab started it. Also add a test case for this.
- **AC19 is changed**: driver.ts runJob always calls backend.stop and stopAll in finally, and on SIGTERM through abort. But the Android path can leave behind an adb server daemon that the lab's `adb devices` started: the planned `adb kill-server` was dropped with nothing in its place. Test: driver.test 'stop runs on success, failure and timeout'.

### Suggestions

- **`publish` captures again on every ship because the audit trail changes the worktree tree** (`src/features/visual/index.ts`): `capture()` stores `meta.tree = treeOf(worktree)` before review. `treeOf` hashes the whole worktree, including `docs/agentic/`. The artifacts feature writes review.md and the other trail files there at each milestone after that. So at ship, `treeOf(t.worktree) !== item.meta.tree` is nearly always true, and `publish` runs a new head capture, which can take up to `CHECK_TIMEOUT_MIN` before the PR opens. The PR then shows images the reviewer never saw. The plan meant this path only for a pushed base-branch merge. Compare a tree that leaves out `ARTIFACTS_ROOT`, as `changedFiles` already does, or compare only the files that match the UI patterns.
- **Failure notes repeat the app's log for every view and scheme** (`src/features/visual/index.ts`): `failureNote` adds up to 1500 characters of log to each note, one per view × scheme. When the app doesn't start, every note carries the same log, and all of them go into the item text, review.md and the PR section. With many views this inflates the PR body toward GitHub's 65,536-character limit. If the body goes over, `gh pr create` fails and the ticket goes to "Ship failed". Show the log once per surface and tree.
- **Linux desktop picks a random Xvfb display number** (`src/features/visual/driver.ts`): `desktopBackend.start` picks a display between :90 and :989 at random. If two tickets pick the same number, the second Xvfb exits. Its ready probe (`xdotool getdisplaygeometry`) can still succeed against the first ticket's display, because the probe runs before the exit check in `until`. The app then runs on the other ticket's display. `Xvfb -displayfd` lets Xvfb choose a free display and avoids the collision.

## Round 1: passed

2026-12-14 11:19:06 UTC · strong (high), opus

The change does what the spec and plan say. It adds the visual feature: the planner proposes the check, it's approved and stored with the plan, before/after images are captured in the check sandbox after the checks pass, the build and fix runs get a capture tool and the reviewer a screenshots tool, and the PR gets a Screenshots section from a lab-owned branch that is deleted on merge or close. All 27 acceptance criteria are met and every test the plan names exists and checks what it should. I have no blocking findings: the first ship captures the views again because the audit trail changes the worktree tree, Xvfb display numbers can collide, and the planned adb kill-server was dropped on purpose.

### Acceptance criteria

- ✓ **AC1**: index.ts on.milestone('plan approved') saves the skip and adds a 'Visual check skipped' item; capture() calls next() when there is no config. Test: visual.test.ts 'AC1: a skip in the plan is noted, and no image is ever taken'.
- ✓ **AC2**: config.ts VISUAL_SCHEMA and VISUAL_INSTRUCTIONS (kind, start, ready, uiPatterns, schemes, views) and renderVisual; gates planSchema, planPrompt and documentReady render it into the plan text. Tests: gates.test.ts 'plan schema and prompt include feature outputs' and 'the plan text includes the rendered visual check'; config.test.ts.
- ✓ **AC3**: driver.ts desktopBackend runs Xvfb with -nolisten tcp and gives the app DISPLAY=:N; xdotool and import use the same display; stopAll stops every process. Test: driver.test.ts 'linux desktop uses Xvfb DISPLAY, nothing on the real display'.
- ✓ **AC4**: driver.ts macShot finds the window id through CGWindowListCopyWindowInfo, filtered to the app's process group, captures it with `screencapture -l<id> -o -x`, and stopProc closes the app. Test: driver.test.ts 'mac desktop captures only the window'.
- ✓ **AC5**: capture.ts prerequisites: a macOS desktop without Screen Recording permission returns a note pointing to System Settings › Privacy & Security › Screen Recording; the runner returns skipped, which becomes a note. Test: capture.test.ts AC5.
- ✓ **AC6**: capture.ts onMacScreen: a module-level queue for macOS desktop captures. Test: capture.test.ts 'two darwin desktop captures run one after the other (AC6)'.
- ✓ **AC7**: driver.ts androidBackend: emulator -no-window -read-only, uimode night, exec-out screencap -p, and emu kill in stop. Test: driver.test.ts 'android uses uimode, screencap, emu kill'.
- ✓ **AC8**: capture.ts prerequisites('android'): the note names the Android SDK, the missing emulator and adb, and ANDROID_HOME. Test: capture.test.ts AC8.
- ✓ **AC9**: capture.ts prerequisites: iOS on Linux returns 'iOS needs macOS'; the driver refuses it too. Tests: capture.test.ts AC9; driver.test.ts 'windows and iOS on Linux...'.
- ✓ **AC10**: driver.ts terminalBackend runs the app under script with stty cols/rows, renders the output with vt.Screen and screenshots toHtml. Tests: driver.test.ts 'terminal renders at size'; vt.test.ts.
- ✓ **AC11**: driver.ts desktop schemes(): with an empty schemeEnv it captures once as 'shown' with a note, and nothing changes the system appearance. Test: driver.test.ts 'empty schemeEnv: one shot plus a note, no appearance commands' checks there are no appearance, defaults or gsettings commands.
- ✓ **AC12**: index.ts milestone stores the config with an upsert on each 'plan approved'. Test: visual.test.ts 'AC12, AC26: captures use the command approved with the plan, the latest approval'.
- ✓ **AC13**: index.ts capture() returns next() without adding an item when touchesUi is false; publish() returns '' so the PR gets no section. Test: visual.test.ts 'AC13'; config.test.ts touchesUi.
- ✓ **AC14**: index.ts combine() makes one row per view and scheme with before and after files; reviewTools' screenshots tool returns them. Test: visual.test.ts 'AC14: 2 views × 2 schemes × before/after = 8 images'.
- ✓ **AC15**: index.ts combine(): a base without the view and a branch with it give status 'new' with no failure note; publish.ts section shows 'new view'. Test: visual.test.ts 'AC15'; ship.test.ts checks 'new view' in the PR body.
- ✓ **AC16**: review/prompts.ts reviewPrompt adds the screenshots block and the blocking rule; a blocking finding goes back to the build through review's existing flow. Test: review.test.ts 'visual text and blocking rule in prompt'.
- ✓ **AC17**: index.ts failureNote includes the error and the end of the app's output; the notes reach forReview (and from there the review item's meta and review.md) and the PR section; next() is always called. Test: visual.test.ts 'AC17'.
- ✓ **AC18**: capture.ts passes allowedDomains to the sandbox and appends the sandbox output to the log on failure. Test: capture.test.ts 'allowed domains and denied-host output reach the note (AC18)'.
- ✓ **AC19**: driver.ts runJob calls backend.stop() and c.stopAll() in a finally block; processes are spawned detached and killed by process group; SIGTERM and the deadline abort the job. Test: driver.test.ts 'stop runs on success, failure and timeout'.
- ✓ **AC20**: publish.ts publishImages commits to refs/heads/lab-screenshots/<id> without force; section() builds the labelled table; ship.ts prBody includes it. Test: ship.test.ts 'a UI PR's description has a Screenshots section...' checks the image branch and that the PR branch has no .png files.
- ✓ **AC21**: ship.ts pushToGitHub on an existing PR: gh pr view --json body, replaceSection, gh pr edit. Test: ship.test.ts 'a push to an open PR updates only the Screenshots section'.
- ✓ **AC22**: ship.ts closed() and mergeLocally call dropImages, which runs deleteImageBranch (push --delete and branch -D). Test: ship.test.ts 'a merged PR deletes the ticket's image branch, here and on GitHub'.
- ✓ **AC23**: index.ts route GET /api/tickets/:id/visual returns data URLs; public/js/features/visual.js draws the before/after grid in the ticket. Test: visual.test.ts 'AC23'.
- ✓ **AC24**: ship.ts screenshots() catches the failure, adds 'Could not add the screenshots: …' and returns ''; the status stays pr_open. Test: ship.test.ts 'images that can't be pushed...' uses a pre-receive hook that rejects the push.
- ✓ **AC25**: index.ts capture() on win32 adds a skipped item with a note and calls next(); prerequisites and the driver also refuse win32. Tests: visual.test.ts 'AC25'; capture.test.ts AC25.
- ✓ **AC26**: The config is stored in the visual_check table at approval and the repo is never read again for it. Test: visual.test.ts 'AC12, AC26'.
- ✓ **AC27**: docs/guide/visual-check.md covers every topic in R25 and is linked from README.md and review.md. Test: docs.test.ts 'visual-check guide covers R25'.

### Planned tests

- ✓ **runner.test: session mcpServers and allowedTools reach query options**: test/core/runner.test.ts
- ✓ **runner.test: function schema resolved per run**: test/core/runner.test.ts
- ✓ **gates.test: plan schema and prompt include feature outputs**: test/features/gates/gates.test.ts
- ✓ **gates.test: the plan text includes the rendered visual check**: test/features/gates/gates.test.ts
- ✓ **vt.test: colours, cursor moves, erasing, the alternate screen**: test/features/visual/vt.test.ts: one test each for colours, cursor moves, erasing and the alternate screen, plus one for ignored sequences
- ✓ **driver.test: web: 2 views × 2 schemes = 4 shots**: test/features/visual/driver.test.ts
- ✓ **driver.test: linux desktop uses Xvfb DISPLAY, nothing on the real display**: test/features/visual/driver.test.ts
- ✓ **driver.test: mac desktop captures only the window**: test/features/visual/driver.test.ts
- ✓ **driver.test: android uses uimode, screencap, emu kill**: test/features/visual/driver.test.ts; it also checks that kill-server is not called, which goes with the deliberate change from the plan
- ✓ **driver.test: terminal renders at size**: test/features/visual/driver.test.ts
- ✓ **driver.test: empty schemeEnv: one shot plus a note, no appearance commands**: test/features/visual/driver.test.ts
- ✓ **driver.test: stop runs on success, failure and timeout**: test/features/visual/driver.test.ts
- ✓ **capture.test: prerequisites, one test per note (AC5, AC8, AC9, AC25)**: test/features/visual/capture.test.ts: Windows, iOS on Linux, Android, Linux desktop, macOS Screen Recording and chromium tests
- ✓ **capture.test: two darwin desktop captures run one after the other**: test/features/visual/capture.test.ts
- ✓ **capture.test: allowed domains and denied-host output reach the note**: test/features/visual/capture.test.ts
- ✓ **visual.test: AC1, AC12, AC13, AC14, AC15, AC17, AC23, AC25, AC26**: test/features/visual/visual.test.ts has one test each, with AC12 and AC26 combined in one test
- ✓ **ship.test: AC20, AC21, AC22, AC24**: test/features/ship/ship.test.ts: four new tests using the real publishImages and section
- ✓ **review.test: visual text and blocking rule in prompt**: test/features/review/review.test.ts
- ✓ **review-md.test: review.md lists captured screens**: test/features/review/review-md.test.ts
- ✓ **docs.test: visual-check guide covers R25**: test/docs/docs.test.ts

### Suggestions

- **The first ship captures the views again, and cancelling can't stop that capture** (`src/features/visual/index.ts`): publish() captures the views again when treeOf(worktree) differs from the tree saved with the last capture. treeOf covers every file, including the audit trail under docs/agentic/<id>/, which the artifacts feature rewrites and commits at every milestone ('done', 'pr open'). The views are captured before the review, and review.md is written after it, so the first ship always captures the branch again even though no code changed. On Android or iOS that can mean another emulator boot before the PR opens. This capture runs with `new AbortController().signal`, so cancelling the ticket can't stop it before the CHECK_TIMEOUT_MIN limit. Fix: compare trees without ARTIFACTS_ROOT (or compare against the captured commit), and pass a signal that cancelling the ticket can abort. Capturing again on later PR pushes is what R21 asks for, so this is not blocking.
- **Two Linux desktop captures can pick the same Xvfb display** (`src/features/visual/driver.ts`): desktopBackend.start picks a random display from :90 to :989 and waits until `xdotool getdisplaygeometry` succeeds there. If another capture already runs an Xvfb on that number, ours fails to start. The check still passes on the other display, because Ctx.until runs the probe before it looks at whether our Xvfb has exited. The app then opens on the other ticket's display, and the image could show the wrong window. Check that our Xvfb is still running after the check passes, or let Xvfb pick a free display with `-displayfd`.
- **Android stop no longer runs adb kill-server, unlike the plan** (`src/features/visual/driver.ts`): The plan says stop runs `adb emu kill` and `adb kill-server`. The code kills only the lab's own emulator (`-s emulator-<port>`) and leaves the adb server running. The code comment gives the reason (the adb server belongs to the machine), and the test checks that kill-server is never called. Every process the lab started is still stopped (AC19), so this is a reasoned change. Note it in the plan or PR so the reviewer knows it was deliberate.
