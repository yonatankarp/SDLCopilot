# Review: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxn6h0kc-300c` |
| Rounds | 1 |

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
