# Spec: Add an open-source LICENSE and a license badge

| | |
|---|---|
| Ticket | `t-mxn6h0kc-300c` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
SDLCopilot is public, but it has no license. Engineers who look at it as a reference for agentic SDLC patterns (spec and plan gates, worktree isolation, sandboxed checks, PR babysitting, evals) therefore have no legal right to use, fork or adapt it, and many companies won't let their engineers read unlicensed code at all. Adding a clear open-source license, and showing it in the README, makes the project usable as the reference it is meant to be.

## Requirements
R1. The project is licensed under the MIT License, as the owner decided (issue #101 left the choice between MIT and Apache-2.0 open).

R2. The repository root has a `LICENSE` file with the standard, unmodified MIT License text and the copyright line `Copyright (c) 2026 Yonatan Karp-Rudin`. The year is the single year 2026, not a range, because work on the project began in 2026.

R3. The project's package manifest declares the license as the SPDX identifier `MIT`.

R4. The lockfile's entry for the root project also records `"license": "MIT"`, so it matches the manifest. Only that root entry changes. Entries for dependencies, versions and other metadata stay as they are. The project stays marked private (unpublished to npm).

R5. The README shows a license badge on the same line as the existing badges, after them (test status, Node 24+, platforms, built with Claude Agent SDK). The badge:
- is a static shields.io badge: `https://img.shields.io/badge/license-MIT-blue`
- has meaningful alt text that names the license (for example "License: MIT")
- links to the repository's `LICENSE` file through a relative link (`LICENSE`).

R6. The existing README rule that bans dynamic shields.io badges (npm, github/license, codecov, coveralls) stays exactly as it is. The static license badge must not trip it.

R7. The docs test suite gains assertions that fail if any of these happen:
- the README loses the static MIT license badge URL
- the README loses the badge's link to `LICENSE`
- the root `LICENSE` file is missing or empty
- `LICENSE` stops being the MIT License (it must contain "MIT License") or loses the `Copyright (c) 2026 Yonatan Karp-Rudin` line
- the manifest's `license` field is not `MIT`.

R8. Nothing else in the README changes: section order, other badges, screenshots, and the rule against developer content such as mentions of `npm test` all stay the same.

R9. The full test suite (`npm test`) passes.

## Acceptance criteria
AC1. Given a checkout of the change, when you open `LICENSE` at the repo root, then its first line is "MIT License", it contains `Copyright (c) 2026 Yonatan Karp-Rudin`, and the rest is the standard MIT permission and warranty-disclaimer text, unchanged.

AC2. Given the package manifest, when you read its `license` field, then it is exactly `"MIT"`, and `private` is still `true`.

AC3. Given the lockfile, when you read the root project entry, then it contains `"license": "MIT"`. A diff of the lockfile shows no other changes.

AC4. Given the README, when you read the badge line under the title, then the last badge is `https://img.shields.io/badge/license-MIT-blue`, its alt text names the MIT license, and it is wrapped in a link to `LICENSE`. The four existing badges are still present, unchanged and in their original order.

AC5. Given the README, when the existing dynamic-badge ban check runs, then it still matches `npm`, `github/license`, `codecov` and `coveralls` and still passes.

AC6. Given the new docs assertions, when the license badge is removed from the README, or `LICENSE` is deleted or emptied, or the manifest's `license` field is removed or changed, then `npm test` fails.

AC7. Given the complete change, when `npm test` runs, then every test passes.

## Non-goals
- Apache-2.0, dual licensing, or a `NOTICE` file.
- License headers in source files.
- Licensing the sample repositories under `evals/tasks/*/repo` (their `package.json` files stay untouched).
- Publishing to npm or removing the `private` flag.
- Contributor agreements (CLA/DCO), `CONTRIBUTING.md`, or a third-party license audit of dependencies.
- Allowing dynamic shields.io badges.

## Open questions
None
