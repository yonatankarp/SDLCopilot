# Plan: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| | |
|---|---|
| Ticket | `t-mxn00lru-90bd` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal

Add a `visual` feature with three parts:
- The planner proposes a visual check (web, desktop, Android, iOS or terminal), and you approve it with the plan.
- The lab captures before/after images in the check sandbox. The build agent can capture too, and the reviewer looks at the images.
- On GitHub, the images go to a lab-owned branch, `lab-screenshots/<name>`, and show in a "Screenshots" section of the PR description. A local repo shows them in the ticket.

## Changes

1. **Core: `src/core/feature.ts` and `src/core/runner.ts`**
   - Add `Feature.planOutput?: { key; schema; instructions; render(value): string }`.
   - Add `Core.planOutputs()`: the features' plan outputs, in feature order, like `sections()`.
   - Add `SessionAdds.mcpServers` and `SessionAdds.allowedTools`. The runner merges them into `mcpServers` and `allowedTools`, and keeps `strictMcpConfig`.
   - `PhaseDef.schema` may be a function; the runner calls it for each run.
   - Tests in `runner.test.ts`:
     - "session mcpServers and allowedTools reach query options"
     - "function schema resolved per run"

2. **Gates: `src/features/gates/prompts.ts` and `index.ts`**
   - `planSchema(extra)` replaces `PLAN_SCHEMA`: it adds each output's `key` as a required property. The plan phase uses `schema: () => planSchema(core.planOutputs())`.
   - `planPrompt` and `planFromSpecPrompt` add each output's `instructions`.
   - In `documentReady`, the plan item's text is the plan plus `render(out[key])` for each output, so the plan card, `plan.md`, the plan check and the build handoff all show the visual check. The raw value goes into `meta[key]`.
   - Tests in `gates.test.ts`:
     - "plan schema and prompt include feature outputs"
     - "the plan text includes the rendered visual check"

3. **New `src/features/visual/config.ts`**
   - Types:
     - `UiKind = web | desktop | android | ios | terminal`
     - `Step { action: click | type | key | wait | openUrl; target; text }`
     - `View { name; target; steps }`
     - `Surface { kind; start; ready; device; size; schemes: (light | dark)[]; schemeEnv: { light; dark }; views }`
     - `VisualOutput { skip: string; uiPatterns: string[]; surfaces: Surface[] }`
   - Export `VISUAL_SCHEMA`, `VISUAL_INSTRUCTIONS`, `renderVisual(v)` (a "## Visual check" section listing each field, or "Skipped: <reason>") and `parseVisual(unknown)` (validates; anything invalid is a skip with the reason).
   - `touchesUi(files, patterns)` uses `path.matchesGlob`.

4. **New `src/features/visual/vt.ts`**
   - A minimal terminal screen: `new Screen(cols, rows)`, `write(bytes)` and `toHtml(theme)`.
   - It handles printable characters, CR, LF, BS, TAB, CSI cursor moves (A–D, G, H, f, d), erasing (J, K), SGR colours (16, 256 and true colour, bold, inverse) and the alternate screen; other sequences are ignored.
   - The `light` and `dark` themes are the renderer's own.
   - Tests in `vt.test.ts`: colours, cursor moves, erasing, the alternate screen.

5. **New `src/features/visual/driver.ts`**
   - Runs inside the sandbox: `node driver.ts <job.json>`. The job is `{ surface, views, cwd, outDir, platform }`. It writes `outDir/result.json` with `{ shots: [{ view, scheme, file?, error? }], log }`, where `log` is the tail of the app's output.
   - Backends implement `start`, `capture` and `stop`, and take an injected `exec` and `spawn` for tests.
   - **web**: starts the app (detached process group), then polls the `ready` URL. Uses playwright-core chromium with the sandbox's proxy and loopback bypassed. Each scheme gets a context with `colorScheme` and the `size` viewport; each view is a `goto`, then its steps, then a full-page screenshot.
   - **terminal**: runs the app under `script` (the pty) at the `size`, writes the steps' keys, feeds the output to `vt.Screen`, then screenshots `toHtml` in chromium with that scheme's theme.
   - **desktop on Linux**: `Xvfb :N -nolisten tcp`, the app with `DISPLAY=:N`, `xdotool search --sync --pid` for the window, `import -window <id>`, and `xdotool` for steps.
   - **desktop on macOS**: finds the window with `osascript -l JavaScript` and `CGWindowListCopyWindowInfo`, filtered by the app's process group, then `screencapture -l<id> -o -x`. It closes the app afterwards.
   - **Desktop schemes**: the app is restarted once per scheme with that scheme's `schemeEnv`. If `schemeEnv` is empty, the app starts once and is captured as shown, with the note "only the shown scheme". The driver never changes system appearance.
   - **android**: `emulator -avd <device> -no-window`, then `adb wait-for-device` and `sys.boot_completed`, then the start command. The scheme is set with `adb shell cmd uimode night`. Steps use `input tap|text|keyevent`. Captures use `adb exec-out screencap -p`. `stop` runs `adb emu kill` and `adb kill-server`.
   - **ios** (macOS only): `xcrun simctl boot`/`bootstatus`, the start command, `simctl launch`, `simctl ui appearance`, `simctl io screenshot`, and steps limited to `openUrl`. `stop` runs `simctl shutdown` when the driver booted the simulator.
   - `stop` always runs (in a `finally`, and on SIGTERM), then the driver kills its process group.
   - Tests in `driver.test.ts`, each with fake exec and spawn:
     - "web: 2 views × 2 schemes = 4 shots"
     - "linux desktop uses Xvfb DISPLAY, nothing on the real display" (AC3)
     - "mac desktop captures only the window" (AC4)
     - "android uses uimode, screencap, emu kill" (AC7)
     - "terminal renders at size" (AC10)
     - "empty schemeEnv: one shot plus a note, no appearance commands" (AC11)
     - "stop runs on success, failure and timeout" (AC19)

6. **New `src/features/visual/capture.ts`**
   - `prerequisites(kind, platform, which, screenAllowed)` returns a skip note or nothing:
     - `win32`: everything is skipped.
     - iOS on Linux: "iOS needs macOS".
     - Missing `Xvfb`, `xdotool` or `import`, missing `emulator`/`adb` (looked up through `ANDROID_HOME`), or missing `xcrun`: the note names the tool and how to install it.
     - macOS desktop without Screen Recording permission (`CGPreflightScreenCaptureAccess` via `osascript`): the note says how to grant it under System Settings › Privacy & Security.
     - The playwright chromium isn't installed: `npx playwright install chromium`.
   - `createCaptureRunner({ dataDir, allowedDomains, timeoutMs })` returns `RunCapture(ticket, cfg, tree: "base" | "head", signal)`:
     - **For the base**: `git worktree add --detach` at the base commit under `dataDir/visual/<id>/base-<sha>`; removed afterwards.
     - **Sandbox**: the driver runs through `runInSandbox`, with `readable` extended by the lab's code folder, the playwright browsers folder and `~/.android`. `SandboxPaths` gets an optional `writable` (Android: `~/.android/avd`). The capture's time limit is `CHECK_TIMEOUT_MIN`, emulator boot included.
     - **macOS desktop**: captures go through a module-level queue (`macScreenQueue`), so they run one at a time across tickets.
   - Tests in `capture.test.ts`:
     - prerequisites, one test per note (AC5, AC8, AC9, AC25)
     - "two darwin desktop captures run one after the other" (AC6)
     - "allowed domains and denied-host output reach the note" (AC18)

7. **New `src/features/visual/index.ts`**: `visual({ runCapture, platform, baseOf, changedFiles, dataDir }): FeatureFactory`
   - Plus `prompts.ts`.
   - Migration: `CREATE TABLE visual_check (ticket_id TEXT PRIMARY KEY, config TEXT NOT NULL)`.
   - `planOutput`: `{ key: "visual", schema, instructions, render: renderVisual }`.
   - `on.milestone("plan approved")`: stores `parseVisual` of the approved plan's `meta.visual`. A skip adds a `visual` item with the note (AC1, AC2). Later edits to the repo don't change the stored config (AC12, AC26).
   - `afterBuild: capture`, installed between checks and review. It skips with a note, and always calls `next()`, when:
     - the ticket has no config
     - the platform is `win32`
     - `touchesUi` is false (AC13); in that case no item is added
   - Otherwise it captures before and after for each surface. The "before" images of a base sha are reused when the config hash is the same.
   - Status per view and scheme:
     - the base failed and the head is ok: `new` (AC15)
     - the base is ok and the head failed: `removed`
     - otherwise: `ok` or `failed`, with the error and the end of the log (AC17)
   - It adds a `visual` item: `{ tree: treeOf(worktree), base, shots: [{ surface, view, scheme, status, before?, after?, note? }], notes }`. Files are kept in `dataDir/visual/<id>/<n>/<slug>-<scheme>-<before|after>.png`.
   - `session`:
     - **Build phase**: an MCP server `visual` with the tool `capture({ views? })`. It captures the worktree and returns image blocks plus notes. A failure is returned as text and never fails a check (AC14, R18).
     - **Review phase**: the tool `screenshots()` returns the latest item's images, labelled.
     - Both tools are in `allowedTools`.
   - `api`:
     - `forReview(id)`: the views captured, the notes, and how to call `screenshots`.
     - `publish(t, gh)`: the PR section, or `""`.
     - `cleanup(t)`
   - Route `GET /api/tickets/:id/visual`: the latest shots as data URLs (AC23).
   - `artifacts`: none. The captures are listed in `review.md`.
   - Tests in `visual.test.ts`, each with a fake `runCapture`:
     - AC1, AC12, AC13, AC14 (8 images), AC15, AC17, AC23, AC25, AC26

8. **New `src/features/visual/publish.ts`**: `publishImages(t, item, gh)`
   - Builds a commit on `refs/heads/lab-screenshots/<name>`:
     - `hash-object -w` for each image
     - a throwaway `GIT_INDEX_FILE`, `update-index --cacheinfo`, `write-tree`
     - `commit-tree -p <origin tip if any>`, authored by `agentic-sdlc-lab`
     - `update-ref`, then `push origin <ref>` (never forced)
   - `section(item, owner, name, sha)` returns Markdown between `<!-- lab:screenshots -->` and `<!-- /lab:screenshots -->`:
     - "## Screenshots"
     - per surface and view, a table with the scheme and the before and after images (`https://github.com/<o>/<n>/blob/<sha>/<path>?raw=true`)
     - "new view" or "removed" where it applies
     - the notes
   - `replaceSection(body, section)`
   - `deleteImageBranch(t)`: `push --delete` and `branch -D`, each ignoring "not found".
   - If the item's tree differs from the worktree's tree (a base-branch merge was pushed) and UI is still touched, it recaptures first.

9. **Ship: `src/features/ship/ship.ts`**
   - `prBody` takes `shots: string` and adds it before the `---`.
   - `pushToGitHub` calls `publish`, inside a try/catch:
     - Failure adds the ship note "Could not add the screenshots: …"; the status stays `pr_open` (AC24).
     - On an existing PR, it runs `gh pr view --json body`, then `replaceSection`, then `gh pr edit --body` (AC21).
   - `closed()` and the local merge call `cleanup` (AC22).
   - Tests in `ship.test.ts`: AC20, AC21, AC22, AC24.

10. **Review: `src/features/review/prompts.ts` and `index.ts`**
    - `reviewPrompt(h, diff, checkCommand, visual?)` adds the visual text and: "Look at the screenshots. A broken layout, a change that doesn't show, or a mismatch with the spec is a blocking finding naming the view, the scheme and the image."
    - The review item's meta stores `visual`. `renderReviews` adds "### Screens captured" for each round.
    - Tests:
      - `review.test.ts`: "visual text and blocking rule in prompt" (AC16)
      - `review-md.test.ts`: "review.md lists captured screens"

11. **`src/app.ts`**
    - Install `visual(...)` after `checks` and before `review`, with `createCaptureRunner` and `baseOf` (as for context).
    - `changedFiles` comes from `reviewDiff` names.

12. **`public/js/features/visual.js`** and **`public/css/features/visual.css`**
    - `registerItem("visual")`: notes, and a before/after grid for each view and scheme, fetched from the route.
    - Imported in `main.js`.

13. **`package.json`**
    - Add `playwright-core` (already installed through `@playwright/test`) to `dependencies`. Update the lock file's root entry by hand.

14. **Docs**
    - New `docs/guide/visual-check.md`: kinds, what you approve, what each kind needs installed, the Screen Recording permission, when it runs, the image branch and its deletion, when it skips (Windows, iOS on Linux).
    - Link it from `docs/guide/README.md` and `review.md`.
    - Test in `docs.test.ts`: "visual-check guide covers R25" (AC27).

## Verification

Run `npm run check && npm test`. Each acceptance criterion is proved by:

| AC | Test |
|---|---|
| AC1 | visual.test |
| AC2 | gates.test (schema, prompt, rendered plan) |
| AC3 | driver.test (linux desktop) |
| AC4 | driver.test (mac desktop) |
| AC5 | capture.test |
| AC6 | capture.test |
| AC7 | driver.test (android) |
| AC8 | capture.test |
| AC9 | capture.test |
| AC10 | driver.test and vt.test |
| AC11 | driver.test |
| AC12 | visual.test |
| AC13 | visual.test |
| AC14 | visual.test |
| AC15 | visual.test |
| AC16 | review.test |
| AC17 | visual.test |
| AC18 | capture.test |
| AC19 | driver.test |
| AC20 | ship.test |
| AC21 | ship.test |
| AC22 | ship.test |
| AC23 | visual.test (route) |
| AC24 | ship.test |
| AC25 | visual.test |
| AC26 | visual.test |
| AC27 | docs.test |

By hand: a web ticket on this repo, a JavaFX app on Linux, and an Android emulator.

## Risks and open questions

- **The sandbox may block macOS GUI captures.** Seatbelt may deny WindowServer and CoreSimulator, so macOS desktop and iOS captures may fail. They would then end as failure notes, not crashes. Decide whether to allow those helpers outside the sandbox.
- **Base worktrees lack installed dependencies.** The start command must install them, which needs `VERIFY_ALLOWED_DOMAINS`.
- **Image links on private repos.** `blob/...?raw=true` images render only for viewers with access.
- **Gates now renders other features' outputs.** It does this through `planOutputs` only, so the architecture rule holds.

## Task list

1. **Core hooks for plan outputs and sessions**: Changes 1 and 2 (feature.ts, runner.ts, gates) (AC2) Check: `node --test test/core/runner.test.ts test/features/gates/gates.test.ts`
2. **Visual config and terminal renderer**: Changes 3 and 4 (AC2, AC10) Check: `node --test "test/features/visual/*.test.ts"`
3. **Capture driver backends**: Change 5 (AC3, AC4, AC7, AC10, AC11, AC19) Check: `node --test test/features/visual/driver.test.ts`
4. **Prerequisites and sandboxed capture runner**: Change 6, plus SandboxPaths.writable in checks/sandbox.ts (AC5, AC6, AC8, AC9, AC18, AC25) Check: `node --test test/features/visual/capture.test.ts test/features/checks/sandbox.test.ts`
5. **Visual feature: approval, after-build capture, tools, route**: Changes 7, 11, 12, 13 (AC1, AC12, AC13, AC14, AC15, AC17, AC23, AC25, AC26) Check: `node --test test/features/visual/visual.test.ts`
6. **Reviewer sees screenshots**: Change 10 (AC16) Check: `node --test "test/features/review/*.test.ts"`
7. **PR screenshots on a lab-owned branch**: Changes 8 and 9 (AC20, AC21, AC22, AC24) Check: `node --test test/features/ship/ship.test.ts`
8. **Guide page and full check**: Change 14 (AC27) Check: `npm run check && npm test`

## Plan check: handed to you

The plan can't be built as is. Every acceptance criterion is assigned to a task and every task has a check command. But several designs clash with the code: the import from the checks feature, the sandbox's write rules, how the sandbox kills a capture, the old product name, and the task order. AC17 and AC19 are not really covered.

- ✓ **AC1**: Task 5 (Change 7): there is no stored config or the parsed result is a skip, so a visual item with the note is added, next() is always called, and publish returns "". Tested in visual.test (AC1).
- ✓ **AC2**: Tasks 1 and 2 (Changes 1–3): planSchema/planPrompt add the visual output, and documentReady renders it into the plan text. Tested in gates.test ("plan schema and prompt include feature outputs", "the plan text includes the rendered visual check"). Weak spot: no test checks that VISUAL_SCHEMA requires kind, start, ready, uiPatterns, schemes and views, and config.ts has no tests.
- ✓ **AC3**: Task 3 (Change 5): the Linux desktop backend uses Xvfb :N, DISPLAY=:N and xdotool/import. Tested in driver.test "linux desktop uses Xvfb DISPLAY, nothing on the real display".
- ✓ **AC4**: Task 3: the macOS backend runs screencapture -l<id> on the window found through CGWindowListCopyWindowInfo, then closes the app. Tested in driver.test "mac desktop captures only the window".
- ✓ **AC5**: Task 4 (Change 6): prerequisites() checks CGPreflightScreenCaptureAccess and returns a note on how to grant it. Tested in capture.test (one test per note); visual.next() continues.
- ✓ **AC6**: Task 4: a module-level macScreenQueue. Tested in capture.test "two darwin desktop captures run one after the other".
- ✓ **AC7**: Task 3: the Android backend (emulator -no-window, uimode, screencap, emu kill). Tested in driver.test "android uses uimode, screencap, emu kill". See the problem about the emulator not finding the AVD inside the sandbox (HOME and ANDROID_* env).
- ✓ **AC8**: Task 4: prerequisites() returns a note naming the missing emulator/adb and how to install it. Tested in capture.test.
- ✓ **AC9**: Task 4: prerequisites() returns "iOS needs macOS" on Linux. Tested in capture.test.
- ✓ **AC10**: Tasks 2 and 3: vt.Screen plus the terminal backend run under script at the approved size and render toHtml in chromium. Tested in vt.test and driver.test "terminal renders at size".
- ✓ **AC11**: Task 3: with an empty schemeEnv the app is started once with an "only the shown scheme" note and no appearance commands. Tested in driver.test "empty schemeEnv: one shot plus a note, no appearance commands".
- ✓ **AC12**: Task 5: the milestone("plan approved") handler stores parseVisual(meta.visual) of the approved plan, and a revision re-approves and replaces it. Tested in visual.test (AC12).
- ✓ **AC13**: Task 5: when touchesUi is false, there is no capture and no item, and publish returns "". Tested in visual.test (AC13). See the problem about changedFiles coming from a truncated reviewDiff.
- ✓ **AC14**: Task 5: before and after for each view and scheme, and the review tool screenshots() returns them. Tested in visual.test (8 images).
- ✓ **AC15**: Task 5: a base failure with a head success is marked `new`, and section() shows "new view". Tested in visual.test (AC15). See the problem about app-level failures being counted as new/removed.
- ✓ **AC16**: Task 6 (Change 10): reviewPrompt gets the visual text and the blocking rule. Tested in review.test "visual text and blocking rule in prompt". Sending the ticket back to the build is the review loop that already exists.
- ✗ **AC17**: visual.test (Task 5) only checks the visual item (status failed, error, end of the log) and that next() continues. No task tests that review.md and the PR description include the failure and the end of the app's output. review-md.test only checks "lists captured screens", and ship.test (Task 7) doesn't list AC17.
- ✓ **AC18**: Task 4: runInSandbox gets allowedDomains. Tested in capture.test "allowed domains and denied-host output reach the note". Caveat: runSandboxed annotates denials only when the exit code is non-zero, and the driver exits 0 after writing result.json.
- ✗ **AC19**: driver.test "stop runs on success, failure and timeout" only fakes a timeout inside the driver. The real time limit and cancel are runSandboxed's SIGKILL of the driver's process group (sandbox.ts:288-299). That kill skips the driver's finally/SIGTERM stop(), and it doesn't reach the web app, which the plan starts in its own detached process group. It also misses daemons such as the adb server and iOS simulators. No test covers the sandbox-level timeout.
- ✓ **AC20**: Task 7 (Changes 8 and 9): publishImages commits to refs/heads/lab-screenshots/<name>, and prBody gets the section. Tested in ship.test (AC20). This relies on the images being kept outside the worktree (see the problem about the sandbox's write rules).
- ✓ **AC21**: Task 7: on an existing PR, gh pr view --json body, then replaceSection, then gh pr edit --body; base-branch merges recapture first. Tested in ship.test (AC21).
- ✓ **AC22**: Task 7: closed() and the local merge call cleanup → deleteImageBranch (push --delete and branch -D). Tested in ship.test (AC22).
- ✓ **AC23**: Tasks 5 and 12: the route GET /api/tickets/:id/visual and registerItem("visual") show the before/after grid. Tested in visual.test (route).
- ✓ **AC24**: Task 7: publish is wrapped in try/catch, a failure adds a ship note, and the status stays pr_open. Tested in ship.test (AC24).
- ✓ **AC25**: Tasks 4 and 5: win32 is skipped in prerequisites() and in afterBuild, which calls next(). Tested in capture.test and visual.test (AC25).
- ✓ **AC26**: Task 5: captures use the config stored at approval, not the repo's scripts. Tested in visual.test (AC26).
- ✓ **AC27**: Task 8 (Change 14): docs/guide/visual-check.md, linked from README and review.md. Tested in docs.test "visual-check guide covers R25".

### Problems

- Architecture rule: in Change 6, visual/capture.ts runs the driver "through runInSandbox", and Task 4 extends SandboxPaths in src/features/checks/sandbox.ts. A file in src/features/visual that imports ../checks/sandbox.ts fails test/core/architecture.test.ts ("a feature imports only the core and itself"). The plan says nothing about injecting the sandbox runner from app.ts or moving it into core. Its Risks section claims the architecture rule holds, but only looks at gates.
- Old product name: Change 8 sets the image commits' author to `agentic-sdlc-lab`. test/docs/docs.test.ts ("the old name appears only in the design notes…") scans every tracked file, src included, for that string, so `npm test` fails. Use PRODUCT_NAME.
- Sandbox write rules: the sandbox denies dataDir (sandbox.ts:250) and allows writes only to the worktree, checkHome and tmp. The plan keeps base worktrees and images under dataDir/visual/<id>/…, and the driver writes outDir/result.json and the PNGs from inside the sandbox. The plan doesn't say whether outDir is made writable: SandboxPaths.writable only lists ~/.android/avd. If outDir goes into the ticket's worktree instead, ship's commitWork (`git add -A`) commits the images to the PR branch, which breaks R20/AC20.
- Timeout and cleanup (R10/AC19): runSandboxed sends SIGKILL to the driver's process group on timeout or abort, so the driver's finally/SIGTERM stop() never runs. The web backend starts the app in its own detached process group, so that kill misses it. The adb server and the iOS simulator (CoreSimulator) also outlive the group. The driver needs its own deadline shorter than CHECK_TIMEOUT_MIN, or the lab must run a cleanup outside the sandbox, and a test should cover the sandbox-level kill.
- Android inside the sandbox: the sandbox env sets HOME=checkHome, and ENV_KEEP drops ANDROID_HOME, ANDROID_SDK_ROOT and ANDROID_AVD_HOME. `emulator -avd <device>` therefore looks in checkHome/.android/avd and won't find the user's AVD. The plan only makes ~/.android readable and ~/.android/avd writable, and passes no env pointing the emulator there. AC7's fake-exec test hides this.
- Task order: Change 7's api (`publish(t, gh)`, `cleanup(t)`, and the recapture for base-branch merges) depends on publish.ts (Change 8: section, publishImages, deleteImageBranch), which isn't written until Task 7. If visual/index.ts imports ./publish.ts, Task 5's check `node --test test/features/visual/visual.test.ts` fails to load.
- Status mapping: Change 7 marks a base failure with a head success as `new`, and a base success with a head failure as `removed`, for every failure. If the branch breaks the app so it won't start, every view shows as "removed" instead of a capture failure with the error and log (R17). If the base won't start, for example because the base worktree has no installed dependencies (named in Risks), every view shows as "new view" and the failure is hidden. App or ready failures must be kept apart from a view that can't be reached.
- R5/AC13: changedFiles comes from the names in reviewDiff. That diff is cut at 150,000 characters (worktree.ts:69), so a large change can drop UI file names, and touchesUi then wrongly skips the capture. Use `git diff --name-only` against baseCommit plus untracked files.
- AC17: no test covers the review.md part or the PR part (the end of the app's output in the Screenshots section). Add them to review-md.test and ship.test.
- Change 3 (config.ts: VISUAL_SCHEMA, parseVisual, renderVisual, touchesUi) has no tests. Task 2's check would pass even if the schema left out the fields AC2 requires.
- Change 13: moving playwright-core to dependencies by editing only the lock file's root entry leaves its node_modules/playwright-core entry marked "dev": true. A production install (`npm ci --omit=dev`) would then leave out the browser driver the web capture needs.
