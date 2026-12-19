# Plan: Add a 2-minute end-to-end demo walkthrough to the README

| | |
|---|---|
| Ticket | `t-mxt5m0yz-5dc7` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Add `npm run demo`, which records a sped-up walkthrough of a ticket going all the way to merged, from the e2e server with its fake agent and fake gh. It saves the video as `docs/images/demo.mp4` with a poster `docs/images/demo.png`. The poster, linked to the video, replaces the board screenshot at the top of the README, and the docs test checks the embed.

## Changes

1. **`test/e2e/serve.ts`**: demo behaviour, switched on only when `E2E_DEMO=1`. Nothing changes when it is unset.
   - `const demo = process.env.E2E_DEMO === "1";`
   - Fake agent (`query`):
     - **Plan-check branch** (`"problems" in props`): when `demo`, take the AC ids from `text` the same way the `findings` branch does, then `yield result({ summary: "The plan covers every acceptance criterion.", criteria: ids.map((id) => ({ id, covered: true, how: "Step 1 and the tests." })), problems: [] })`. Otherwise keep `result(undefined)`.
     - **Build branch** (last `else`): when `demo`, first `await new Promise((r) => setTimeout(r, Number(process.env.E2E_BUILD_MS ?? 6000)))` so that builds overlap. Then, if `text.includes("The pull request's CI failed")`, write `math.js` as `export const add = (a, b) => Number(a) + Number(b);\n`. That new content makes a new commit. Otherwise keep today's writes.
   - Fake gh: add a `demoGh` used when `demo`. It still appends every call to `gh-calls.jsonl`. It keeps `prs = new Map<string, { branch: string; title: string; firstSha?: string; seen: Set<string>; merged: boolean }>()` and a counter. It handles these calls:
     - `pr create`: returns `https://github.com/octo/demo/pull/${++n}` and stores the branch (the arg after `--head`) and the title (the arg after `--title`).
     - `pr view <url> --json <fields containing statusCheckRollup>`: `sha = git rev-parse refs/heads/<branch>` run in `${dir}/github.git`. On the first view, set `firstSha = sha`.
       - If the sha is not yet in `seen`: add it, and return one check `{ __typename: "CheckRun", name: "test (ubuntu)", status: "IN_PROGRESS", detailsUrl: "https://github.com/octo/demo/actions/runs/1/job/11" }`, so the screen shows CI running.
       - On later views: if `sha === firstSha && /^Fix add\(\)/.test(title)`, return the same check with `status: "COMPLETED", conclusion: "FAILURE"`. Otherwise return it with `conclusion: "SUCCESS"`.
       - The other fields are `state: merged ? "MERGED" : "OPEN"`, `isDraft: false`, `mergeable: "MERGEABLE"`, `mergeStateStatus: "CLEAN"`, `headRefOid: sha`, `baseRefName: "main"`, `reviewDecision: ""`, `comments: []`, `reviews: []`.
     - `pr view <url> --json state`: returns `{ state }`.
     - `pr merge <url>`: sets `merged = true` and returns `""`.
     - `run view --job 11 --log-failed`: returns `"FAIL math.test.js\n  add('2', 3): expected 5, received '23'\n"`.
     - `api …/comments`: returns `"[]"`.
     - Issue calls: as today. Anything else returns `""`.
   - In `startServer` env, set `PR_POLL_MIN: demo ? "0.05" : "60"` (a 3 s poll in the demo) and `MAX_PARALLEL: "3"`.

2. **`test/e2e/demo.spec.ts`** (new). One test, `"demo walkthrough"`, with `test.setTimeout(240_000)`.
   - It reads the token from `os.tmpdir()/sdlcopilot-demo/token`.
   - It records marks: `const t0 = Date.now(); const idle: [number, number][] = []; async function wait<T>(p: Promise<T>) { const s = Date.now() - t0; const r = await p; idle.push([s, Date.now() - t0]); return r; }`. Every wait on the agent or CI goes through `wait`.
   - It copies `noPrivate`, `card` and `openDialog` from screenshots.spec.ts, and adds one more check to `noPrivate`: the body does not contain `os.userInfo().username` followed by `/`. It calls `noPrivate` after each step.
   - Steps:
     1. Open the dialog and pick `demo`. Click the **Bug** form. Type the Title `Fix add() subtracting`, `What happens` `add(2, 3) returns -1.` and `What should happen` `add(2, 3) returns 5.` with `pressSequentially(…, { delay: 25 })`. Keep Spec first checked, then click Create ticket.
     2. `wait(expect(Approve and plan button).toBeVisible({ timeout: 20_000 }))`, a 1.5 s pause on the spec, then click it.
     3. `wait(expect(page.locator("body")).toContainText("approved without you" /* plan check verdict */))`. If the UI wording differs, use the plan-check item text the UI renders for `passed`, taken from public/js. Then assert the plan is never shown waiting: `expect(page.getByRole("button", { name: "Approve and build" })).toHaveCount(0)`.
     4. Create two Blank tickets, `Validate add() arguments` and `Add a sub() helper`, with Spec first unchecked, typed quickly (`fill`).
     5. Close the drawer (`#d-close`). Then run `wait(expect.poll(() => count of #board rows showing the running status pill, { timeout: 15_000 }).toBeGreaterThanOrEqual(2))`. Take the pill label for status `running` from public/js/core (board rendering). Pause 2 s.
     6. `wait(expect(card(page,"Fix add() subtracting")).toContainText("PR open", { timeout: 30_000 }))`, then click the card.
     7. `wait(expect(page.locator("body")).toContainText("CI failed (test (ubuntu)): the agent fixes it.", { timeout: 30_000 }))`, then pause 2 s.
     8. `wait(expect(page.locator("#now-body")).toContainText("Merged", { timeout: 60_000 }))`, then pause 3 s (this becomes the poster frame).
   - At the end it writes `idle` and `total = Date.now() - t0` to `os.tmpdir()/sdlcopilot-demo-out/marks.json`, then calls `await page.close(); await page.video()!.saveAs(<same dir>/raw.webm)`.

3. **`playwright.demo.config.ts`** (new), like the screenshots config.
   - `testMatch: "demo.spec.ts"`, `workers: 1`, `outputDir: os.tmpdir()/sdlcopilot-demo-results`.
   - `use: { baseURL: "http://localhost:3495", viewport: 1280×800, colorScheme: "light", video: { mode: "on", size: { width: 1280, height: 800 } } }`.
   - `webServer`: `node test/e2e/serve.ts` with `E2E_DIR: tmp/sdlcopilot-demo`, `E2E_PORT: "3495"`, `E2E_DEMO: "1"`, `reuseExistingServer: false`.
   - **`playwright.config.ts`**: add `demo.spec.ts` to whatever keeps `screenshots.spec.ts` out of `npm run e2e` (testIgnore or testMatch).

4. **`test/e2e/record-demo.ts`** (new; run by `npm run demo`, type-checked by `tsc`).
   - Export the pure function `segments(idle: [number, number][], total: number, maxSec = 110): { from: number; to: number; speed: number }[] | string`:
     - Merge the idle intervals and treat everything else as normal speed 1.
     - Let N be the normal seconds and I the idle seconds. If N > maxSec, return the error string `"The demo's normal-speed parts run Ns, over 110s: shorten the pauses or typing."`.
     - Otherwise set idle speed to `max(4, I / (maxSec − N))`. Drop idle segments shorter than 0.3 s.
   - Export `filter(segs)`, which builds the ffmpeg `filter_complex`: for each segment `[0:v]trim=start=a:end=b,setpts=(PTS-STARTPTS)/speed[vK]`, then `concat=n=K:v=1:a=0,fps=15[out]`.
   - `main()`:
     1. `execFileSync("ffmpeg", ["-version"])` and `ffprobe -version`. If either fails, `console.error("npm run demo needs ffmpeg (with ffprobe) on your PATH: brew install ffmpeg, or sudo apt install ffmpeg.")` and `process.exit(1)` before recording.
     2. `spawnSync("npx", ["playwright","test","-c","playwright.demo.config.ts"], { stdio: "inherit", shell: win32 })`. If it exits non-zero, print `"The recording failed: a step of the demo didn't show, or something private was on screen (see above). docs/images is unchanged."` and exit 1.
     3. Read `marks.json` and call `segments`. If it returns an error string, print it and exit 1.
     4. Run ffmpeg: `-i raw.webm -filter_complex … -map [out] -an -c:v libx264 -pix_fmt yuv420p -crf 30 -preset slow -movflags +faststart <tmp>/demo.mp4`. Then make the poster with `ffmpeg -sseof -1 -i demo.mp4 -frames:v 1 <tmp>/demo.png`.
     5. Read the duration with `ffprobe -v error -show_entries format=duration -of csv=p=0`. If it is over 120 s, or the file is 10 MB (10·1024·1024 bytes) or more, print `"The demo is <d>s / <MB> MB: it must be ≤ 2:00 and under 10 MB. docs/images is unchanged."` and exit 1.
     6. Only after all checks pass, copy both files to `docs/images/demo.mp4` and `docs/images/demo.png`, then print the duration and size.
   - Call `main()` only when the file is run directly (`import.meta.url === pathToFileURL(process.argv[1]).href`), so tests can import it.

5. **`package.json`**: add the script `"demo": "node test/e2e/record-demo.ts"`.

6. **`test/e2e/record-demo.test.ts`**: not used. Unit tests go under `test/docs/` (see 9).

7. **`test/e2e/screenshots.spec.ts`**: remove the board screenshot (the `noPrivate` and `page.screenshot({ path: out("board.png") })` after closing the drawer). Keep the drawer close and the three tickets. Delete `docs/images/board.png`.

8. **`README.md`** and **`docs/development.md`**.
   - In `README.md`, replace line 7 with `[![Demo walkthrough, about two minutes: a new ticket, its spec approved at the gate, parallel builds, a pull request, a CI failure the agent fixes, and the merge](docs/images/demo.png)](docs/images/demo.mp4)` and add the line `_Click the image to watch the demo (MP4, no sound)._`.
   - In `docs/development.md`, change "four screenshots" to "three screenshots". Add a section `## Demo video` that covers:
     - the command, `npm run demo`;
     - that it needs ffmpeg with ffprobe (`brew install ffmpeg` / `apt install ffmpeg`) and the Playwright Chromium;
     - what it records: the six steps, from the fake agent and fake gh, with no API calls, no GitHub and nothing of yours;
     - that idle waits are sped up to keep it within 2:00 and 10 MB, and that it fails and leaves `docs/images` unchanged otherwise;
     - that you retake it after UI changes to any screen it shows.

9. **`test/docs/docs.test.ts`**.
   - In the README test, the screenshot list becomes `["new-ticket.png", "approval.png", "review-ship.png"]`. Replace the board.png index check with:
     - the regex `/\[!\[[^\]]+\]\(docs\/images\/demo\.png\)\]\(docs\/images\/demo\.mp4\)/` matches the README;
     - both files exist with size > 0, and `demo.mp4` is < 10·1024·1024;
     - `indexOf("docs/images/demo.png")` < `indexOf("```mermaid")` < `indexOf("## Install and first start")`;
     - the README no longer contains `board.png`, and `docs/images/board.png` doesn't exist.
   - In the developer-doc test, add `"npm run demo"` and `"ffmpeg"`.
   - New test `"demo segments: idle sped up to fit, too much normal time is an error"`, which imports `segments` from `../e2e/record-demo.ts`:
     - `segments([[10_000, 70_000]], 100_000)` gives 3 segments, the middle one with speed ≥ 4, and Σ(length/speed) ≤ 110 s;
     - `segments([], 200_000)` returns a string;
     - overlapping idle intervals merge.

10. **Record**: run `npm run demo` and commit `docs/images/demo.mp4` and `docs/images/demo.png`.

## Verification
- `npm run check && npm test` passes, including the docs test, which proves AC10, AC11 and AC13 and part of AC2 (size), plus the segments unit test.
- AC1: `npm run demo` exits 0 and writes `docs/images/demo.mp4` and `docs/images/demo.png`.
- AC2: record-demo's ffprobe check (≤ 120 s) and size check (< 10 MB). The docs test re-checks the size.
- AC3 and AC4: demo.spec.ts steps 1–8, each an `expect` that fails the recording when missing. Step 3 asserts no "Approve and build". Watch the video once.
- AC5: serve.ts uses the fake query and gh, with `GH_TOKEN=e2e-no-access` and no API key read. Running `npm run demo` with Wi-Fi off still succeeds.
- AC6: `noPrivate` after every step, plus a manual watch: only `octo/demo` appears.
- AC7: `PATH=/usr/bin:/bin npm run demo` (no ffmpeg) exits 1 with the ffmpeg message, and `git status docs/images` is clean.
- AC8: temporarily change the fake gh so CI passes first time. `npm run demo` then fails at step 7 with the recording-failed message and docs/images is unchanged. For the 2:00/10 MB case, `segments` returns an error string (unit test) and record-demo checks before copying.
- AC9: `npm run e2e` and `npm run screenshots` pass, no `board.png` is written, and the plan check there still waits (E2E_DEMO is unset; the existing e2e tests that click "Approve and build" still pass).
- AC12: the developer-doc test plus reading the new section.

## Risks and open questions
- Recording needs ffmpeg and a Chromium on the build machine. If ffmpeg is missing, the builder must stop after step 9 and ask the human to run `npm run demo`. Until the files are committed, the docs test fails.
- The plan assumes that after a "fix CI" run the lab commits and pushes the new commit to the branch, as in production. If the push goes through checks and review first, step 7's timing grows; the 60 s timeouts allow for that.
- Two UI strings are taken from public/js at build time because I didn't confirm their exact wording: the plan-check "passed" item text, and the board's running pill label. `"Merged."` is confirmed in public/js/features/ship.js.
- The poster is the final "Merged" frame. If a reviewer prefers the parallel-builds frame, it is a one-line change in record-demo (`-ss` at the step-5 mark).
- The check command doesn't run e2e or the demo: the sandbox has no browser or ffmpeg.

## Task list

1. **Demo mode in the e2e server**: Changes 1: E2E_DEMO in test/e2e/serve.ts (passing plan check, slow builds, CI-fix write, stateful fake gh, fast poll); exclude demo.spec.ts in playwright.config.ts (AC5, AC9) Check: `npm run check && npm test`
2. **Demo spec, config and recorder**: Changes 2–5: test/e2e/demo.spec.ts, playwright.demo.config.ts, test/e2e/record-demo.ts (segments, filter, main with ffmpeg/size/duration guards), npm run demo; segments unit test from Changes 9 (AC1, AC2, AC3, AC4, AC6, AC7, AC8) Check: `npm run check && npm test`
3. **Drop the board screenshot, update README, docs and docs test**: Changes 7–9: remove board.png from screenshots.spec.ts and docs/images, README poster+video embed, docs/development.md Demo video section and count, docs test assertions (AC10, AC11, AC12, AC13) Check: `npm run check`
4. **Record and commit the demo**: Changes 10: run npm run demo and commit docs/images/demo.mp4 and demo.png (AC1, AC2, AC3, AC6, AC10, AC13) Check: `npm run check && npm test`

## Plan check: handed to you

I would not build this plan as written. The two parallel tickets are created with "Spec first" unticked and nobody approves their plans, so they stop at plan approval. That means "two or more building" never happens and the demo recording fails. The ticket that commits the video (task 4) also needs ffmpeg and a browser, which the plan says the build sandbox doesn't have. Until those files exist, the README links and the new docs test fail `npm test`.

- ✗ **AC1**: Tasks 2 and 4 add `npm run demo` (record-demo.ts main, which copies to docs/images only after its guards pass). It can't succeed as planned, though. Step 5 of demo.spec.ts waits for ≥2 running tickets, but the two extra tickets park at plan approval, so the recording fails. The plan also says the build machine has no ffmpeg or browser, so task 4 can't produce the files.
- ✓ **AC2**: record-demo.ts step 5 reads duration with ffprobe and checks ≤120 s and <10 MiB before copying. The `segments` unit test in docs.test.ts checks that the planned output time fits 110 s. The docs test re-checks the size.
- ✗ **AC3**: demo.spec.ts steps 1–8 are expects that fail the recording when a step is missing, and the fake gh fails CI on the first sha and then passes and merges. But step 4 creates the extra tickets with Spec first unchecked and never approves their plans. In serve.ts/gates (index.ts line 75) such tickets go to plan_review, so step 5's '≥2 running' poll can never pass. The parallel-builds step isn't achievable as written.
- ✓ **AC4**: The demo plan-check branch in serve.ts returns a verdict with every criterion covered, so gates' planChecked approves the plan and enqueues the build. demo.spec.ts step 3 waits for the plan-check verdict and asserts there is no 'Approve and build' button.
- ✓ **AC5**: serve.ts already uses the fake query and gh and sets GH_TOKEN=e2e-no-access. The demo config runs it without E2E_MODEL. Verification is manual: a run with the network off.
- ✓ **AC6**: demo.spec.ts calls noPrivate (no homedir, no #token=, plus a username/ check) after every step. The only remote is the fake octo/demo. Plus one manual watch of the video.
- ✓ **AC7**: record-demo.ts main step 1 checks `ffmpeg -version` and `ffprobe -version` before spawning Playwright and exits 1 with the ffmpeg message. Verification is manual (PATH without ffmpeg).
- ✓ **AC8**: A missing step fails a Playwright expect, so record-demo exits 1 with the recording-failed message before copying. Too long: `segments` returns an error string (unit tested). Too long or too big: the ffprobe/size check runs before copying. Manual check: make CI pass first time.
- ✓ **AC9**: Demo behaviour sits behind E2E_DEMO=1, and the main playwright.config testMatch already excludes demo.spec.ts. screenshots.spec.ts drops board.png. The existing e2e tests that click 'Approve and build' prove the plan check still waits. These are only run manually, not by the task checks.
- ✓ **AC10**: Change 8 replaces README line 7 with the poster linked to demo.mp4, with alt text naming the flow. The docs-test regex and the index order check (demo.png < mermaid < Install) verify it.
- ✓ **AC11**: Change 7 deletes docs/images/board.png and its screenshot. The docs test asserts there is no board.png reference and the file is gone, and the existing relative-link test covers the links. The latter passes only once demo.mp4 and demo.png exist.
- ✓ **AC12**: Change 8 adds a '## Demo video' section to docs/development.md and changes 'four' to 'three'. The developer-doc test checks for 'npm run demo' and 'ffmpeg'. The count wording is only read, not tested.
- ✓ **AC13**: Change 9's docs-test assertions: the embed regex, both files non-empty, mp4 < 10 MiB, and the order before mermaid and before Install. Removing the embed, deleting the video or making it too big fails them.

### Problems

- Parallel builds can't happen. Step 4 of demo.spec.ts creates 'Validate add() arguments' and 'Add a sub() helper' with Spec first unchecked and never clicks 'Approve and build'. With no approved spec there is no plan check (gates/index.ts line 72), so these tickets go to plan_review and never reach running (screenshots.spec.ts has to click 'Approve and build' for exactly this reason). The step-5 poll for ≥2 running tickets times out and the recording always fails. The plan needs to tick Auto-approve, make them spec-first and approve the spec, or approve their plans. The main ticket's 6 s build window also has to overlap theirs.
- Task 4 can't be done on the build machine. The plan says 'the sandbox has no browser or ffmpeg', yet task 4's check is `npm run check && npm test`. Once task 3 points the README at docs/images/demo.png and demo.mp4, the relative-link test and the new docs-test assertions fail until those files are committed. The build either stalls at task 4 or ends with `npm test` red.
- Task 3's check is only `npm run check` (tsc). It doesn't run the docs test that task 3 rewrites, so AC10–AC13 aren't checked in the task that claims them. Running `npm test` there would fail anyway, because the demo files don't exist yet.
- None of the task checks run `npm run e2e`, `npm run screenshots` or `npm run demo`. The demo.spec.ts steps and the ffmpeg, size and duration guards are the real checks for AC1, AC3, AC4, AC6, AC7, AC8 and AC9, and they are never run in the build.
- The README gets an extra line, '_Click the image to watch the demo (MP4, no sound)._'. R15 and R16 don't ask for it, and R17 says the README's other content stays unchanged.
- The AC7 check `PATH=/usr/bin:/bin npm run demo` may fail on macOS before it reaches the ffmpeg guard, because node and npm usually live in /opt/homebrew/bin or similar. It wouldn't then prove the ffmpeg message.
- The `idle` marks are measured from `t0` at the start of the test body, but Playwright starts recording when the page is created, slightly earlier. The trim points will be a little off unless they are shifted to the video's start.
