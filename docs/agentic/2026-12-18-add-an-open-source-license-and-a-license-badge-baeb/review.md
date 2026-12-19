# Review: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxsr9qw2-baeb` |
| Rounds | 1 |

## Round 1: passed

2026-12-18 09:03:39 UTC · strong (high), opus

The change does what the issue and plan ask, and I found no problems. It adds a root MIT LICENSE (2026, Yonatan Karp-Rudin), sets "license": "MIT" in package.json and in the root package of package-lock.json, and adds a static license badge to the README that links to LICENSE. It also adds tests for these. The only difference from the plan is that the new test sits just before "package.json is named sdlcopilot" instead of just after it, which doesn't affect anything.

### Acceptance criteria

- ✓ **AC1**: The plan records that the owner chose MIT during planning. LICENSE, package.json and the README badge all say MIT.
- ✓ **AC2**: The new root LICENSE file has the full standard MIT text, word for word, with 'Copyright (c) 2026 Yonatan Karp-Rudin'. It ends after 'SOFTWARE.' with no extra blank line.
- ✓ **AC3**: package.json has "license": "MIT" right after "version". In package-lock.json, packages[""] has one added "license": "MIT" line, indented with 6 spaces, and nothing else changed.
- ✓ **AC4**: README.md line 3 ends with [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE), after the existing badges.
- ✓ **AC5**: The badge is static, and the !/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/ assertion is unchanged. test/docs/docs.test.ts adds the badge URL to the badge list and asserts the full badge markdown linking to LICENSE. A new test asserts that LICENSE exists.
- ✓ **AC6**: The agreed checks (npm test) pass.

### Planned tests

- ✓ **README test: add https://img.shields.io/badge/license-MIT-blue to the badge URL array**: test/docs/docs.test.ts, in "README: sections in order, badges, screenshots, no developer content", the badge URL list.
- ✓ **README test: assert the license badge links to LICENSE**: test/docs/docs.test.ts line 71: assert.ok(readme.includes("[![License: MIT](...)](LICENSE)"), "license badge links to LICENSE"). The shields.io ban below it is unchanged.
- ✓ **New test "the repository has a LICENSE and declares it in package.json"**: test/docs/docs.test.ts lines 48-52. Its body is exactly what the plan gives: LICENSE exists, package.json license is MIT, and the package-lock packages[""] license is MIT. It is placed just before "package.json is named sdlcopilot" instead of after it, which makes no difference.

No findings.
