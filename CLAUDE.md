## Tests
- When the plan or spec names a test or acceptance criterion, the test must check every part of it. Check both branches of an "or" (for example, comment runs and CI-fix runs). Check each "no X" claim directly (for example, no ticket and no pause).

- Add new tests to the existing test file for the feature (for example test/features/ship/ship.test.ts). Do not copy its setup helpers and fake gh into a new file. If a helper is needed in two files, share it.
