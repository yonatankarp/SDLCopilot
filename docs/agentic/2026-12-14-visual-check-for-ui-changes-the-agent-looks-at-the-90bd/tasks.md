# Tasks: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

Progress: 8 of 8 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core hooks for plan outputs and sessions | done | 40ca1db | passed |
| 2 | Visual config and terminal renderer | done | 7f1356e | passed |
| 3 | Capture driver backends | done | 40613f4 | passed |
| 4 | Prerequisites and sandboxed capture runner | done | eade76c | passed |
| 5 | Visual feature: approval, after-build capture, tools, route | done | 8fbbc38 | passed |
| 6 | Reviewer sees screenshots | done | b58e010 | passed |
| 7 | PR screenshots on a lab-owned branch | done | b43623a | passed |
| 8 | Guide page and full check | done | a79101c | passed |

## Notes

### Item 1: Core hooks for plan outputs and sessions

Item 1 is done: features can now add their own part to the plan's output, and they can add MCP servers and allowed tools to an agent session. I ran the item's check, `node --test test/core/runner.test.ts test/features/gates/gates.test.ts`, and all 28 tests pass. I did not run `npm run check` or `tsc…

**Decided without you**
- A plan output that is missing from the agent's result adds nothing to the plan text or meta, rather than failing the plan.
- Rendered outputs are joined to the plan text with blank lines, and empty renders are dropped.
- I added the optional `extra` argument to `planPrompt` and `planFromSpecPrompt`, which the plan doesn't specify.

### Item 2: Visual config and terminal renderer

I added the visual check's config module and the terminal renderer, plus tests for both. The nine new tests pass. I couldn't run `tsc`, because `npx` tried to reach the npm registry and the sandbox blocked it. I didn't run `npm run check`, so the new code isn't type-checked.

**Decided without you**
- `schemeEnv` is `{ light: string[]; dark: string[] }`, each a list of `KEY=VALUE` entries. The plan didn't give the type.
- `Surface.ready` holds a window title for desktop, an app id for mobile and text on the first full render for terminal.
- `Surface.size` is `"COLSxROWS"` for terminal and an optional `"WIDTHxHEIGHT"` for the other kinds.
- A surface with no views is dropped. If none are left, the whole check is a skip ("the plan names no views").
- `toHtml` renders bold as a bold weight only, with no bright-colour shift.
- Erased cells take the current background colour.
- `touchesUi` strips a leading `./` from both the file and the pattern before matching.

### Item 3: Capture driver backends

I added the capture driver in `src/features/visual/driver.ts`, with tests in `test/features/visual/driver.test.ts`. The 8 driver tests pass. I didn't run `tsc` or `npm run check`, so the new code isn't type-checked. I didn't commit.

**Decided without you**
- Shot file names are `<view-slug>-<scheme>.png`. Where a scheme can't be set, the scheme is `"shown"` (for example `main-shown.png`).
- The driver adds `notes: string[]` to `result.json`, which the plan doesn't list. It holds the "only the shown scheme" note.
- Desktop apps are started once per view and scheme, not once per scheme. This lets a view's launch arguments differ. Xvfb is the only shared process on Linux.
- On Linux desktop the window is found by title (`Surface.ready`) when one is given, otherwise by `--pid`. Window-targeted `xdotool` clicks need `"x,y"` coordinates.
- macOS desktop steps support only `wait`; any other step fails that view with a note. Driving a window by keystroke needs Accessibility permission, so the lab doesn't do it.
- iOS steps are limited to `openUrl` and `wait`.
- On Android, `start` runs to completion as the build-and-install command. The app is then launched with `monkey -p <ready>`.
- The web browser gets the sandbox's `HTTPS_PROXY`/`HTTP_PROXY` with loopback bypassed. It captures the full page.
- Terminal views run under `script` with `stty cols C rows R` first. Ready means the `ready` text is on screen, or, if `ready` is empty, the screen has stopped changing.
- Terminal screenshots use a page of `cols*9+20` by `rows*19+20` pixels.

### Item 4: Prerequisites and sandboxed capture runner

Item 4 is done. I added `src/features/visual/capture.ts`, and `SandboxPaths` now has an optional `writable`. `tsc --noEmit` is clean. The 14 new capture tests pass, and so does the new `writable` test in `sandbox.test.ts`. Ten sandbox tests were skipped, because the sandbox can't run them here. I di…

**Decided without you**
- `cfg` is `{ surface, views?, base, outDir }`. It returns `{ skipped?, shots, log, notes, error? }`, with shot file paths made absolute.
- Playwright's chromium is checked through the `which` parameter, using the special name `"playwright-chromium"`, so the prerequisites signature stays as the plan gives it.
- `screenAllowed` is a plain boolean. The runner only calls the real `CGPreflightScreenCaptureAccess` check for desktop on macOS.
- The driver's deadline is the capture time limit minus 15 s, at least 5 s, so the driver can stop everything before the sandbox kills it.
- For Android the sandbox env sets `ANDROID_AVD_HOME` to the real `~/.android/avd`, while `HOME` stays the lab's check home.
- Concurrent base captures of the same sha for one ticket are serialised per folder.
- The sandbox's output is added to the log only when the capture failed or the driver exited non-zero.

### Item 5: Visual feature: approval, after-build capture, tools, route

Item 5 is done. `node --test test/features/visual/visual.test.ts` passes (11 tests) and `tsc --noEmit` is clean. I didn't commit.

## Decided without you
- `publish` and `cleanup` are not in `api`; item 7 adds them with `publish.ts`.
- `treeOf` is passed in through `VisualSettings` (from `app.ts`), because a feature can't import `checks`. Without it the item's `tree` is undefined.
- `changedFiles` is injected as `(ticket) => string[]`. `app.ts` builds it from git, leaving out the audit trail.
- If `changedFiles` throws, the capture is skipped silently. The UI-file check runs before the Windows check, so a Windows ticket that changes no UI file gets no note item.
- If the base's app fails to start but the branch captures fine, the view is `new` and a note about the base is added. A view only missing on the base adds no note.
- When the app can't be started on the branch, the shots are `failed`, and each one carries the error and the end of the app's output.
- A cancel during capture sets the status to `cancelled`.
- The build tool is registered only in the `build` phase (fix runs included) and the review tool only in the `review` phase. Both appear only when an approved, non-skipped config exists.
- Image names are `<surface #>-<kind>-<view slug>-<scheme>-<before|after>.png`.
- Base images are copied into `dataDir/visual/<id>/base/` so the cache survives between rounds.

### Item 6: Reviewer sees screenshots

Item 6 is implemented, but two review-md tests fail here, so the item's check isn't clean. The failures are `review.md: each round with its verdict and who reviewed` (an existing test) and my new `review.md lists captured screens`. Both fail in the fixture's git commit, because the sandbox hides the…

**Decided without you**
- The reviewer's visual text is captured when the review starts. The same text is stored on the review item when the verdict arrives, so a recapture in between isn't reflected in what review.md lists.
- The reviewer's own session already gets the `screenshots()` tool from item 5, so I added no tool wiring here.

### Item 7: PR screenshots on a lab-owned branch

Item 7 is implemented and type-checks. I couldn't run its tests, because the ship fixture's `git commit` fails in this sandbox, so the new ship tests haven't run. The server's `ship.test.ts` run will be the first real result.

**Decided without you**
- The image branch is named `lab-screenshots/<ticket id>`, because the plan only said `<name>`.
- The branch holds only the latest round's images, flat by file name. Each push is a new commit on top of the old one.
- `api.publish` takes only the ticket, not `(t, gh)`, since it needs only the repo's origin.
- If publishing or the description update fails on an existing PR, the push stays and a ship note is added. The old section stays in the description.
- If `api.publish` finds no earlier capture item for the ticket, it adds no section and doesn't capture. Only a stale tree triggers a recapture.
- No ticket-cleanup hook exists in core, so the image branch is deleted where `ship` closes a PR (merged or closed) and on the local merge.
- The image files in `dataDir` are kept, because only the branch deletion is required.

### Item 8: Guide page and full check

Item 8 is written. `node --test test/docs/docs.test.ts` passes (10 tests). I didn't run `npm run check && npm test`, because the server runs it. I didn't commit.

**Decided without you**
- The page names the image branch as `lab-screenshots/<ticket id>`, matching what item 7 built.
- I placed the new page after "Review" in the guide index.
- I put the Settings line (`VERIFY_ALLOWED_DOMAINS`, `CHECK_TIMEOUT_MIN`) in the page itself, as the other guide pages do.
