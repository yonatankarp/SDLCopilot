# Plan: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxn6h0kc-300c` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
License SDLCopilot under MIT. Add a root `LICENSE`, declare `"license": "MIT"` in `package.json` and in the lockfile's root entry, and add a static MIT badge to the README that links to `LICENSE`. Add docs tests that guard all of these.

## Changes
1. **`LICENSE`** (new file, repo root). The standard MIT text, unmodified, ending with a trailing newline:
   ```
   MIT License

   Copyright (c) 2026 Yonatan Karp-Rudin

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.
   ```
2. **`package.json`**: add `"license": "MIT",` on a new line right after `"private": true,`. Change nothing else.
3. **`package-lock.json`**: edit by hand. Don't run `npm install`: the sandbox has no network, and a reinstall could change other entries. In `packages[""]`, add `"license": "MIT",` right after `"version": "0.1.0",` (the position where npm writes it), keeping the 6-space indentation. Leave the top-level fields and every dependency entry unchanged.
4. **`README.md`**, line 3 (the badge line): append one space and then `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)` to the end of the line. The four existing badges stay as they are and in the same order. Nothing else in the README changes.
5. **`test/docs/docs.test.ts`**:
   - In the existing test `"README: sections in order, badges, screenshots, no developer content"`:
     - Add `"https://img.shields.io/badge/license-MIT-blue"` as the fifth entry of the badge URL array.
     - After that loop, add `assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE");`.
     - Add an order check: `const badgeLine = lines[2]; const idx = [<the five URLs in order>].map((u) => badgeLine.indexOf(u)); assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), "badges on one line, license last");`. To avoid writing the URLs twice, hoist the five URLs into a `const badges = [...]` array and use it in both the existing loop and this check.
     - Keep the dynamic-badge ban line `assert.ok(!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/.test(readme));` exactly as it is.
   - Add a new test `"LICENSE is MIT and package metadata declares it"`, placed after `"package.json is named sdlcopilot"`:
     - `const license = read("LICENSE");` (throws, and so fails the test, if the file is missing)
     - `assert.ok(license.trim().length > 0);`
     - `assert.equal(license.split("\n")[0], "MIT License");`
     - `assert.ok(license.includes("Copyright (c) 2026 Yonatan Karp-Rudin"));`
     - `assert.ok(license.includes("Permission is hereby granted, free of charge"));` and `assert.ok(license.includes("THE SOFTWARE IS PROVIDED \"AS IS\""));`
     - `const pkg = JSON.parse(read("package.json")); assert.equal(pkg.license, "MIT"); assert.equal(pkg.private, true);`
     - `assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");`

The existing test `"relative links in Markdown point at existing files"` also checks the new `](LICENSE)` link, so it passes only once `LICENSE` exists.

## Verification
- `npx tsc && npm test` (CI runs both: `.github/workflows/test.yml`).
- AC1: the new test `LICENSE is MIT and package metadata declares it` (first line, copyright line, MIT body phrases). Also check by eye that the text matches the standard MIT text above.
- AC2: the same test (`pkg.license === "MIT"`, `pkg.private === true`).
- AC3: the same test (lockfile root `license`). Also check that `git diff package-lock.json` shows exactly one added line.
- AC4: the README test (badge URL in the list, exact link markdown to `LICENSE`, order check on line 3) plus the relative-links test.
- AC5: the dynamic-badge ban line is unchanged and still passes.
- AC6: each guard maps to a failing assertion: removing the badge breaks the URL and link asserts; deleting `LICENSE` makes `read` throw and breaks the relative-links test; emptying it breaks the trim and first-line asserts; removing or changing the `license` field breaks `pkg.license`.
- AC7: `npm test` passes in full.

## Risks and open questions
- The lockfile is edited by hand on purpose, since we can't regenerate it offline. A later `npm install` keeps the field in the same place, so the edit won't cause churn.
- The badge uses a relative link `LICENSE`. GitHub resolves it to the blob view, which is the intended behavior.

## Task list

1. **Add MIT LICENSE and declare it in package metadata**: Changes 1–3 plus the new test 'LICENSE is MIT and package metadata declares it' from Change 5: create the root LICENSE, add "license": "MIT" to package.json and to package-lock.json packages[""]. (AC1, AC2, AC3, AC6, AC7) Check: `npx tsc && npm test`
2. **Add static MIT badge to README with tests**: Change 4 and the README-test edits from Change 5: append the static license badge linking to LICENSE on the badge line; hoist the badge URLs into a `badges` array, add the license URL, the exact link assertion and the order check; leave the dynamic-badge ban unchanged. (AC4, AC5, AC6, AC7) Check: `npx tsc && npm test`

## Plan check: passed, approved without you

Yes, the plan can be built as written. Every file, test and position it relies on exists and works the way it assumes: README line 3 holds the badge line, the README test uses a badge URL loop plus the dynamic-badge ban, the root lockfile entry has `version` at 6-space indentation, and tsconfig is strict without noUncheckedIndexedAccess, so `lines[2]` and `idx[i - 1]` type-check. Each criterion has an assertion that would fail without the change, and `npx tsc && npm test` matches what CI runs.

- ✓ **AC1**: Step 1 adds the standard MIT text, with the first line "MIT License" and the 2026 copyright line. The new test 'LICENSE is MIT and package metadata declares it' checks the first line, the copyright line and the permission and disclaimer phrases. A by-eye comparison confirms the text is unmodified.
- ✓ **AC2**: Step 2 adds "license": "MIT" after "private": true in package.json. The new test asserts pkg.license === "MIT" and pkg.private === true.
- ✓ **AC3**: Step 3 hand-adds "license": "MIT" to packages[""] after "version". The new test asserts the lockfile's root license, and `git diff package-lock.json` must show exactly one added line.
- ✓ **AC4**: Step 4 appends `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)` to README line 3. The README test gains: the URL as a fifth entry in the hoisted badges array, an exact-markdown assertion for the link, and an order check on lines[2] so the license badge comes last. The relative-links test also resolves the new LICENSE link.
- ✓ **AC5**: The ban regex line stays exactly as it is. `img.shields.io/badge/license-MIT-blue` doesn't match `img.shields.io/(npm|github/license|codecov|coveralls)`, so the check still passes.
- ✓ **AC6**: Each change maps to a failing assertion. Removing the badge breaks the URL, link and order asserts. Deleting LICENSE makes read() throw and fails the relative-links test. Emptying it fails the trim and first-line asserts. Removing or changing the license field fails pkg.license.
- ✓ **AC7**: The verification runs `npx tsc && npm test`, which matches CI (.github/workflows/test.yml runs `npx tsc` and then `npm test`, and the test script is `node --test "test/**/*.test.ts"`).
