# Spec: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| | |
|---|---|
| Ticket | `t-mxn00lru-90bd` |
| State | approved |
| Versions | 3 |

## Spec

## Problem

A UI ticket (like the board redesign in PR #45) is built, checked and reviewed without any agent ever seeing the result, whether the UI is a web page, a desktop window, a mobile screen or a terminal UI. Tests can pass while the layout is broken or the change doesn't show, and the person reviewing the PR has to check out the branch and run the app to see what changed. Anthropic's best practices recommend letting the agent see its result (screenshots, automation) and iterate against it. Reviewers on GitHub should also see before and after images without leaving the PR.

## Requirements

**Which UIs**

- R1. The visual check covers these kinds of UI:
  - **Web:** apps served to a browser.
  - **Desktop:** native or cross-platform windowed apps, e.g. Electron, Tauri, Qt, GTK, Swing/JavaFX, AppKit/SwiftUI.
  - **Mobile:** Android apps on an emulator, and iOS apps on a simulator.
  - **Terminal:** full-screen terminal UIs.

  A repo can have more than one kind. The plan covers each kind the ticket changes.

**The plan sets up the visual check**

- R2. No repo needs a new file to use the visual check. The planner reads what the repo already has (build files, package scripts, launch, e2e or run configs, README, CLAUDE.md) to work out how to run its UI. If it finds a way, the plan proposes a visual check with:
  - the kind of UI (R1)
  - how to build and start it: a command, plus for mobile the emulator or simulator to use
  - how the lab knows it's ready: an address that answers for web, a window that appears for desktop, the app in the foreground for mobile, the first full render for terminal
  - which files count as UI files (path patterns)
  - which colour schemes to capture (light, dark or both, where the app supports them)
  - the views to capture for this ticket. Each has a name, where it is, and optional steps to reach the state to capture (clicks, typed text, key presses). "Where it is" means an address in the app for web; a window, launch arguments or route for desktop and mobile; a terminal size and launch arguments for terminal.
- R3. You approve the visual check with the rest of the plan, as you do the check command. Revising the plan can change it. The ticket uses the approved values from then on, including on later PR updates. Changes the agent makes to the repo's files during the ticket don't change which command is run or which views are captured.
- R4. The visual check is skipped, and the ticket notes why, when:
  - the planner finds no way to start the UI
  - the planner judges the ticket doesn't change UI
  - the plan names no views

  In each case the ticket goes ahead as it does today.
- R5. Even when the visual check was approved, it runs only when the ticket's change touches at least one file matching the approved UI file patterns. A ticket that changes no UI file takes no screenshots, and its PR has no Screenshots section.

**What the lab provides and what the machine must have**

- R6. For web, the lab brings its own headless browser, independent of the repo's dependencies. For the other kinds, the lab uses what is installed on the machine:
  - **Desktop on Linux:** a virtual display, so nothing appears on screen.
  - **Mobile:** the Android SDK with an emulator image, or Xcode with an iOS simulator.
  - **All non-web kinds:** the repo's own build toolchain.

  If something needed is missing, the visual check for that kind is skipped. The note names what is missing and how to get it. The ticket carries on.
- R7. Platform support:
  - The visual check works on macOS and Linux.
  - iOS simulators are macOS only; on Linux an iOS view is skipped with a note.
  - On Windows the whole visual check is skipped with a note.
- R8. Desktop apps on macOS:
  - The app's window may open on your real screen while it is captured. The lab closes it when capturing ends.
  - Capturing needs macOS Screen Recording permission. Without it, desktop captures are skipped with a note saying how to grant it.
  - Only one desktop capture runs on the real screen at a time, across all tickets.
- R9. The lab never changes machine-wide settings to capture a colour scheme: not the system appearance, theme or display settings. The scheme is set for the captured app only (a browser setting, a launch option, or the emulator's or simulator's own setting). If an app can't be switched that way, only the scheme it shows is captured, with a note.

**Capturing**

- R10. Sandboxing and limits:
  - The app, and the browser, emulator or terminal used to capture it, run inside the same sandbox rules as the checks. They have no network beyond the local machine and the hosts in `VERIFY_ALLOWED_DOMAINS`.
  - Capturing is time-limited like a check (`CHECK_TIMEOUT_MIN`). A first emulator or simulator boot counts toward this limit.
  - When capturing ends, in success, failure or timeout, the lab stops the app and the browser, emulator or simulator, and closes the windows and terminals it started. No process is left running.
- R11. Each approved view is captured as an image in each approved colour scheme:
  - **Before:** from the ticket's base, the commit the ticket started from.
  - **After:** from the ticket's branch.

  The approved commands are used for both. A terminal UI is captured as an image of the rendered terminal at the approved size. A desktop view is an image of the app's window only, not the whole screen.
- R12. View added or removed:
  - A view that exists only after the change (a new view) has an "after" image, and its "before" is shown as "new view".
  - A view that can't be reached on the branch but can on the base is shown as "removed" with only a "before" image.

**Build**

- R13. The build agent, and the fix runs after checks or review, can capture the approved views of the working tree while they work, look at the images, and iterate. This uses the same approved commands, sandbox, network rules, time limit and the macOS one-at-a-time rule as captures elsewhere.

**Review**

- R14. After the checks pass, the lab captures fresh before/after images of the approved views. The reviewer gets them and looks at them alongside the diff, spec and plan.
- R15. The reviewer can raise a blocking finding based on what it sees: a broken layout, a change that doesn't show, or a mismatch with the spec. The finding names the view and colour scheme and points to the image as evidence. It blocks the ticket exactly like any other blocking review finding, and goes back to the build within `MAX_REVIEW_ROUNDS`.
- R16. `review.md` lists the views that were captured and references the images for any visual finding.

**When capturing fails**

- R17. Capture failures never stop or fail the ticket. A failure is any of these, in the base or the branch:
  - the app won't build or start, or isn't ready in time
  - a step to reach a view fails
  - a view can't be captured

  When that happens:
  - The review and the PR say which views couldn't be captured, and why: the error, or the end of the app's output.
  - The ticket carries on through review and shipping.
  - The reviewer gets whatever images were captured.
- R18. A capture failure during a build or fix run is reported to that agent. It doesn't count as a failed check.

**PR and ticket**

- R19. A GitHub PR whose change touches UI files has a "Screenshots" section in its description. For each approved view and colour scheme, the section shows the before and after images inline, side by side or one after the other. Each is labelled with the view name, the kind of UI and the scheme. The section also includes the notes from R6–R9, R12 and R17.
- R20. The image files are pushed to a separate branch the lab owns for this ticket, never to the PR branch, so they never reach the base branch. The PR description links to them so they show inline on GitHub. The lab pushes to this branch only; it never force-pushes or touches any other branch.
- R21. When the lab pushes new commits to an open PR (fix runs, review comments, CI fixes, merges of the base branch) and the change still touches UI files, it recaptures the views. It then updates the PR's Screenshots section and images to match the latest commit. The rest of the PR description is unchanged.
- R22. When the PR is merged or closed, the lab deletes the ticket's image branch, locally and on GitHub. It also does this when it cleans up the ticket.
- R23. A repo that isn't on GitHub (no PR) shows the before/after images in the ticket, in the same layout as the PR section, alongside the Changes.
- R24. If pushing the images or updating the PR description with them fails, the PR still opens or updates without the images. The ticket notes the failure; it does not go to "Ship failed" because of it.

**Docs**

- R25. The user guide documents:
  - the kinds of UI covered
  - how the plan proposes the visual check and what you approve
  - what each kind needs installed on the machine, and the macOS Screen Recording permission
  - when the visual check runs and what the agent and reviewer see
  - where the images live and when they are deleted
  - when the check is skipped, including on Windows and for iOS on Linux

## Acceptance criteria

- AC1. Given a repo the planner finds no way to start (e.g. a library with no UI), when a ticket changes a `.css` file, then:
  - the plan has no visual check and the ticket notes why
  - the build, checks, review and PR run exactly as today
  - no images are taken and the PR has no Screenshots section
- AC2. Given a web repo with a dev-server script and no lab-specific file, when a UI ticket's plan is shown for approval, then the plan contains a visual check with:
  - kind "web", a start command, a ready address and UI file patterns
  - colour schemes
  - at least one view (name and address)
- AC3. Given a desktop app repo (e.g. Electron or JavaFX) on Linux, when a UI ticket reaches review, then:
  - the reviewer receives before/after images of each approved window
  - nothing appeared on a physical screen
  - no app process is left running afterwards
- AC4. Given a desktop app repo on macOS with Screen Recording permission granted, when a UI ticket reaches review, then:
  - the reviewer receives before/after images of the app's window only, not the whole screen
  - the window is closed afterwards
- AC5. Given the same repo on macOS without Screen Recording permission, when the visual check runs, then:
  - it is skipped with a note explaining how to grant the permission
  - the ticket reaches review as normal
- AC6. Given two tickets that both capture desktop views on macOS at the same moment, then their captures run one after the other, not at the same time.
- AC7. Given an Android app repo on a machine with an Android emulator installed, when a UI ticket reaches review, then the reviewer receives before/after images from the emulator, and the emulator is shut down afterwards.
- AC8. Given an Android app repo on a machine with no Android SDK, when the visual check runs, then:
  - it is skipped with a note naming the missing SDK
  - the ticket carries on
- AC9. Given an iOS app repo on Linux, then its views are skipped with a note that iOS needs macOS.
- AC10. Given a terminal UI repo, when a UI ticket reaches review, then the reviewer receives before/after images of the rendered terminal at the approved size.
- AC11. Given an approved visual check with light and dark, when capturing a desktop app on macOS whose scheme can't be set per app, then:
  - the system appearance is unchanged before, during and after
  - only the shown scheme is captured, with a note
- AC12. Given a plan with a visual check, when you revise the plan to change the start command and approve it, then the ticket's captures use the revised command.
- AC13. Given an approved visual check whose UI patterns cover `src/ui/**`, when the ticket's change touches only `src/server/db.ts`, then:
  - no images are taken
  - the PR has no Screenshots section
- AC14. Given an approved web visual check with light and dark and the views "Inbox" and "New ticket dialog", when a ticket that changes a UI file reaches review, then the reviewer receives 8 images: 2 views × 2 schemes × before/after.
- AC15. Given an approved view that exists only on the branch, when images are taken, then:
  - its "after" image is captured
  - the PR shows "new view" in place of a before image
  - capture of the base does not count as a failure
- AC16. Given a change that breaks a view's layout (e.g. the main content is hidden), when the reviewer looks at the after image, then:
  - the review has a blocking finding naming that view and scheme and referring to the image
  - the ticket goes back to the build as with any blocking finding
- AC17. Given an approved start command that exits with an error, when the review runs, then:
  - review.md and the PR say the visual check couldn't run and include the end of the app's output
  - the review continues
  - the ticket can still reach "PR open"
- AC18. Given an app that tries to reach a host not in `VERIFY_ALLOWED_DOMAINS`, when images are taken, then the request is denied, and the denied host appears in the capture's output where the failure note includes it.
- AC19. Given any running capture (web, desktop, mobile or terminal), when it ends (in success, failure or timeout), then no process the lab started for it is still running.
- AC20. Given a GitHub repo and a UI ticket that reaches "PR open", then:
  - the PR description has a "Screenshots" section with inline before/after images for each view and scheme, labelled with the kind of UI
  - the image files are on a lab-owned branch for this ticket
  - no image file is in the PR branch's diff
- AC21. Given an open UI PR, when the lab pushes a fix commit that changes a UI file, then:
  - the Screenshots section shows images of the new commit
  - the rest of the PR description is unchanged
- AC22. Given a UI PR that is merged (or closed), when the lab next looks at it, then the ticket's image branch is gone, locally and on GitHub.
- AC23. Given a local (non-GitHub) repo with an approved visual check and a UI ticket that passes review, then the ticket shows the before/after images next to its Changes.
- AC24. Given pushing the image branch fails (e.g. it was rejected), when the ticket ships, then:
  - the PR opens without the images
  - the ticket shows a note about the failure
  - the status is "PR open", not "Ship failed"
- AC25. Given the lab runs on Windows and the plan has an approved visual check, then the visual check is skipped with a note, and the ticket carries on.
- AC26. Given an agent changes the repo's start script during a ticket, when that ticket captures images, then it runs the start command approved in the plan.
- AC27. The user guide has a page or section covering everything listed in R25.

## Non-goals

- A lab-specific file in the repo, or a per-repo setting in the lab, for declaring how to run the UI.
- Installing SDKs, emulators, simulators, virtual displays or toolchains for non-web UIs. The lab uses what the machine has and skips with a note otherwise.
- Changing machine-wide settings (system appearance, display) to capture a scheme.
- Physical devices (phones or tablets plugged in).
- Pixel-diff or visual-regression testing with thresholds. The images are for agents and people to look at, not an automated pass/fail comparison.
- Using the repo's own Playwright or browser for web.
- Windows support.
- Screenshots for tickets that don't touch UI files, or for views the plan didn't name.
- Recording video or traces of interactions.
- Uploading images to GitHub through anything other than the lab-owned branch (CI artifacts, image hosts outside the repo).
- Keeping images after the PR is merged or closed.

## Open questions

None

## Earlier versions

### Version 1: changes requested, 2026-12-14 08:20:58 UTC

Feedback: i dont love the idea of needing 1 additional file per repo for the project to work

<details><summary>Spec text</summary>

## Problem

A UI ticket (like the board redesign in PR #45) is built, checked and reviewed without any agent ever seeing the page. Tests can pass while the layout is broken or the change doesn't show, and the person reviewing the PR has to check out the branch to see what changed. Anthropic's best practices recommend letting the agent see its result (screenshots, browser automation) and iterate against it. Reviewers on GitHub should also see before and after images without leaving the PR.

## Requirements

**Declaring a UI**

- R1. A repo opts in through a file it owns that the lab reads. The file declares:
  - how to start the app (a command)
  - the address to open once the app is up
  - how the lab knows the app is ready
  - which files count as UI files (path patterns)
  - which colour schemes the app supports (light, dark or both; light only if not stated)

  The lab reads this file at the commit the ticket started from, the same way it reads the repo's other context. An agent's edit to the file during a ticket does not change how that ticket's visual check runs.
- R2. A repo with no such file, or with a file the lab can't read or that is invalid, skips the visual check. The ticket goes ahead as it does today. An invalid file is reported in the ticket as a note that says what is wrong, not as an error that stops the ticket.
- R3. For a repo that has opted in, the plan names the screens to capture for this ticket. Each screen has a name and an address in the app, plus optional steps to reach the state to capture. You approve the screens along with the rest of the plan, like the check command. If the plan names no screens, the visual check is skipped and the ticket notes that.
- R4. The visual check runs only when the ticket's change touches at least one file matching the repo's UI file patterns. A ticket that changes no UI file takes no screenshots, and its PR has no Screenshots section.

**Capturing**

- R5. The lab brings its own headless browser. It works for any repo, whatever its language, and doesn't depend on the repo's dependencies.
- R6. The app and the browser run inside the same sandbox as the checks. They have no network beyond the local app and the hosts in `VERIFY_ALLOWED_DOMAINS`. Capturing is time-limited like a check (`CHECK_TIMEOUT_MIN`). The lab stops the app and the browser when capturing ends, whether it succeeded or failed, so no process is left running.
- R7. Each declared screen is captured in each colour scheme the repo declares:
  - **Before:** from the ticket's base, the commit the ticket started from.
  - **After:** from the ticket's branch.
- R8. Screen added or removed:
  - A screen that exists only after the change (a new screen) has an "after" image, and its "before" is shown as "new screen".
  - A screen that can't be reached on the branch but can on the base is shown as "removed" with only a "before" image.
- R9. The visual check works on macOS and Linux. On Windows it is skipped, and the ticket notes that.

**Build**

- R10. The build agent, and the fix runs after checks or review, can capture the declared screens of the working tree while they work, look at the images, and iterate. This uses the same start command, sandbox, network rules and time limit as R6.

**Review**

- R11. After the checks pass, the lab captures fresh before/after screenshots of the declared screens. The reviewer gets them and looks at them alongside the diff, spec and plan.
- R12. The reviewer can raise a blocking finding based on what it sees: a broken layout, a change that doesn't show, or a mismatch with the spec. The finding names the screen and colour scheme and points to the image as evidence. It blocks the ticket exactly like any other blocking review finding, and goes back to the build within `MAX_REVIEW_ROUNDS`.
- R13. `review.md` lists the screens that were captured and references the images for any visual finding.

**When capturing fails**

- R14. If the app won't start, isn't ready in time, or a screen can't be captured (in the base or the branch), the ticket does not stop or fail because of it:
  - The review and the PR say which screens couldn't be captured, and why: the error, or the end of the app's output.
  - The ticket carries on through review and shipping.
  - The reviewer gets whatever images were captured.
- R15. A capture failure during a build or fix run is reported to that agent. It doesn't count as a failed check.

**PR and ticket**

- R16. A GitHub PR whose change touches UI files has a "Screenshots" section in its description. For each declared screen and colour scheme, the section shows the before and after images inline, side by side or one after the other, labelled with the screen name and scheme. It also includes the notes from R8 and R14.
- R17. The image files are pushed to a separate branch the lab owns for this ticket, never to the PR branch, so they never reach the base branch. The PR description links to them so they show inline on GitHub. The lab pushes to this branch only; it never force-pushes or touches any other branch.
- R18. When the lab pushes new commits to an open PR (fix runs, review comments, CI fixes, merges of the base branch) and the change still touches UI files, it recaptures the screens. It then updates the PR's Screenshots section and images to match the latest commit. The rest of the PR description is unchanged.
- R19. When the PR is merged or closed, the lab deletes the ticket's image branch, locally and on GitHub. It also does this when it cleans up the ticket.
- R20. A repo that isn't on GitHub (no PR) shows the before/after images in the ticket, in the same layout as the PR section, alongside the Changes.
- R21. If pushing the images or updating the PR description with them fails, the PR still opens or updates without the images. The ticket notes the failure; it does not go to "Ship failed" because of it.

**Docs**

- R22. The user guide documents:
  - how a repo opts in (the file and what it declares)
  - when the visual check runs and what the agent and reviewer see
  - where the images live and when they are deleted
  - that Windows skips the check

## Acceptance criteria

- AC1. Given a repo with no UI declaration file, when a ticket changes a `.css` file, then:
  - the build, checks, review and PR run exactly as today
  - no screenshots are taken
  - the PR has no Screenshots section
- AC2. Given a repo with a declaration file that is not valid, when a ticket runs, then the ticket shows a note naming what is wrong in the file, and the ticket carries on without a visual check.
- AC3. Given an opted-in repo, when the plan is shown for approval, then it lists the screens to capture (name and address), and approving the plan approves them.
- AC4. Given an opted-in repo whose UI patterns cover `src/ui/**`, when a ticket changes only `src/server/db.ts`, then:
  - no screenshots are taken
  - the PR has no Screenshots section
- AC5. Given an opted-in repo declaring light and dark, with a plan naming the screens "Inbox" and "New ticket dialog", when a ticket that changes a UI file reaches review, then the reviewer receives 8 images: 2 screens × 2 schemes × before/after.
- AC6. Given a plan screen that exists only on the branch, when screenshots are taken, then:
  - its "after" image is captured
  - the PR shows "new screen" in place of a before image
  - capture of the base does not count as a failure
- AC7. Given a change that breaks a screen's layout (e.g. the main content is hidden), when the reviewer looks at the after image, then:
  - the review has a blocking finding naming that screen and scheme and referring to the image
  - the ticket goes back to the build as with any blocking finding
- AC8. Given a start command that exits with an error, when the review runs, then:
  - review.md and the PR say the visual check couldn't run and include the end of the app's output
  - the review continues
  - the ticket can still reach "PR open"
- AC9. Given an app that tries to reach a host not in `VERIFY_ALLOWED_DOMAINS`, when screenshots are taken, then the request is denied, and the denied host appears in the capture's output where the failure note includes it.
- AC10. Given a running capture, when it ends (in success, failure or timeout), then no process started for the app or the browser is still running.
- AC11. Given a GitHub repo and a UI ticket that reaches "PR open", then:
  - the PR description has a "Screenshots" section with inline before/after images for each screen and scheme
  - the image files are on a lab-owned branch for this ticket
  - no image file is in the PR branch's diff
- AC12. Given an open UI PR, when the lab pushes a fix commit that changes a UI file, then:
  - the Screenshots section shows images of the new commit
  - the rest of the PR description is unchanged
- AC13. Given a UI PR that is merged (or closed), when the lab next looks at it, then the ticket's image branch is gone, locally and on GitHub.
- AC14. Given a local (non-GitHub) opted-in repo and a UI ticket that passes review, then the ticket shows the before/after images next to its Changes.
- AC15. Given pushing the image branch fails (e.g. it was rejected), when the ticket ships, then:
  - the PR opens without the images
  - the ticket shows a note about the failure
  - the status is "PR open", not "Ship failed"
- AC16. Given the lab runs on Windows and the repo is opted in, then the visual check is skipped with a note, and the ticket carries on.
- AC17. Given an agent edits the UI declaration file during a ticket, when that ticket captures screenshots, then it uses the declaration from the commit the ticket started from.
- AC18. The user guide has a page or section covering everything listed in R22.

## Non-goals

- Pixel-diff or visual-regression testing with thresholds. The images are for agents and people to look at, not an automated pass/fail comparison.
- Using the repo's own Playwright or browser.
- Inferring how to start the app from other config (launch configs, e2e configs) without the repo's declaration file.
- Windows support.
- Screenshots for tickets that don't touch UI files, or for screens the plan didn't name.
- Recording video or traces of interactions.
- Uploading images to GitHub through anything other than the lab-owned branch (CI artifacts, image hosts outside the repo).
- Keeping images after the PR is merged or closed.

## Open questions

None

</details>

### Version 2: changes requested, 2026-12-14 08:23:26 UTC

Feedback: to be claer this should work regardless if thats web or any othergui

<details><summary>Spec text</summary>

## Problem

A UI ticket (like the board redesign in PR #45) is built, checked and reviewed without any agent ever seeing the page. Tests can pass while the layout is broken or the change doesn't show, and the person reviewing the PR has to check out the branch to see what changed. Anthropic's best practices recommend letting the agent see its result (screenshots, browser automation) and iterate against it. Reviewers on GitHub should also see before and after images without leaving the PR.

## Requirements

**The plan sets up the visual check**

- R1. No repo needs a new file to use the visual check. The planner reads what the repo already has (package scripts, launch or e2e configs, README, CLAUDE.md) to work out how to run its UI. If it finds a way, the plan proposes a visual check with:
  - how to start the app (a command)
  - the address to open once the app is up, and how the lab knows the app is ready
  - which files count as UI files (path patterns)
  - which colour schemes the app supports (light, dark or both)
  - the screens to capture for this ticket: each with a name and an address in the app, plus optional steps to reach the state to capture
- R2. You approve the visual check with the rest of the plan, as you do the check command. Revising the plan can change it. The ticket uses the approved values from then on, including on later PR updates. Changes the agent makes to the repo's files during the ticket don't change them.
- R3. The visual check is skipped, and the ticket notes why, when:
  - the planner finds no way to start the UI
  - the planner judges the ticket doesn't change UI
  - the plan names no screens

  In each case the ticket goes ahead as it does today.
- R4. Even when the visual check was approved, it runs only when the ticket's change touches at least one file matching the approved UI file patterns. A ticket that changes no UI file takes no screenshots, and its PR has no Screenshots section.

**Capturing**

- R5. The lab brings its own headless browser. It works for any repo, whatever its language, and doesn't depend on the repo's dependencies.
- R6. The app and the browser run inside the same sandbox as the checks. They have no network beyond the local app and the hosts in `VERIFY_ALLOWED_DOMAINS`. Capturing is time-limited like a check (`CHECK_TIMEOUT_MIN`). The lab stops the app and the browser when capturing ends, whether it succeeded or failed, so no process is left running.
- R7. Each approved screen is captured in each approved colour scheme:
  - **Before:** from the ticket's base, the commit the ticket started from.
  - **After:** from the ticket's branch.

  The approved start command and address are used for both.
- R8. Screen added or removed:
  - A screen that exists only after the change (a new screen) has an "after" image, and its "before" is shown as "new screen".
  - A screen that can't be reached on the branch but can on the base is shown as "removed" with only a "before" image.
- R9. The visual check works on macOS and Linux. On Windows it is skipped, and the ticket notes that.

**Build**

- R10. The build agent, and the fix runs after checks or review, can capture the approved screens of the working tree while they work, look at the images, and iterate. This uses the same approved start command, sandbox, network rules and time limit as R6.

**Review**

- R11. After the checks pass, the lab captures fresh before/after screenshots of the approved screens. The reviewer gets them and looks at them alongside the diff, spec and plan.
- R12. The reviewer can raise a blocking finding based on what it sees: a broken layout, a change that doesn't show, or a mismatch with the spec. The finding names the screen and colour scheme and points to the image as evidence. It blocks the ticket exactly like any other blocking review finding, and goes back to the build within `MAX_REVIEW_ROUNDS`.
- R13. `review.md` lists the screens that were captured and references the images for any visual finding.

**When capturing fails**

- R14. If the app won't start, isn't ready in time, or a screen can't be captured (in the base or the branch), the ticket does not stop or fail because of it:
  - The review and the PR say which screens couldn't be captured, and why: the error, or the end of the app's output.
  - The ticket carries on through review and shipping.
  - The reviewer gets whatever images were captured.
- R15. A capture failure during a build or fix run is reported to that agent. It doesn't count as a failed check.

**PR and ticket**

- R16. A GitHub PR whose change touches UI files has a "Screenshots" section in its description. For each approved screen and colour scheme, the section shows the before and after images inline, side by side or one after the other, labelled with the screen name and scheme. It also includes the notes from R8 and R14.
- R17. The image files are pushed to a separate branch the lab owns for this ticket, never to the PR branch, so they never reach the base branch. The PR description links to them so they show inline on GitHub. The lab pushes to this branch only; it never force-pushes or touches any other branch.
- R18. When the lab pushes new commits to an open PR (fix runs, review comments, CI fixes, merges of the base branch) and the change still touches UI files, it recaptures the screens. It then updates the PR's Screenshots section and images to match the latest commit. The rest of the PR description is unchanged.
- R19. When the PR is merged or closed, the lab deletes the ticket's image branch, locally and on GitHub. It also does this when it cleans up the ticket.
- R20. A repo that isn't on GitHub (no PR) shows the before/after images in the ticket, in the same layout as the PR section, alongside the Changes.
- R21. If pushing the images or updating the PR description with them fails, the PR still opens or updates without the images. The ticket notes the failure; it does not go to "Ship failed" because of it.

**Docs**

- R22. The user guide documents:
  - how the plan proposes the visual check and what you approve
  - when the visual check runs and what the agent and reviewer see
  - where the images live and when they are deleted
  - when the check is skipped, including on Windows

## Acceptance criteria

- AC1. Given a repo the planner finds no way to start (e.g. a library with no app), when a ticket changes a `.css` file, then:
  - the plan has no visual check and the ticket notes why
  - the build, checks, review and PR run exactly as today
  - no screenshots are taken and the PR has no Screenshots section
- AC2. Given a repo with a dev-server script in its package manifest and no lab-specific file, when a UI ticket's plan is shown for approval, then the plan contains a visual check with:
  - a start command, a ready address and UI file patterns
  - colour schemes
  - at least one screen (name and address)
- AC3. Given a plan with a visual check, when you revise the plan to change the start command and approve it, then the ticket's captures use the revised command.
- AC4. Given an approved visual check whose UI patterns cover `src/ui/**`, when the ticket's change touches only `src/server/db.ts`, then:
  - no screenshots are taken
  - the PR has no Screenshots section
- AC5. Given an approved visual check with light and dark, and the screens "Inbox" and "New ticket dialog", when a ticket that changes a UI file reaches review, then the reviewer receives 8 images: 2 screens × 2 schemes × before/after.
- AC6. Given an approved screen that exists only on the branch, when screenshots are taken, then:
  - its "after" image is captured
  - the PR shows "new screen" in place of a before image
  - capture of the base does not count as a failure
- AC7. Given a change that breaks a screen's layout (e.g. the main content is hidden), when the reviewer looks at the after image, then:
  - the review has a blocking finding naming that screen and scheme and referring to the image
  - the ticket goes back to the build as with any blocking finding
- AC8. Given an approved start command that exits with an error, when the review runs, then:
  - review.md and the PR say the visual check couldn't run and include the end of the app's output
  - the review continues
  - the ticket can still reach "PR open"
- AC9. Given an app that tries to reach a host not in `VERIFY_ALLOWED_DOMAINS`, when screenshots are taken, then the request is denied, and the denied host appears in the capture's output where the failure note includes it.
- AC10. Given a running capture, when it ends (in success, failure or timeout), then no process started for the app or the browser is still running.
- AC11. Given a GitHub repo and a UI ticket that reaches "PR open", then:
  - the PR description has a "Screenshots" section with inline before/after images for each screen and scheme
  - the image files are on a lab-owned branch for this ticket
  - no image file is in the PR branch's diff
- AC12. Given an open UI PR, when the lab pushes a fix commit that changes a UI file, then:
  - the Screenshots section shows images of the new commit
  - the rest of the PR description is unchanged
- AC13. Given a UI PR that is merged (or closed), when the lab next looks at it, then the ticket's image branch is gone, locally and on GitHub.
- AC14. Given a local (non-GitHub) repo with an approved visual check and a UI ticket that passes review, then the ticket shows the before/after images next to its Changes.
- AC15. Given pushing the image branch fails (e.g. it was rejected), when the ticket ships, then:
  - the PR opens without the images
  - the ticket shows a note about the failure
  - the status is "PR open", not "Ship failed"
- AC16. Given the lab runs on Windows and the plan has an approved visual check, then the visual check is skipped with a note, and the ticket carries on.
- AC17. Given an agent changes the repo's dev-server script during a ticket, when that ticket captures screenshots, then it uses the start command approved in the plan, not the edited script's new behaviour as a different command.
- AC18. Given an existing repo with no new files added, the visual check is available as soon as the planner proposes it.
- AC19. The user guide has a page or section covering everything listed in R22.

## Non-goals

- A lab-specific file in the repo, or a per-repo setting in the lab, for declaring how to run the UI.
- Pixel-diff or visual-regression testing with thresholds. The images are for agents and people to look at, not an automated pass/fail comparison.
- Using the repo's own Playwright or browser.
- Windows support.
- Screenshots for tickets that don't touch UI files, or for screens the plan didn't name.
- Recording video or traces of interactions.
- Uploading images to GitHub through anything other than the lab-owned branch (CI artifacts, image hosts outside the repo).
- Keeping images after the PR is merged or closed.

## Open questions

None

</details>

