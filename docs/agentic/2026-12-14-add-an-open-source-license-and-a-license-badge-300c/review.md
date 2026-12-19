# Review: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxn6h0kc-300c` |
| Rounds | 3 |

## Round 1: passed

2026-12-14 11:24:27 UTC · strong (high), opus

The change does what the spec and plan ask. It adds a standard MIT `LICENSE` with the 2026 copyright line, puts `"license": "MIT"` in `package.json` and in the lockfile's root entry (one added line, `private` unchanged), appends a static MIT badge linked to `LICENSE` to the README badge line, and adds the docs assertions the plan names. The dynamic-badge ban regex is unchanged, and nothing else in the README changes.

### Acceptance criteria

- ✓ **AC1**: New `LICENSE` at the repo root: the first line is "MIT License", followed by `Copyright (c) 2026 Yonatan Karp-Rudin` and the standard MIT permission and disclaimer text, matching the plan word for word. It ends with a single trailing newline; the only blank lines are 2, 4, 11 and 14. Guarded by the test "LICENSE is MIT and package metadata declares it".
- ✓ **AC2**: `package.json` gets `"license": "MIT",` right after `"private": true,`, which is kept. The new test asserts `pkg.license === "MIT"` and `pkg.private === true`.
- ✓ **AC3**: The `package-lock.json` diff is one added line, `"license": "MIT",`, after `"version": "0.1.0"` in `packages[""]`, with 6-space indentation. The new test asserts `packages[""].license === "MIT"`.
- ✓ **AC4**: `README.md` line 3: `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)` is appended after the four existing badges, which are unchanged. The README test checks the badge URL list, the exact link markdown, and the badge order on `lines[2]`.
- ✓ **AC5**: `docs.test.ts` line 83 keeps the regex `img\.shields\.io\/(npm|github\/license|codecov|coveralls)` unchanged. `badge/license-MIT-blue` doesn't match it, because the license badge path starts with `badge/`, not `github/license`.
- ✓ **AC6**: Removing the badge fails the URL loop, the link assert and the order check. Deleting `LICENSE` makes `read` throw and also breaks the relative-links test. Emptying it fails the trim and first-line asserts. Removing or changing the manifest `license` fails `assert.equal(pkg.license, "MIT")`.
- ✓ **AC7**: The agreed checks (`npx tsc && npm test`) are reported as passing. Reading the code, every new assertion holds against the changed files.

### Planned tests

- ✓ **README test: license badge URL added as fifth entry of the hoisted `badges` array**: `test/docs/docs.test.ts` lines 71–78: `const badges = [...]` has five URLs and is used in the loop.
- ✓ **README test: exact license badge link markdown assertion**: `test/docs/docs.test.ts` line 79, with the message "license badge links to LICENSE".
- ✓ **README test: badge order check on line 3**: `test/docs/docs.test.ts` lines 80–82: the indexOf of each URL in `lines[2]` must be present and increasing ("badges on one line, license last").
- ✓ **README test: dynamic-badge ban line kept unchanged**: `test/docs/docs.test.ts` line 83 is identical to the original.
- ✓ **New test "LICENSE is MIT and package metadata declares it" after "package.json is named sdlcopilot"**: `test/docs/docs.test.ts` lines 52–63, placed right after the package.json test. It contains every assertion the plan lists: read LICENSE, non-empty after trim, first line, copyright line, both MIT body phrases, `pkg.license`, `pkg.private`, and the lockfile root `license`.

No findings.

## Round 1: 1 blocking, sent back to the build

2026-12-18 22:26:29 UTC · strong (high), opus

Most of the license work was already on the branch before this diff: LICENSE, the README badge, the lockfile entry and `"license": "MIT"` on package.json line 4. The diff adds the docs tests the plan asked for, and they match it. The one bug is in package.json: the diff adds a second `"license": "MIT"` key, so the manifest now declares the same key twice. That needs fixing before this counts as done.

### Acceptance criteria

- ✓ **AC1**: LICENSE at the repo root (already there before this diff): line 1 is 'MIT License', line 3 is 'Copyright (c) 2026 Yonatan Karp-Rudin', and the permission and warranty text matches the plan's standard MIT text word for word, with a trailing newline. The new test 'LICENSE is MIT and package metadata declares it' checks it.
- ✓ **AC2**: package.json gives `license` as "MIT" and `private` stays true, which the new test checks. But the key now appears twice (lines 4 and 6); see the blocking finding.
- ✓ **AC3**: package-lock.json `packages[""]` line 10 has `"license": "MIT"` right after version. The lockfile is not in this diff, so this change does not touch it. The new test checks the root entry's license.
- ✓ **AC4**: README.md line 3 ends with `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)`, after the four existing badges in their original order. The README test checks the URLs, the exact link markdown and the order (`badgeLine`/`idx`).
- ✓ **AC5**: docs.test.ts line 100: the dynamic-badge ban regex `/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/` is unchanged, and `badge/license-MIT-blue` does not match it.
- ✓ **AC6**: Removing the badge breaks the URL loop, the link assert and the order check. Deleting LICENSE makes `read("LICENSE")` throw and breaks the relative-links test. Emptying it breaks the trim and first-line asserts. Changing or removing the license field breaks `pkg.license`. Because the key is now duplicated, deleting only one of the two lines would pass; see the blocking finding.
- ✓ **AC7**: `npx tsc && npm test` reported as passing.

### Planned tests

- ✓ **README test: license URL as fifth badge entry, badges hoisted into const array**: docs.test.ts lines 88-95: `const badges = [...]` has five URLs with license last, used in the `for (const url of badges)` loop.
- ✓ **README test: assert license badge links to LICENSE**: docs.test.ts line 96: exact markdown `[![License: MIT](...)](LICENSE)` with the message 'license badge links to LICENSE'.
- ✓ **README test: badge order check on line 3**: docs.test.ts lines 97-99: `badgeLine = lines[2]`, `idx = badges.map(...)`, strictly-increasing check with the message 'badges on one line, license last'.
- ✓ **README test: dynamic-badge ban line unchanged**: docs.test.ts line 100 is unchanged.
- ✓ **New test "LICENSE is MIT and package metadata declares it" after "package.json is named sdlcopilot"**: docs.test.ts lines 69-80, right after line 65's test. It has every assertion the plan lists: read LICENSE, trim length, first line, copyright, both body phrases, pkg.license, pkg.private, lockfile root license.

### Blocking

- **Duplicate "license" key added to package.json** (`package.json`): package.json already had `"license": "MIT",` on line 4, before `"private": true`. The diff adds a second copy after `"private": true` (line 6), so the manifest now has the same key twice. `JSON.parse` keeps the last value, so the tests pass. But duplicate keys are a defect: RFC 8259 says object keys SHOULD be unique, and linters and other JSON tools flag or reject them. It also goes against plan step 2 ('Change nothing else') and spec R3, which want a single license declaration. It weakens the AC6 guard too: deleting one of the two lines leaves `pkg.license === "MIT"`, so that removal goes unnoticed. Fix: delete the added line 6 and keep the existing one. If the field must sit right after `private`, as the plan says, move it there rather than duplicating it.

### Suggestions

- **Older license test now duplicates the new one** (`test/docs/docs.test.ts`): The existing test "the repository has a LICENSE and declares it in package.json" (lines 59-63) checks that LICENSE exists, that `pkg.license` is MIT and that the lockfile root license is MIT. The new test "LICENSE is MIT and package metadata declares it" checks all of that and more. You could remove the older test or merge the two. This is optional.

## Round 2: passed

2026-12-18 22:28:20 UTC · strong (high), opus

The change does what the spec and plan ask. The checkout has a standard MIT `LICENSE` with the 2026 copyright line, `"license": "MIT"` in `package.json` and in the lockfile's root entry, and a static MIT badge last on the README badge line, linked to `LICENSE`. The diff adds the docs tests the plan names: the new LICENSE/metadata test, a shared `badges` array, and a badge order check. The dynamic-badge ban is unchanged. The diff only touches the test file, so the LICENSE, manifest, lockfile and README edits came in earlier on the branch. I checked them in the working tree, not in this diff.

### Acceptance criteria

- ✓ **AC1**: `LICENSE` at the repo root: line 1 is "MIT License", line 3 is "Copyright (c) 2026 Yonatan Karp-Rudin", and the permission and disclaimer text matches the plan's standard MIT text word for word, ending with a newline. The new test "LICENSE is MIT and package metadata declares it" checks this.
- ✓ **AC2**: `package.json` line 4 is `"license": "MIT"` and line 5 is `"private": true`. The new test checks both `pkg.license === "MIT"` and `pkg.private === true`.
- ✓ **AC3**: In `package-lock.json`, `packages[""]` has `"license": "MIT"` right after `"version": "0.1.0"` with 6-space indentation, and the top-level fields look unchanged. The new test checks the root entry. I couldn't run git, so I didn't confirm that the lockfile diff is exactly one line.
- ✓ **AC4**: README line 3 ends with `[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)` after the four existing badges, in their original order. The README test checks the five URLs in the `badges` array, the exact link markdown, and their order on `lines[2]`.
- ✓ **AC5**: The line `assert.ok(!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/.test(readme));` is unchanged in docs.test.ts, and the static `badge/license-MIT-blue` path doesn't match it.
- ✓ **AC6**: Removing the badge fails the URL loop, the link assertion and the order check. Deleting LICENSE makes `read("LICENSE")` throw and breaks the relative-links test. Emptying it fails the `trim().length > 0` and first-line asserts. Removing or changing the manifest's `license` fails `assert.equal(pkg.license, "MIT")`.
- ✓ **AC7**: The agreed checks `npx tsc && npm test` pass. Nothing in the new assertions conflicts with the files in the checkout.

### Planned tests

- ✓ **README test: license badge URL as fifth entry of the badge array (hoisted to const badges)**: docs.test.ts README test: `const badges = [...]` lists five URLs, the last being `https://img.shields.io/badge/license-MIT-blue`, and the existing loop now iterates over `badges`.
- ✓ **README test: license badge links to LICENSE assertion**: `assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE")`
- ✓ **README test: badge order check on line 3**: `const badgeLine = lines[2]; const idx = badges.map(...); assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), "badges on one line, license last")`
- ✓ **README test: dynamic-badge ban line kept unchanged**: The ban regex line is identical to the original.
- ✓ **New test "LICENSE is MIT and package metadata declares it" after "package.json is named sdlcopilot"**: docs.test.ts lines 69-80 sit right after the package.json name test. They include every assertion the plan lists: read LICENSE, trim length, first line, copyright line, the two MIT body phrases, pkg.license, pkg.private, and the lockfile root license.

### Suggestions

- **Older license test now duplicates the new one** (`test/docs/docs.test.ts`): The test "the repository has a LICENSE and declares it in package.json" (lines 59-63) checks that LICENSE exists, that pkg.license is MIT and that the lockfile root license is MIT. The new "LICENSE is MIT and package metadata declares it" covers all of that and more. Merging the two, or removing the older one, would leave one place to maintain. It does no harm as it is.
- **`license` sits before `private`, not after it as the plan said** (`package.json`): Plan step 2 says to add `"license": "MIT",` right after `"private": true,`. In the checkout it is on line 4, before `private` on line 5. The spec doesn't set a key order and `private` is still `true`, so nothing is broken. It is a small, harmless departure from the plan, and this diff doesn't touch it.
