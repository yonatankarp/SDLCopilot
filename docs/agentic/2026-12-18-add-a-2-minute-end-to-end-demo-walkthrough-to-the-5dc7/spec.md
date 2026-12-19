# Spec: Add a 2-minute end-to-end demo walkthrough to the README

| | |
|---|---|
| Ticket | `t-mxt5m0yz-5dc7` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Engineers deciding whether to try SDLCopilot see only four still screenshots in the README. None of them shows what sets it apart: a ticket moving through the gates and loops on its own, through to a merged PR, including the agent fixing a failed CI run. A short, reproducible walkthrough video near the top of the README lets them judge in about two minutes that the end-to-end flow is real.

## Requirements
**The recording**
- R1. The repository contains a demo video (MP4, playable in common browsers and in GitHub's file viewer) and a poster image (PNG) taken from it. Both sit next to the README's other images.
- R2. The video runs 2:00 or less. Idle stretches (waiting on the agent, on checks or on CI) are sped up or cut so that every visible step stays readable.
- R3. The video file is under 10 MB.
- R4. The video shows these steps in this order:
  1. A new ticket is created: a repository is picked, an intent form is chosen, and a description is written.
  2. The agent drafts the spec, and the spec is approved at the spec gate.
  3. The plan check passes and the build starts with no plan approval. At some point two or more tickets are building at the same time, visible together.
  4. Checks and review pass, and a pull request opens.
  5. CI fails on that PR. The lab sends the failure back to the agent, the agent pushes a fix, and this is visible in the ticket.
  6. CI goes green, the PR merges, and the ticket shows **Merged**.
- R5. The video uses the same look as the README screenshots: the same viewport size and the light colour scheme.
- R6. Nothing real or personal appears in any frame of the video or in the poster. That means no real repository or GitHub account names (only the fictional demo repo and owner), no tokens or token links, no home-folder paths, and no personal data.
- R7. The video has no audio track, no narration and no captions. The lab's own UI shows what is happening.

**Reproducibility**
- R8. One dedicated command retakes the demo from scratch and writes the video and poster in place. It is a separate command from `npm run screenshots`: neither command regenerates the other's output.
- R9. The command uses the e2e server with its fake agent and fake GitHub, plus a throwaway demo repository and data folder. It makes no model API calls, does not touch GitHub, and reads nothing from the user's own data, login or repositories.
- R10. The fake environment can play every step in R4 on demand. That covers a plan check that passes, builds that last long enough to overlap, a PR whose first CI run fails and whose run after the fix passes, and the PR merging. It must also keep idle waits short enough for R2.
- R11. These demo-only behaviours are switched on only for the demo. The existing e2e tests and `npm run screenshots` behave and produce output exactly as they do today. In particular, the plan check there still waits for a person.
- R12. The command needs ffmpeg on the machine that retakes the demo. If ffmpeg is missing, the command stops before recording and says that ffmpeg is required. No other command (`npm test`, `npm run e2e`, `npm run screenshots`, `npm start`) needs ffmpeg.
- R13. The command fails with a clear message, and does not leave a broken video or poster in place, in these cases:
  - the finished video is over 2:00 or 10 MB;
  - any step in R4 doesn't show up;
  - the privacy check in R6 finds a token link or the home-folder path on screen during recording.
- R14. `docs/development.md` documents how to retake the demo: the command, the ffmpeg prerequisite, what it records, and when to retake it (after UI changes that affect the flow it shows).

**The README**
- R15. The poster image, linked to the video file, takes the place of today's board screenshot at the top of the README, above the pipeline diagram and before "Requirements". Its alt text says it is a demo walkthrough and briefly names the flow: new ticket → spec approved → parallel builds → PR → CI failure fixed by the agent → merged.
- R16. The board screenshot is removed from the README. It isn't used anywhere else, so its image file is deleted and `npm run screenshots` stops producing it. The other three README screenshots stay as they are. Wording that counts the screenshots (e.g. "four screenshots" in `docs/development.md`) is updated to match.
- R17. The README's section headings, order and other content are unchanged apart from R15 and R16.

**Docs test**
- R18. The docs test checks all of the following:
  - the README has the poster image with non-empty alt text, linked to the video;
  - both files exist and are non-empty;
  - the video is under 10 MB;
  - the poster appears before "## Install and first start" and before the pipeline diagram;
  - `docs/development.md` names the demo command and ffmpeg.

  Board-screenshot checks are replaced by these. Checks of the remaining screenshots stay.

## Acceptance criteria
- AC1. Given a clean checkout with dependencies and ffmpeg installed, when the demo command runs, then it finishes without error and writes the demo video and poster image, replacing the previous ones.
- AC2. Given the produced video, when its duration and size are read, then it is ≤ 2:00 long and < 10 MB.
- AC3. Given the produced video, when it is watched, then the six steps of R4 appear in order. That includes two or more tickets building at the same time, a failed CI run on the PR followed by an agent fix, a green CI run, and the ticket ending at Merged.
- AC4. Given the produced video, when it is watched, then the plan is never shown waiting for approval for the demo's main ticket: the build starts right after the plan check.
- AC5. Given the demo command runs with networking to Anthropic and GitHub blocked and no Claude login or API key, then it still succeeds (R9).
- AC6. Given any frame of the video and the poster, then no home-folder path, `#token=` link, real GitHub owner or repository name, or personal data is visible. The only repo and owner shown are the fictional demo ones.
- AC7. Given a machine without ffmpeg, when the demo command runs, then it exits non-zero before recording with a message saying ffmpeg is required, and it doesn't change the existing video or poster.
- AC8. Given the fake environment is changed so a step is missing (e.g. CI never fails), or the output would exceed 2:00 or 10 MB, when the demo command runs, then it exits non-zero with a message naming the problem and doesn't replace the existing video or poster.
- AC9. Given the change is in, when `npm run e2e` and `npm run screenshots` run, then they pass, they don't need ffmpeg, the plan check in them still waits for a person, and `npm run screenshots` no longer writes the board screenshot while writing the other README images as before.
- AC10. Given the README on GitHub, when the top of the page is viewed, then the poster image is shown above the pipeline diagram where the board screenshot used to be. Clicking it opens the demo video. Its alt text names it as a demo walkthrough of the flow in R15.
- AC11. Given the README, then it no longer references the board screenshot, that image file no longer exists, and the docs test's relative-link check passes.
- AC12. Given `docs/development.md`, then it explains how to retake the demo: the command, the ffmpeg requirement, what it records, and when to retake it. Its screenshot count matches the README.
- AC13. Given `npm test`, then the docs test passes and asserts the R18 points. Removing the poster from the README, deleting the video, or replacing it with a file ≥ 10 MB makes the test fail.

## Non-goals
- Uploading the video to GitHub as a user attachment, or hosting it anywhere outside the repository, so that it plays inline in the README.
- An animated GIF version.
- Audio, narration, captions or annotation overlays in the video.
- Running the demo command in CI, or checking in CI that the committed video is up to date with the UI.
- The docs test checking the video's duration or content. The demo command enforces those when it records.
- Recording against a real model or real GitHub.
- Changing the lab's real (non-test) behaviour.

## Open questions
None
