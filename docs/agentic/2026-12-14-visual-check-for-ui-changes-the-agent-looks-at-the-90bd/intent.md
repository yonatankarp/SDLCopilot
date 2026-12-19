# Intent: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

| | |
|---|---|
| Ticket | `t-mxn00lru-90bd` |
| Created | 2026-12-14 08:16:17 UTC |
| Branch | `agent/visual-check-for-ui-changes-the-agent-looks-at-the-90bd` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

A UI ticket (like the board redesign in PR #45) is built, checked and reviewed without any agent seeing the page. Tests pass while the layout is broken or the change isn't visible. Anthropic's best practices recommend giving Claude a way to see its result (screenshots, browser automation) and iterating against it.

## Proposed outcome

- When the change touches UI files, the build or the review can start the app and take screenshots of the affected screens, using the repo's own way of starting it (e.g. a launch config or the e2e setup).
- The screenshots are attached to the review so the reviewer sees what changed.
- **The PR shows the images:** a PR that changes UI has a "Screenshots" section with before (base branch) and after (this branch) images of each affected screen, in light and dark mode where the app has both. You see the change on GitHub without checking it out.
- The reviewer can block on what it sees, with the screenshot as evidence.

## Affected users and systems

Build and review phases, the sandbox (a local server and a headless browser must run inside it), artifacts, the PR body.

## Constraints

No network beyond `VERIFY_ALLOWED_DOMAINS`. A repo with no way to start its UI skips this. Must work on macOS and Linux; Windows may skip.

## Open questions

How does a repo declare how to start its UI and which pages to look at? Playwright from the repo's own devDependencies, or a browser the lab brings?

Where do the PR's images live? GitHub has no API to upload an image into a PR body: commit them to the branch (they'd land on main), push them to a separate branch the lab owns and link their raw URLs, or upload them as a CI artifact (not inline). Local repos (no PR) show them in the ticket instead.

From GitHub issue yonatankarp/SDLCopilot#49: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots
https://github.com/yonatankarp/SDLCopilot/issues/49
