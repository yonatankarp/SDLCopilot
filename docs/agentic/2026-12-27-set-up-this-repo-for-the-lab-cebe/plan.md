# Plan: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my65x0dp-cebe` |
| State | approved |
| Checks | `npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)` |
| Versions | 1 |

## Plan

## Goal
Keep the "Checks for the lab" section of `CLAUDE.md` correct against today's CI. It already has the right check command, timing, needs and regenerate list. The one gap is that its left-out list doesn't name the `test` job's nightly/manual `macos-15-intel` runner or each job's triggers. Fix that list and change nothing else.

## Changes
1. `CLAUDE.md`, section "## Checks for the lab": replace only the bullet list under the line `CI steps the check leaves out:` (the five bullets ending with "...and they check no code."). Use exactly this text:

```
CI steps the check leaves out:
- The `test` job (`npx tsc`, then `npm test` with `REQUIRE_SANDBOX=1`) on `ubuntu-24.04` (pull requests, pushes to `main`, nightly, manual) and on `windows-latest` (nightly, manual) runs on another OS. On `macos-15-intel` (nightly, manual) the OS is the same, but that run also covers `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`, which the check leaves out (see above).
- Sandbox setup on the CI runners (`apt-get`, `sysctl`, the `bwrap` probe, the Windows `windows-install`) needs root or another OS.
- The `audit` job (`node ci/audit.ts`; pull requests, pushes, nightly, manual) checks the advisory database, not the code: a new advisory would fail every ticket. On pull requests it also fetches the base branch from GitHub.
- The `e2e` job (`npm run e2e`; pull requests, pushes, nightly, manual) needs Chromium and system packages installed outside the sandbox, and it starts the real sandbox.
- The nightly report (`test.yml`, nightly), the evals reminder (`evals.yml`, pull requests) and Dependabot auto-merge (`dependabot.yml`, Dependabot pull requests) need a GitHub token and GitHub events, and they check no code.
```

Leave everything else alone:
- the code block with the command;
- the bullets "It runs CI's type-check…", "Time: about 3 minutes on macOS.", "Needs: …", "Git identity: …", "Left out: …" and "`REQUIRE_SANDBOX` is not set…";
- the "Regenerate these after a change" list;
- every other section.

No other file changes.

## Verification
- AC1, AC2: the lab runs `checkCommand` after the build. It is the same string as the command in the section's code block, and it must exit 0 with 0 failed and 0 cancelled tests. It already passed on 2026-12-27 (706/706).
- AC3: read the command. `find test -name '*.test.ts'` leaves out only the two sandbox test files, and the flags `--import ./test/tmp.ts --test --test-timeout=300000` match `package.json`'s `test` script.
- AC4: the command sets only `GIT_CONFIG_*` environment variables, sets no `REQUIRE_SANDBOX` and runs no `git config`. Running `git config --global --get user.name` before and after gives the same result.
- AC5, AC6: the kept bullets (Time, Needs, "no lint step") and the kept regenerate list.
- AC7: the new left-out list names test on ubuntu-24.04, macos-15-intel and windows-latest with their triggers, plus sandbox setup, audit, e2e, nightly report, evals reminder and Dependabot auto-merge. That covers every job in `test.yml` (test, audit, e2e, nightly-report), `evals.yml` (reminder) and `dependabot.yml` (auto-merge).
- AC8: `git diff main -- . ':!CLAUDE.md'` is empty, and `git diff main -- CLAUDE.md` only touches lines under "CI steps the check leaves out:".
- AC9: the handoff's "Needs you" says nothing is needed: no host to add to VERIFY_ALLOWED_DOMAINS and no tool to install. Dependencies are installed by the lab from `package-lock.json`.

## Risks and open questions
- The test suite's timing can drift. "About 3 minutes on macOS" matches the 134 s run and the spec's 2–3 minutes, so it stays.

## Decided without you
- macOS runner wording: it is the same OS as the check, so I described it as covering the two left-out sandbox test files rather than as "another OS".
- I merged the nightly report, evals reminder and Dependabot bullets into one bullet with each workflow and trigger named, as the existing text already grouped them.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner; checks here run on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner; checks here run on macOS
- `npm test: test/core/sandbox.test.ts and test/features/checks/sandbox.test.ts` (test.yml / test (macos-15-intel); nightly, manual): other, they start the real sandbox runtime, and macOS can't start a sandbox inside the check's sandbox
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, checks the advisory database, not the code; on pull requests it runs git fetch from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, needs Chromium and system packages installed outside the sandbox, and starts the real sandbox nested
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, uses GH_TOKEN and GitHub's API; checks no code
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status; checks no code
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT on Dependabot PRs; checks no code

## Visual check

Skipped: The ticket changes only CLAUDE.md, no UI.

## Task list

1. **Update the CI left-out list in CLAUDE.md**: Change 1: replace the bullets under 'CI steps the check leaves out:' in CLAUDE.md's 'Checks for the lab' section with the exact text in the plan, naming the macos-15-intel runner and each job's triggers. Nothing else changes. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9) Check: `npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)`

## Plan check: handed to you

The plan can mostly be built as is. Its new left-out list matches `test.yml`, `evals.yml` and `dependabot.yml`, including the `macos-15-intel` runner and each job's triggers. The check command matches `package.json`'s `test` script and leaves out exactly the two sandbox test files. One existing bullet the plan keeps unchanged is wrong about which file reads `REQUIRE_SANDBOX`, and R7 asks for that to be fixed.

- ✓ **AC1**: The command doesn't change, and the lab runs it as the check after the build. It needs exit 0 with 0 failed and 0 cancelled tests. It passed on 2026-12-27 (706 tests).
- ✓ **AC2**: The code block at CLAUDE.md line 60 is kept, and it is character for character the same as the proposed check command.
- ✓ **AC3**: Reading the command: `find test -name '*.test.ts'` with `! -path` leaves out only the two sandbox test files. The flags `--import ./test/tmp.ts --test --test-timeout=300000` match `package.json`'s `test` script (line 19), and `test/tmp.ts` exists.
- ✓ **AC4**: The command sets only `GIT_CONFIG_COUNT`/`KEY_n`/`VALUE_n`, runs no `git config` and sets no `REQUIRE_SANDBOX`. The plan's AC4 check compares `git config --global --get user.name` before and after the run.
- ✓ **AC5**: The kept bullets already say: about 3 minutes on macOS; Node 24 or newer (matches `engines` `>=24`), npm and git; dependencies from `package-lock.json`; no network hosts and no caches; no lint step.
- ✓ **AC6**: The kept 'Regenerate these after a change' list already covers `npm install`, `npm run screenshots` (Chromium) and `npm run demo` (ffmpeg with ffprobe), and these match `package.json`'s scripts.
- ✓ **AC7**: Step 1's new list names the `test` job on `ubuntu-24.04` (pull requests, pushes to `main`, nightly, manual), `windows-latest` and `macos-15-intel` (both nightly, manual), which matches the matrix expression in `test.yml`. It also names sandbox setup, `audit`, `e2e`, the nightly report, the evals reminder (`evals.yml`) and Dependabot auto-merge (`dependabot.yml`). Together these cover every job in the three workflow files.
- ✓ **AC8**: Only the bullet list under 'CI steps the check leaves out:' changes. The plan checks this with `git diff main -- . ':!CLAUDE.md'` (must be empty) and `git diff main -- CLAUDE.md`.
- ✓ **AC9**: The handoff's 'Needs you' will say nothing is needed: no host for VERIFY_ALLOWED_DOMAINS and no tool to install.

### Problems

- Changes step 1 keeps the bullet "`REQUIRE_SANDBOX` is not set: only those two files read it." exactly as it is. That is not correct against today's repo: the only file under `test/` that reads `REQUIRE_SANDBOX` is the shared helper `test/sandbox.ts`. The two sandbox test files only import that helper. The spec (R3) puts it as "only those two files depend on it (through their shared test helper)", and R7 says drifted facts must be corrected. The plan should fix this bullet, which is still inside the 'Checks for the lab' section, so AC8 still holds.
