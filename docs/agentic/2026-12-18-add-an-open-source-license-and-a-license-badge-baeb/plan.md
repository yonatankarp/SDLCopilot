# Plan: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxsr9qw2-baeb` |
| State | approved |
| Checks | `npm test` |
| Versions | 3 |

## Plan

## Goal
License SDLCopilot under MIT with Yonatan Karp-Rudin as copyright holder (the owner chose MIT and the holder name). Add a root `LICENSE`, set `"license": "MIT"` in `package.json`, regenerate `package-lock.json` with npm so it records the license, add a static license badge to the README, and add tests (issue #101). The tests check that `LICENSE` exists, not what it says.

## Changes

1. **`LICENSE`** (new, repo root). Use the standard MIT License text, word for word:
   ```
   MIT License

   Copyright (c) 2026 Yonatan Karp-Rudin

   Permission is hereby granted, free of charge, to any person obtaining a copy
   ... (the rest of the standard SPDX MIT text, both paragraphs, unchanged)
   ```
   End the file with a newline. No test reads this text, so the year or holder can change later without breaking anything.

2. **`package.json`**: add `"license": "MIT",` right after the `"version": "0.1.0",` line. Change nothing else.

3. **`package-lock.json`**: regenerate it with npm, from the repo root:
   ```
   npm install --package-lock-only --ignore-scripts --offline
   ```
   - `--package-lock-only` updates only the lockfile and leaves `node_modules` alone.
   - `--ignore-scripts` stops any install scripts from running.
   - `--offline` forbids network access, because the build sandbox may have none. Every dependency is already pinned in the existing lockfile, so npm can rebuild it from the file plus its local cache.

   Then run `git diff package-lock.json`. The only expected change is one added line, `"license": "MIT",`, in the `packages[""]` object right after `"version": "0.1.0",`.
   - **If npm changes anything else** (other dependency entries, or the top-level fields): run `git checkout -- package-lock.json` to undo it, then use the fallback below. Bumping other dependencies is outside the scope of this issue.
   - **If the npm command fails** (for example, because the offline cache is missing): use the same fallback.
   - **Fallback:** add exactly that one line by hand, indented with 6 spaces like its neighbours. This is the same text npm writes, so the result is identical either way.

4. **`README.md`**, line 3: append this badge at the end of the existing badge line, after the "Built with the Claude Agent SDK" badge and separated from it by one space:
   `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)`
   This is a static badge, so the existing ban on `img.shields.io/github/license` badges stays as it is.

5. **`test/docs/docs.test.ts`**:
   - In the test `"README: sections in order, badges, screenshots, no developer content"`, add `"https://img.shields.io/badge/license-MIT-blue"` to the badge URL array. Below that loop, add `assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE");`. Keep the existing `!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/` assertion unchanged.
   - Add a new test right after `"package.json is named sdlcopilot"`:
     ```ts
     test("the repository has a LICENSE and declares it in package.json", () => {
       assert.ok(fs.existsSync(path.join(root, "LICENSE")), "LICENSE exists");
       assert.equal(JSON.parse(read("package.json")).license, "MIT");
       assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");
     });
     ```
     The test doesn't read the contents of `LICENSE`. This is on purpose: the reviewer asked not to check the license text, because it may change over time.
   - No other test changes are needed. The existing test `"relative links in Markdown point at existing files"` will also check that the badge's `](LICENSE)` link resolves.

## Verification
Run `npm test`. Each acceptance criterion is proved as follows:
- **License choice:** the owner picked MIT when asked during planning.
- **LICENSE file:** the new test checks that it exists. The full text, year and holder are checked by reviewing the diff, as the reviewer asked.
- **package.json / package-lock.json:** the new test checks that both have `license === "MIT"`. The lockfile is regenerated with `npm install --package-lock-only`.
- **README badge:** the extended README test checks the badge and its link to `LICENSE`, and the relative-links test checks that `LICENSE` resolves.
- **shields.io rule:** a static badge is used, and the old ban is kept and still passes.
- **`npm test` passes:** the check command runs it.

Also run `git diff --stat package-lock.json`. It should show one insertion and nothing else.

## Risks and open questions
- **Why the lockfile was hand-edited in the previous plan:** the build sandbox may have no network, and a plain `npm install` could fail there or re-resolve dependencies. This plan regenerates the lockfile with `npm install --package-lock-only --ignore-scripts --offline` instead. It falls back to adding the same single line by hand only if npm fails offline or changes unrelated entries.
- No test checks the `LICENSE` text, so the reviewer should check the full MIT text, the year (2026) and the holder (Yonatan Karp-Rudin) in the diff.

## Task list

1. **Add MIT LICENSE, package.json license, regenerate lockfile**: Changes 1–3: create the root LICENSE (standard MIT text, 'Copyright (c) 2026 Yonatan Karp-Rudin'); add "license": "MIT" to package.json; run `npm install --package-lock-only --ignore-scripts --offline` and confirm the only lockfile change is the root license line. If npm fails or changes other entries, revert and use the one-line hand-edit fallback. Check: `test -f LICENSE && node -e "const p=require('./package.json'),l=require('./package-lock.json');if(p.license!=='MIT'||l.packages[''].license!=='MIT')process.exit(1)"`
2. **README license badge and doc tests**: Changes 4–5: append the static MIT badge linking to LICENSE on README line 3. In test/docs/docs.test.ts, extend the README badge assertions and add the test 'the repository has a LICENSE and declares it in package.json', which checks that LICENSE exists and the package.json/lockfile license fields, but not the license text. Check: `npm test`

## Earlier versions

### Version 1: changes requested, 2026-12-18 08:59:36 UTC

Feedback: i wouldnt validate the text of the license - it might change over time

<details><summary>Plan text</summary>

## Goal
License SDLCopilot under MIT with Yonatan Karp-Rudin as copyright holder (the owner chose MIT and the holder name). Add a root `LICENSE`, set `"license": "MIT"` in `package.json` and `package-lock.json`, add a static license badge to the README, and add tests for all of it (issue #101).

## Changes

1. **`LICENSE`** (new, repo root). Use the standard MIT License text, word for word:
   ```
   MIT License

   Copyright (c) 2026 Yonatan Karp-Rudin

   Permission is hereby granted, free of charge, to any person obtaining a copy
   ... (the rest of the standard SPDX MIT text, both paragraphs, unchanged)
   ```
   Line 1 must be exactly `MIT License`, and line 3 exactly `Copyright (c) 2026 Yonatan Karp-Rudin`. End the file with a newline.

2. **`package.json`**: add `"license": "MIT",` right after the `"version": "0.1.0",` line. Change nothing else.

3. **`package-lock.json`**: npm records the root package's license in lockfile v3. Edit by hand (don't run `npm install`, because the sandbox has no network). In the `packages[""]` object, add `"license": "MIT",` right after `"version": "0.1.0",` (line 9), indented with 6 spaces like its neighbours. Don't touch the top-level fields or any dependency entries.

4. **`README.md`**, line 3: append this badge at the end of the existing badge line, after the "Built with the Claude Agent SDK" badge and separated from it by one space:
   `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)`
   This is a static badge, so the existing ban on `img.shields.io/github/license` badges stays as it is.

5. **`test/docs/docs.test.ts`**:
   - In the test `"README: sections in order, badges, screenshots, no developer content"`, add `"https://img.shields.io/badge/license-MIT-blue"` to the badge URL array. Below that loop, add `assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE");`. Keep the existing `!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/` assertion unchanged.
   - Add a new test right after `"package.json is named sdlcopilot"`:
     ```ts
     test("the repository is MIT-licensed", () => {
       assert.ok(fs.existsSync(path.join(root, "LICENSE")), "LICENSE exists");
       const license = read("LICENSE");
       assert.equal(license.split("\n")[0], "MIT License");
       assert.ok(license.includes("Copyright (c) 2026 Yonatan Karp-Rudin"));
       assert.ok(license.includes("Permission is hereby granted, free of charge"));
       assert.equal(JSON.parse(read("package.json")).license, "MIT");
       assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");
     });
     ```
   - No other test changes are needed. The existing test `"relative links in Markdown point at existing files"` will also check that the badge's `](LICENSE)` link resolves.

## Verification
Run `npm test`. Each acceptance criterion is proved as follows:
- **License choice:** the owner picked MIT when asked during planning.
- **LICENSE file:** the new test `"the repository is MIT-licensed"` checks that it exists, has the full MIT text, and has the year and holder.
- **package.json / package-lock.json:** the same test checks that both have `license === "MIT"`.
- **README badge:** the extended README test checks the badge and its link to `LICENSE`, and the relative-links test checks that `LICENSE` resolves.
- **shields.io rule:** a static badge is used, and the old ban is kept and still passes.
- **`npm test` passes:** the check command runs it.

## Risks and open questions
- `package-lock.json` is edited by hand instead of regenerated. That matches what `npm install` would write for the root entry (`license` after `version`), but a later `npm install` may reformat it.
- The year is 2026 (today's date). The holder is "Yonatan Karp-Rudin", as the owner chose.

</details>

### Version 2: changes requested, 2026-12-18 09:01:24 UTC

Feedback: why is package-lock.json genrated by hand?

<details><summary>Plan text</summary>

## Goal
License SDLCopilot under MIT with Yonatan Karp-Rudin as copyright holder (the owner chose MIT and the holder name). Add a root `LICENSE`, set `"license": "MIT"` in `package.json` and `package-lock.json`, add a static license badge to the README, and add tests (issue #101). The tests check that `LICENSE` exists, not what it says.

## Changes

1. **`LICENSE`** (new, repo root). Use the standard MIT License text, word for word:
   ```
   MIT License

   Copyright (c) 2026 Yonatan Karp-Rudin

   Permission is hereby granted, free of charge, to any person obtaining a copy
   ... (the rest of the standard SPDX MIT text, both paragraphs, unchanged)
   ```
   End the file with a newline. No test reads this text, so the year or holder can change later without breaking anything.

2. **`package.json`**: add `"license": "MIT",` right after the `"version": "0.1.0",` line. Change nothing else.

3. **`package-lock.json`**: npm records the root package's license in lockfile v3. Edit by hand (don't run `npm install`, because the sandbox has no network). In the `packages[""]` object, add `"license": "MIT",` right after `"version": "0.1.0",` (line 9), indented with 6 spaces like its neighbours. Don't touch the top-level fields or any dependency entries.

4. **`README.md`**, line 3: append this badge at the end of the existing badge line, after the "Built with the Claude Agent SDK" badge and separated from it by one space:
   `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)`
   This is a static badge, so the existing ban on `img.shields.io/github/license` badges stays as it is.

5. **`test/docs/docs.test.ts`**:
   - In the test `"README: sections in order, badges, screenshots, no developer content"`, add `"https://img.shields.io/badge/license-MIT-blue"` to the badge URL array. Below that loop, add `assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE");`. Keep the existing `!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/` assertion unchanged.
   - Add a new test right after `"package.json is named sdlcopilot"`:
     ```ts
     test("the repository has a LICENSE and declares it in package.json", () => {
       assert.ok(fs.existsSync(path.join(root, "LICENSE")), "LICENSE exists");
       assert.equal(JSON.parse(read("package.json")).license, "MIT");
       assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");
     });
     ```
     The test doesn't read the contents of `LICENSE`. This is on purpose: the reviewer asked not to check the license text, because it may change over time.
   - No other test changes are needed. The existing test `"relative links in Markdown point at existing files"` will also check that the badge's `](LICENSE)` link resolves.

## Verification
Run `npm test`. Each acceptance criterion is proved as follows:
- **License choice:** the owner picked MIT when asked during planning.
- **LICENSE file:** the new test checks that it exists. The full text, year and holder are checked by reviewing the diff, not by a test, as the reviewer asked.
- **package.json / package-lock.json:** the new test checks that both have `license === "MIT"`.
- **README badge:** the extended README test checks the badge and its link to `LICENSE`, and the relative-links test checks that `LICENSE` resolves.
- **shields.io rule:** a static badge is used, and the old ban is kept and still passes.
- **`npm test` passes:** the check command runs it.

## Risks and open questions
- `package-lock.json` is edited by hand instead of regenerated. That matches what `npm install` would write for the root entry (`license` after `version`), but a later `npm install` may reformat it.
- No test checks the `LICENSE` text, so the reviewer should check the full MIT text, the year (2026) and the holder (Yonatan Karp-Rudin) in the diff.

</details>

