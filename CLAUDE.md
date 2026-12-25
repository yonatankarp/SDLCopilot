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
