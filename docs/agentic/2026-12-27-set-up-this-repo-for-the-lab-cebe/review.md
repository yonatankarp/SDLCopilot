# Review: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my65x0dp-cebe` |
| Rounds | 1 |

## Round 1: passed

2026-12-27 18:14:50 UTC · strong (high), opus

The change does what the spec and plan ask. It swaps only the bullet list under "CI steps the check leaves out:" in the "Checks for the lab" section of CLAUDE.md for the plan's exact text. The new list now names the nightly/manual `macos-15-intel` runner and each job's triggers, which match `test.yml`, `evals.yml` and `dependabot.yml`. The command, timing, needs and regenerate list are unchanged and still correct against package.json and the workflows.

### Acceptance criteria

- ✓ **AC1**: The command is unchanged from the version that passed on 2026-12-27, and the agreed check (the same string) passes on this ticket's code.
- ✓ **AC2**: The code block at CLAUDE.md line 60 is character for character the agreed check command.
- ✓ **AC3**: `find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts` leaves out only the two sandbox files. The flags `--import ./test/tmp.ts --test --test-timeout=300000` match package.json's `test` script (line 19).
- ✓ **AC4**: The command sets only the GIT_CONFIG_COUNT/KEY_n/VALUE_n environment variables. It runs no `git config` and sets no REQUIRE_SANDBOX. Only test/sandbox.ts reads REQUIRE_SANDBOX.
- ✓ **AC5**: Kept bullets at lines 63-65: "about 3 minutes on macOS"; "Node 24 or newer, npm and git" (engines `>=24`); dependencies from package-lock.json; "No network hosts and no caches"; "The repo has no lint step".
- ✓ **AC6**: Kept regenerate list at lines 70-73: package-lock.json → npm install; docs/images/*.png → npm run screenshots (Chromium); docs/images/demo.gif → npm run demo (ffmpeg with ffprobe).
- ✓ **AC7**: Line 76 names the test job on ubuntu-24.04 (pull requests, pushes to main, nightly, manual), windows-latest (nightly, manual) and macos-15-intel (nightly, manual), matching test.yml's matrix expression. Line 77 covers the sandbox setup steps. Lines 78-79 cover audit and e2e, each with its triggers. Line 80 covers the nightly report (schedule only, matching its `if`), the evals reminder and Dependabot auto-merge. That accounts for every job: test, audit, e2e and nightly-report in test.yml, reminder in evals.yml and auto-merge in dependabot.yml.
- ✓ **AC8**: The diff touches only CLAUDE.md, lines 76-80, inside the "CI steps the check leaves out:" list of the "Checks for the lab" section.
- ✓ **AC9**: The handoff isn't in the diff. The plan's Verification commits to a "Needs you" section saying nothing is needed (no VERIFY_ALLOWED_DOMAINS host, no tool to install). That is accurate: the check needs no network and only npm-installed dependencies.

No findings.
