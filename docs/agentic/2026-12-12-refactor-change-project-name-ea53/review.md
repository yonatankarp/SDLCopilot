# Review: [Refactor] Change project name

| | |
|---|---|
| Ticket | `t-mxkcanly-ea53` |
| Rounds | 8 |

## Round 1: passed

2026-12-12 14:05:15 UTC · strong (high), opus

The change does what the spec and plan ask, and I found nothing blocking. Everything users see and everything the tool writes now uses SDLCopilot / sdlcopilot. The server accepts only the new token header. The default data folder is `~/.sdlcopilot`, and the file names inside it are unchanged. The README is rebuilt with the four badges and four screenshots, which I opened: they show only demo data. The user guide, developer doc, upgrade note and design notes all exist, the design-note files are pure moves, and the planned tests are in place. I have three suggestions, none of them required.

### Suggestions

- **Screenshot server passes your own shell settings through (TARGET_REPO, MODEL_*, TIER_*)** (`test/e2e/serve.ts`): serve.ts builds the server's env as `{ ...process.env, DATA_DIR, REPO_ROOTS, PORT, PR_POLL_MIN }`, so any settings in the developer's shell reach the server unchanged. If TARGET_REPO is set, the server checks and lists a real repo, which breaks R14's "never reads the user's real repos" (the `noPrivate` check would most likely fail the run before the path leaks into an image). If MODEL_* or TIER_* are set, the model labels in the screenshots change (e.g. "strong (opus)", "Models: spec strong…"), so retaking the shots with an unchanged UI no longer gives the same images. Fix: delete TARGET_REPO and the MODEL_*/TIER_* variables when the server runs for screenshots, for example in the screenshots config's `webServer.env` or with a flag that serve.ts reads.
- **Board alt text names a Running column that is empty in the image** (`README.md`): The alt text reads "tickets in Needs you, Running and Done columns", but in board.png the Running column says "Nothing here". The tickets are in Needs you (2) and Done (1). Change it to something like "The board: tickets in the Needs you and Done columns with their status pills" so it describes what the picture shows (R12).
- **New-ticket screenshot shows the per-phase model choices only as a collapsed summary** (`test/e2e/screenshots.spec.ts`): R12 says the new-ticket image shows "the per-phase model choices", and the alt text says "models per phase". In new-ticket.png the Models disclosure is closed and only its one-line summary is visible ("Models: spec strong, plan strong, build balanced, review strong"). That is defensible, but expanding the disclosure before the dialog screenshot would show the actual choices.

## Round 1: 3 blocking, sent back to the build

2026-12-12 17:52:51 UTC · strong (high), opus

Most of the change is done as specified: the rename, the token header, the default data folder, the moved design notes, the README with badges and screenshots, the user guide, the developer doc, the screenshot command and the docs test. One required piece is missing: the upgrade note (`docs/guide/upgrading.md`, R19/AC23), together with the links to it and the test the plan named for it. Without the note there is no written path for existing users to keep their tickets after the default data folder changes.

### Blocking

- **The "Upgrading from Agentic SDLC Lab" note is missing (R19, AC23)** (`docs/guide/upgrading.md`): The diff never creates `docs/guide/upgrading.md`, and `docs/guide/` has only the other 18 pages. R19 requires a note that covers five points:
- the new default data folder `~/.sdlcopilot`, and that `~/.agentic-sdlc-lab` is left untouched;
- running `DATA_DIR=~/.agentic-sdlc-lab npm start` to keep old tickets;
- the switch from `X-Lab-Token` to `X-SDLCopilot-Token`, which matters only to API scripts;
- the new audit-commit author `sdlcopilot <sdlcopilot@localhost>` and the `sdlcopilot:` prefix;
- `docs/agentic/` in repos is unchanged.

R9 also relies on this note to tell existing users how to get their tickets back. Without it, an upgraded user sees an empty board and no documented way back. Fix: add the page with these five points.
- **Neither the README nor the guide index links to the upgrade note** (`README.md`): Plan step 10.6 lists `docs/guide/upgrading.md` (link text "Upgrading from Agentic SDLC Lab") in the README's Documentation section. Plan step 7 also puts it in the guide index. Neither `README.md` nor `docs/guide/README.md` links to it, so existing users can't find the upgrade note. Fix: add the link to both, once the page exists.
- **The upgrade-note test the plan named is missing, and the old-name rule doesn't allow the note** (`test/docs/docs.test.ts`): Plan step 11 names a test, "the upgrade note covers the rename", which checks that `upgrading.md` contains:
- `~/.sdlcopilot`;
- `DATA_DIR=~/.agentic-sdlc-lab`, built from parts;
- `X-SDLCopilot-Token`;
- `sdlcopilot <sdlcopilot@localhost>`;
- `docs/agentic/`.

The diff doesn't include this test. The old-name test also needs two exceptions from the plan:
- `docs/guide/upgrading.md` in its allowed paths;
- the phrase "Upgrading from Agentic SDLC Lab" in `README.md`.

The guide test's `pages` list should include `upgrading`, which makes 18 pages. With these exceptions added, the note and the README link pass the test once they exist.

### Suggestions

- **The `[asks]` ticket skips the spec, unlike the plan's step 2** (`test/e2e/screenshots.spec.ts`): The plan creates "Add a sub() helper" with Spec first on, then clicks "Approve and plan" and "Approve and build". The spec creates it with `specFirst=false` and waits for `.item.request.decision`. The resulting board state is equivalent and the shot list is unchanged, so this is fine. If it was done on purpose, a short comment saying why would help whoever retakes the images later.
- **The test's temp folder is never removed** (`test/core/app.test.ts`): The test creates `sdlcopilot-app-*` under `os.tmpdir()` (a database, the token hash and folders) and never removes it. Adding `fs.rmSync(dir, { recursive: true, force: true })` in the `finally` block would stop these folders piling up across test runs.

## Round 2: 3 blocking, sent back to the build

2026-12-12 17:54:14 UTC · strong (high), opus

The rename itself is complete and tested. That covers the constants, the git author and commit prefix, the token header with no fallback, the data folder default, the startup lines, the ship, PR, issue and label texts, the page title, the package name and the lockfile. The docs restructure, the four demo-only screenshots, the screenshot command and the docs test also match the plan. The one gap: the upgrade note required by R19/AC23 and plan step 7 is missing. There is no `docs/guide/upgrading.md`, nothing links to it, and the docs test that would check it is gone.

### Blocking

- **The "Upgrading from Agentic SDLC Lab" note is missing** (`docs/guide/upgrading.md`): R19 and AC23 require an upgrade note, and plan step 7 names `docs/guide/upgrading.md`. That file doesn't exist; only 18 files are in `docs/guide/`. So nothing tells users that:
- the default data folder is now `~/.sdlcopilot` and the old one is left untouched;
- they can keep old tickets with `DATA_DIR=~/.agentic-sdlc-lab npm start` (R9 also says the upgrade note documents this);
- API scripts must send `X-SDLCopilot-Token` instead of `X-Lab-Token`;
- audit commits now use the author `sdlcopilot <sdlcopilot@localhost>` and the prefix `sdlcopilot:`;
- `docs/agentic/` is unchanged.

Fix: add the page with each of these points.
- **The README and the guide index don't link the upgrade note** (`README.md`): Plan step 10 puts `docs/guide/upgrading.md` (link text "Upgrading from Agentic SDLC Lab") in the README's Documentation section. Plan step 7 lists it last in `docs/guide/README.md`. Neither link is there, so users coming from the old name have no path to the upgrade information. Fix: add both links once the page exists.
- **The docs test leaves out the upgrade note, which the plan named** (`test/docs/docs.test.ts`): Plan step 11 names these checks:
- a test, "the upgrade note covers the rename", that `upgrading.md` contains `~/.sdlcopilot`, `DATA_DIR=~/.agentic-sdlc-lab` (built from parts), `X-SDLCopilot-Token`, `sdlcopilot <sdlcopilot@localhost>` and `docs/agentic/`;
- `upgrading.md` in the old-name allowlist;
- an allowance for the single phrase "Upgrading from Agentic SDLC Lab" in README.md;
- the guide index linking all 18 pages, including upgrading.

All of these were dropped: the old-name test was renamed to leave out the upgrade note, and the page list has 17 entries. The checks therefore pass without the note. Fix: restore these tests along with the page.

### Suggestions

- **The issue comment and label asserts are in ship.test.ts, not issues.test.ts** (`test/features/ship/ship.test.ts`): The plan put the "in SDLCopilot (ticket" and "Set by SDLCopilot" asserts in `test/features/issues/issues.test.ts`. They were added to the issue scenario in `ship.test.ts` instead. They still cover AC8, but anyone looking for the issues feature's own guarantees won't find them in its own test file. Consider moving them there, or also adding them there.

## Round 3: 1 blocking, sent back to the build

2026-12-12 17:56:35 UTC · strong (high), opus

The rename, header change, default data folder, README, user guide, developer doc, design-notes move and screenshot tooling all match the spec and plan, and the tests the plan named are there; I opened review-ship.png and it shows only demo data, the diff and the Pull request link. One required piece is missing, though: there is no "Upgrading from Agentic SDLC Lab" note (R19/AC23), and the docs test that would have caught that was left out.

### Blocking

- **Upgrade note (R19/AC23) is missing, along with its links and its docs test** (`docs/guide/upgrading.md`): `docs/guide/upgrading.md` doesn't exist; the only files in docs/guide/ are the 17 topic pages and the index. R19 requires an "Upgrading from Agentic SDLC Lab" note with five points: the new default `~/.sdlcopilot` and that the old folder is left untouched; `DATA_DIR=~/.agentic-sdlc-lab` to keep old tickets; the header change to `X-SDLCopilot-Token`; the new audit-commit author and prefix (`sdlcopilot <sdlcopilot@localhost>`, `sdlcopilot:`); and that `docs/agentic/` in repos is unchanged. The plan (steps 7 and 10) also asks for a link to it from the README's Documentation section and from the guide index. Neither link is there. The plan's docs test "the upgrade note covers the rename" was dropped too, and the old-name test's allow-list leaves out `docs/guide/upgrading.md`, so adding the note as specified would currently fail that test. That is likely why it was dropped. Fix: add the page with all five points, link it from README.md and docs/guide/README.md, add `docs/guide/upgrading.md` to the old-name allow-list (and allow the phrase "Upgrading from Agentic SDLC Lab" in README.md, as the plan describes), and add the upgrade-note test.

### Suggestions

- **Link check skips docs/agentic/ although AC21 covers all Markdown** (`test/docs/docs.test.ts`): The link test filters out `docs/agentic/`. Past audit trails are out of scope for rewriting, so the exclusion may be on purpose. If so, a short comment saying why would stop a later reader from treating it as an AC21 gap. Otherwise, check those files as well.

## Round 1: passed

2026-12-12 18:01:29 UTC · strong (high), opus

The change does what the spec and plan ask. The name, token header, default data folder, audit-commit author and prefix, ship and PR bodies, issue comment, label description, plugin description and Gradle comment all use SDLCopilot. The README is rebuilt with the badges and four committed screenshots, and the user guide, developer doc, upgrade note and design notes are in place. Tests cover each acceptance criterion. I found no blocking problems, only two small departures from the spec.

### Suggestions

- **Board screenshot alt text mentions a Running column that is empty in the image** (`README.md`): The alt text reads "tickets in Needs you, Running and Done columns". In the committed board.png, Running (like Queued and Stopped) shows "Nothing here". The tickets are in Needs you (2) and Done (1). R12 asks for alt text that describes what the image shows. A fix is to change it to something like "The board: tickets waiting in Needs you and one with an open PR in Done, with status pills".
- **The old-name exemption also covers docs/guide/README.md, which R22 and AC11 don't list** (`test/docs/docs.test.ts`): The old-name test removes the phrase "Upgrading from Agentic SDLC Lab" from docs/guide/README.md as well as from README.md. R22 and AC11 allow the old name only in the design notes, the upgrade note, evals/results/ and docs/agentic/. The plan already accepted the one README link label as a deliberate exception, but a manual grep for AC11 will now also find the guide index. If that matters, label the guide-index link "Upgrading" (or "Upgrading from the previous name") and drop docs/guide/README.md from the exemption. The README exception can stay as the plan describes.

## Round 1: passed

2026-12-12 18:14:08 UTC · strong (high), opus

The change does what the spec and plan ask. The product constants are used everywhere the tool shows or writes its name. The header has changed, with no fallback to the old one, and the default data folder is now `~/.sdlcopilot` while the file names inside it stay the same. The README, user guide, developer doc, upgrade note and design notes are restructured as planned, and the new docs test covers them. The README screenshots show demo data only. I found nothing blocking: the departures from the plan are small, they make sense, and the acceptance criteria are still covered. Three suggestions follow.

### Suggestions

- **The board screenshot's alt text mentions a Running ticket the image doesn't have** (`README.md`): The alt text says "tickets in Needs you, Running and Done columns with status pills", but in the committed board.png the Running column says "Nothing here". The tickets are only in Needs you (Answer needed, Approve spec) and Done (PR open). R12 asks for alt text that describes what the image shows. Change it to something like "The board: tickets waiting in Needs you and an open pull request in Done, each with its status pill".
- **The screenshot run can pick up settings from your shell, such as TARGET_REPO** (`playwright.screenshots.config.ts`): `test/e2e/serve.ts` starts the server with `{ ...process.env, DATA_DIR, REPO_ROOTS, PORT, PR_POLL_MIN }`. If your shell has `TARGET_REPO` set, `npm run screenshots` checks that real repo and offers it in the repo picker. R14 says the command must never read your real repos. Any `MODEL_*`, `TIER_*` or `MAX_*` settings also leak in, so the dialog's "Models: …" line and the drawer's model labels would change from one run to the next. That breaks the "equivalent images" part of R14. To fix it, clear these variables for the screenshot server: pass empty values in the config's `webServer.env`, or have serve.ts delete `TARGET_REPO` and the `MODEL_`/`TIER_` variables before it starts. The spread was already in serve.ts, but the screenshot command now relies on it.
- **The checks for the issue comment and label description are in ship.test.ts, not issues.test.ts as planned** (`test/features/ship/ship.test.ts`): The plan put the "in SDLCopilot (ticket" and "Set by SDLCopilot" checks in the issues test. The builder added them to the ship test's issue scenario instead. AC8 is still covered, and the checks are correct. But the issues feature's own tests don't check its wording, so a change to the issues feature wouldn't show up there. If that test already records the `label create` and `issue comment` calls, consider moving or copying the two checks into it.

## Round 1: passed

2026-12-12 18:54:46 UTC · strong (high), opus

The change does what the spec and plan ask. Every user-facing and repo-written string now comes from PRODUCT_NAME or PRODUCT_SLUG. The token header changed and the old one is rejected. The default data folder is ~/.sdlcopilot, and the internal file names are unchanged. The README is restructured and has its badges and four screenshots. The user guide, developer doc, upgrade note and design-notes move are in place, and a docs test enforces them. I looked at board.png and review-ship.png: both show only demo data, and the moved design notes have no links that broke. The only issues are small ones in documentation and tests.

### Suggestions

- **Step 08 is marked done, unlike what AC20 and the plan say** (`docs/design-notes/README.md`): R20, AC20 and plan step 6 say step 08 is unfinished and should have an empty status. The table shows ✅ instead. That matches today's README, and MAX_PARALLEL is implemented in src/core/runner.ts and src/app.ts, so ✅ looks correct and the spec appears to be out of date. Since this departs from AC20 as written, say so in the PR so the owner can confirm it. The docs test's regex `/^\| \[?08\b/m` only checks that a step 08 row exists, so it can't catch this either way.
- **The design-notes test leaves out 08-scale.md** (`test/docs/docs.test.ts`): The plan says to check all 20 step files from docs/steps/. The `steps` constant lists only 19 and leaves out "08-scale". The file was moved, but nothing checks that it stays. Add "08-scale" to the list.
- **The board screenshot's alt text mentions a column that is empty** (`README.md`): The alt text says "tickets in Needs you, Running and Done columns". In the committed board.png, Running (and Queued and Stopped) say "Nothing here", and the tickets are only in Needs you and Done. R12 asks for alt text that describes what the image shows, so either change the alt text to "Needs you and Done columns" or adjust the screenshot so a ticket is running when it is taken.

## Round 1: passed

2026-12-12 19:09:11 UTC · strong (high), opus

The change does what the spec and plan ask. The name, the token header, the default data folder, the git author and commit prefix, and the ship, PR, issue and label texts all use SDLCopilot now, and the tests that cover them were updated. The README was rewritten with the badges and the four screenshots, and the user guide, developer doc, upgrade note and design notes were added. I looked at board.png and review-ship.png: they show only the demo repo and tickets, with no paths or tokens. The design-notes link to step 08 resolves, and the checks pass. The only gaps are small ones in the docs test and one alt text.

### Suggestions

- **The design-notes test leaves out 08-scale.md** (`test/docs/docs.test.ts`): The plan says the test lists all 20 step files from today's docs/steps/. The `steps` constant has only 19 and leaves out "08-scale", even though the diff moves docs/steps/08-scale.md to docs/design-notes/steps/. So AC20's "every file still exists" isn't fully tested. The roadmap's link to steps/08-scale.md would catch a missing file indirectly, through the link check. Fix: add "08-scale" to the list.
- **Step 08 is marked ✅, while R20/AC20 say it should be marked not done** (`docs/design-notes/README.md`): The spec was written when step 08 wasn't finished. Since then, main merged step 08 (MAX_PARALLEL in src/app.ts, swimlanes, the sandboxed Bash), and the builder merged that into this branch. Copying the current table as it is, with ✅, is the accurate choice, but it departs from the wording of AC20 and from the plan's "empty status". Say so in the PR or the audit trail so the change doesn't look like an oversight. The docs test only checks that a `| [08` row exists, not its status.
- **The board screenshot's alt text names a Running column that has no tickets** (`README.md`): In board.png, the tickets are in Needs you (Answer needed, Approve spec) and Done (PR open). Running and Queued say "Nothing here". The alt text "tickets in Needs you, Running and Done columns" suggests Running has tickets. Something like "The board: tickets waiting in Needs you and an open PR in Done, each with a status pill" would match the image.
- **The issue-comment and label-description checks went into ship.test.ts instead of issues.test.ts** (`test/features/ship/ship.test.ts`): The plan put the AC8 checks (the comment names SDLCopilot, the label says "Set by SDLCopilot") in issues.test.ts. They were added to the ship test's issue flow instead. They still cover AC8, so this is fine, but issues.test.ts is where a later reader would look for them.
