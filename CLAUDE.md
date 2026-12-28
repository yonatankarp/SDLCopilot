## Acceptance criteria
- If code does not meet a named AC or plan test (for example a specific status), fix the code. Do not change the test to accept the current behaviour.

## Reuse
- When the plan says to import a helper or type from another module (for example followUp from ../review/prompts.ts), import it. Do not paste a copy. Put imports at the top of the file. If the import is really not allowed, say so in the handoff.

## E2E
- When you add a new review-like phase or output schema, update the e2e fake model so it answers that schema. Do this in the same change, or CI e2e fails.

## Tests
- When the plan or spec names a test or acceptance criterion, the test must check every part of it. Check both branches of an "or" (for example, comment runs and CI-fix runs). Check each "no X" claim directly (for example, no ticket and no pause).

- Add new tests to the existing test file for the feature (for example test/features/ship/ship.test.ts). Do not copy its setup helpers and fake gh into a new file. If a helper is needed in two files, share it.


## UI design
- The user has ADHD. Make screens easy to scan: group related items into sections with a short heading and a one-line note, not one long flat list or table.
- Show each item as one clear block: name and meaning, then its control. Make the main action and what the user changed stand out. A screen that only works is not done; it must look well designed.
- If a plan or review asks for a plain layout instead, keep the sectioned design and say so under "Needs you".


## Live settings
- Saved settings apply while the server runs (except PORT and OPEN_BROWSER; DATA_DIR is env-only). Read them through a getter where used, not once when a feature is created (as with `ciPlanOutput(platform, s.allowedDomains)` or `autoStartSettings(env)`). Validate on save too.
- When you make a setting live, update text that still says to restart the server (messages, prompts, Settings screen, docs).


## Concurrency
- When a shared resource (for example the check sandbox) can be reset at runtime, run start/reset one at a time behind a single in-flight promise. Clear the state key before awaiting the reset, and make a caller that arrives mid-reset wait for it. Count a user as busy before it awaits the start.


## CI checks
- A new CI job does not block merging (or Dependabot auto-merge) until it is in the `main` ruleset's required checks. No file in a diff can do that. Put the step under "Needs you" in the handoff, and do not write in code or comments that the check is required before it is.
- After merge, confirm with `gh api repos/yonatankarp/SDLCopilot/rulesets/<id> --jq '.rules[]|select(.type=="required_status_checks")'`.


## CSS
- Every selector in `public/css/core/settings.css` must start with `#settings` (guarded by `test/core/ui-style.test.ts`). To share a style with another screen, put it in `base.css`. Do not widen the selector with `:is(...)` and do not copy the rules into a feature stylesheet.


## Docs
- When you replace or rename a function, grep `docs/` for its old name and update design notes that still name it (for example `docs/design-notes/steps/09-autonomy.md`).


## Test data
- When the plan describes a test's data (for example "two follow-ups that match by keywords only"), build data that really has that property. Check that no other field makes it match another way (for example the ticket's changed files). Also assert the source reference the AC names, not only the ticket id.


## UI text
- Text a feature or the server writes for a card (for example a stop reason) can contain markdown backticks. Render it with `md()` like user and assistant cards, not as plain text, so the backticks do not show.


## Test strength
- When a fake reports a running total (for example `total_cost_usd` for the whole session), do not assert only the final value. Also assert an intermediate value that fails if the earlier step were dropped (for example `costUsd >= 0.02` right after the trip).


## Checks for the lab
The lab runs this check after each build, in its check sandbox (no network, an empty private HOME). Run it from the repo root:

```
npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)
```

- It runs CI's type-check (`npx tsc`), then the test suite (`npm test`'s flags). The repo has no lint step.
- Time: about 3 minutes on macOS.
- Needs: Node 24 or newer, npm and git. It also needs the dependencies installed from `package-lock.json` (the lab installs them before the check). No network hosts and no caches.
- Git identity: the `GIT_CONFIG_*` variables give the tests that make real commits a git identity, as CI's `git config --global` does. No git config file is changed.
- Left out: `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`. They start the real sandbox runtime, and macOS can't start a sandbox inside the check's sandbox. CI runs them.
- `REQUIRE_SANDBOX` is not set: only those two files read it.

Regenerate these after a change, outside the check:
- `package-lock.json`: run `npm install` after you change a dependency in `package.json`.
- `docs/images/*.png`: run `npm run screenshots` after a UI change. It needs Chromium (`npx playwright install chromium`).
- `docs/images/demo.gif`: run `npm run demo` after a UI change to a screen the demo shows. It needs ffmpeg with ffprobe.

CI steps the check leaves out:
- The `test` job (`npx tsc`, then `npm test` with `REQUIRE_SANDBOX=1`) on `ubuntu-24.04` (pull requests, pushes to `main`, nightly, manual) and on `windows-latest` (nightly, manual) runs on another OS. On `macos-15-intel` (nightly, manual) the OS is the same, but that run also covers `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`, which the check leaves out (see above).
- Sandbox setup on the CI runners (`apt-get`, `sysctl`, the `bwrap` probe, the Windows `windows-install`) needs root or another OS.
- The `audit` job (`node ci/audit.ts`; pull requests, pushes, nightly, manual) checks the advisory database, not the code: a new advisory would fail every ticket. On pull requests it also fetches the base branch from GitHub.
- The `e2e` job (`npm run e2e`; pull requests, pushes, nightly, manual) needs Chromium and system packages installed outside the sandbox, and it starts the real sandbox.
- The nightly report (`test.yml`, nightly), the evals reminder (`evals.yml`, pull requests) and Dependabot auto-merge (`dependabot.yml`, Dependabot pull requests) need a GitHub token and GitHub events, and they check no code.


## New phase
- A new phase adds a column to the steps track. Do not set a `label` that differs from the capitalised phase name: `test/core/app.test.ts` asserts the steps list, and only a differing label is listed. Check that the e2e test "no step name is cut off" still passes at the track's width, and that e2e assertions on `.item.<feature>` match by text, not `.first()`.


## Shared constants
- A feature may not import another feature. If two features need the same constant or helper (for example `docs/agentic`, the artifacts root), move it to `src/core` and import it in both. Do not copy it. Say in the handoff what moved to core.


## Named tests
- Before handoff, list every test the plan names (for example in a "tests" change) and grep `test/` for each name or helper (for example `waitLab`). Write each one, with its helper, in the existing feature test file. A plan test with no match is a blocking review finding.
