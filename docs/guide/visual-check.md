# Visual check

## What it does

For a ticket that changes UI, the lab starts the app, takes images of the views you approved, and shows them to the build agent, the reviewer and the PR. Reviewers see before and after without checking out the branch.

Kinds of UI covered:

- **Web:** apps served to a browser.
- **Desktop:** windowed apps, such as Electron, Tauri, Qt, GTK, Swing/JavaFX, AppKit/SwiftUI.
- **Mobile:** Android apps on an emulator, and iOS apps on a simulator.
- **Terminal:** full-screen terminal UIs.

A repo can have more than one kind. No file is needed in the repo.

## What you approve

The planner reads what the repo already has (build files, package scripts, run configs, README, CLAUDE.md) and proposes a "Visual check" in the plan:

- the kind of UI
- how to build and start it (for mobile, also the emulator or simulator)
- how the lab knows it is ready: an address that answers (web), a window (desktop), the app in the foreground (mobile), the first full render (terminal)
- the UI file patterns
- the colour schemes to capture (light, dark or both)
- the views: a name, where it is, and optional steps to reach it (clicks, typed text, key presses)

You approve it with the rest of the plan. If you revise the plan, the visual check can change. The ticket uses the approved values from then on, including on later PR updates. If an agent edits the repo's start script during the ticket, the approved command is still the one that runs.

## What each kind needs installed

The lab installs nothing for non-web kinds. It uses what the machine has.

- **Web:** the lab brings its own headless browser (`npx playwright install chromium` once, if it is missing). It doesn't use the repo's browser.
- **Desktop on Linux:** `Xvfb`, `xdotool` and ImageMagick's `import`. The app runs on a virtual display, so nothing appears on your screen.
- **Desktop on macOS:** the app's window may open on your real screen while it is captured, and the lab closes it afterwards. Capturing needs **Screen Recording** permission: System Settings › Privacy & Security › Screen Recording, then allow the app that runs the lab. Only one desktop capture runs on the screen at a time, across all tickets.
- **Android:** the Android SDK (`ANDROID_HOME`) with an emulator image.
- **iOS:** macOS with Xcode and an iOS simulator.
- **All non-web kinds:** the repo's own build toolchain.

The lab never changes system appearance, theme or display settings to capture a colour scheme. It sets the scheme for the captured app only (a browser setting, a launch option, or the emulator's or simulator's own setting). If an app can't be switched that way, only the scheme it shows is captured, with a note.

## When it runs, and what the agent and reviewer see

It runs only when the ticket's change touches a file matching the approved UI patterns. A ticket that changes no UI file takes no screenshots and its PR has no Screenshots section.

- **Build and fix runs:** the agent can capture the approved views of its working tree, look at the images and iterate.
- **Review:** after the checks pass, the lab captures fresh before (the commit the ticket started from) and after (the branch) images of every view in every scheme. The reviewer looks at them with the diff, spec and plan. A broken layout, a change that doesn't show, or a mismatch with the spec is a blocking finding that names the view and scheme. `review.md` lists the captured views.
- **PR updates:** when the lab pushes new commits and UI files are still touched, it recaptures and updates the Screenshots section. The rest of the description is unchanged.

A new view shows "new view" in place of its before image. A view that no longer exists shows "removed" with only a before image.

If capturing fails (the app doesn't start, isn't ready in time, a step fails), the ticket carries on. The review and the PR say which views couldn't be captured and why, with the error or the end of the app's output. Capturing is limited by `CHECK_TIMEOUT_MIN` and uses the same sandbox and network rules as checks (`VERIFY_ALLOWED_DOMAINS`). When it ends, the lab stops the app, browser, emulator or simulator, and closes the windows it started.

## Where the images live

On GitHub, the images are pushed to a branch the lab owns for the ticket, `lab-screenshots/<ticket id>`. They are never pushed to the PR branch, so they never reach the base branch. The PR description links to them so they show inline. If pushing the images fails, the PR still opens without them and the ticket notes it.

The lab deletes the image branch, locally and on GitHub, when the PR is merged or closed.

A repo that isn't on GitHub shows the images in the ticket, next to the Changes.

## When it is skipped

The ticket notes why, and carries on as without the visual check, when:

- the planner finds no way to start the UI, judges that the ticket doesn't change UI, or names no views
- the change touches no UI file
- the lab runs on Windows (the whole visual check is skipped)
- an iOS view is on Linux (iOS needs macOS)
- something needed is missing, such as the Android SDK or Screen Recording permission; the note names it and how to get it

## Settings

`VERIFY_ALLOWED_DOMAINS`, `CHECK_TIMEOUT_MIN`.
