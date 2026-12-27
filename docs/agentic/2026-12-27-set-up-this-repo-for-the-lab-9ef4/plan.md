# Plan: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my62xt9l-9ef4` |
| State | approved |
| Checks | `npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)` |
| Versions | 1 |

## Plan

## Goal
Add a "Checks for the lab" section to the end of `CLAUDE.md`. It names one check command that runs CI's type-check and test suite in the lab's macOS check sandbox and passes on unchanged code. It also says what the command needs, about how long it takes, which files to regenerate after a change, and which CI steps it leaves out and why. No other file changes.

## Changes

### What CI runs (read from every workflow)
- `.github/workflows/test.yml`
  - Job `test`. The matrix is `ubuntu-24.04` on pull requests and pushes to main. Nightly and manual runs add `macos-15-intel` and `windows-latest`.
  - Its verification steps are `npx tsc`, then `npm test` with `REQUIRE_SANDBOX=1`. A global git identity is set up before the tests.
  - The other steps are setup: `npm ci`, apt `bubblewrap socat ripgrep`, `sysctl` and the `bwrap` probe (Linux), the TEMP move and `sandbox-runtime windows-install` (Windows).
  - Job `audit` runs `node ci/audit.ts` (`npm audit`). On pull requests it first runs `git fetch origin <base>`.
  - Job `e2e` runs `npm run e2e` after `npx playwright install --with-deps chromium` and the apt sandbox packages.
  - Job `nightly-report` uses `gh` with `GH_TOKEN`.
- `.github/workflows/evals.yml`, job `reminder`: `node ci/eval-reminder.ts` with `GH_TOKEN` (pull requests).
- `.github/workflows/dependabot.yml`, job `auto-merge`: a reusable workflow with `secrets.CI_PAT` (pull requests).
- There is no lint step anywhere. The macOS entry of the `test` matrix is what this machine runs.

### The check command (decided)
```
npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)
```
- **Type-check first.** `npx tsc` is CI's type-check (R1, AC4).
- **Git identity.** The `GIT_CONFIG_*` variables give every git the tests start the same identity CI's `git config --global` gives. They are needed because many tests commit with no `-c user.*`: `test/features/checks/checks.test.ts:246`, `ship.test.ts:43`, `retro.test.ts:41`, `moved.test.ts:139`, `tasks/harness.ts:52`. The check's HOME is empty.
  - `gitEnv()` in `src/core/git.ts` spreads `process.env`, so the variables reach the lab's own git calls.
  - Git's explicit `-c` still overrides them, so tests that set their own author keep it.
  - Nothing is written to any config file (R3, AC5).
- **The test runner.** These are the same flags as `npm test`. The file list is every `test/**/*.test.ts` except the two files below. `find` is used instead of `git ls-files` so that a ticket's new, uncommitted test file still runs.
- **Two test files left out (R4).** `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts` are the only files that start the real sandbox runtime (through `test/sandbox.ts` and `createCheckRunner`). macOS Seatbelt can't apply a sandbox inside the check's sandbox. The others only import types or helpers, or use a fake `run` (`capture.test.ts`).
- **`REQUIRE_SANDBOX` is not set (R5).** Only `test/sandbox.ts` reads it, and only the two left-out files import that.

### 1. `CLAUDE.md`: append a new section at the end, after `## Test strength`
Leave every existing line as it is. Add one blank line, then this text exactly. Replace `<TIME>` with the measured time (see Verification step 2), for example `about 3 minutes`.

````markdown
## Checks for the lab
The lab runs this check after each build, in its check sandbox (no network, an empty private HOME). Run it from the repo root:

```
npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)
```

- It runs CI's type-check (`npx tsc`), then the test suite (`npm test`'s flags). The repo has no lint step.
- Time: <TIME> on macOS.
- Needs: Node 24 or newer, npm and git. It also needs the dependencies installed from `package-lock.json` (the lab installs them before the check). No network hosts and no caches.
- Git identity: the `GIT_CONFIG_*` variables give the tests that make real commits a git identity, as CI's `git config --global` does. No git config file is changed.
- Left out: `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`. They start the real sandbox runtime, and macOS can't start a sandbox inside the check's sandbox. CI runs them.
- `REQUIRE_SANDBOX` is not set: only those two files read it.

Regenerate these after a change, outside the check:
- `package-lock.json`: run `npm install` after you change a dependency in `package.json`.
- `docs/images/*.png`: run `npm run screenshots` after a UI change. It needs Chromium (`npx playwright install chromium`).
- `docs/images/demo.gif`: run `npm run demo` after a UI change to a screen the demo shows. It needs ffmpeg with ffprobe.

CI steps the check leaves out:
- The `test` job on `ubuntu-24.04` (pull requests, pushes, nightly) and on `windows-latest` (nightly, manual) runs on another OS.
- Sandbox setup on the CI runners (`apt-get`, `sysctl`, the `bwrap` probe, the Windows `windows-install`) needs root or another OS.
- The `audit` job (`node ci/audit.ts`) checks the advisory database, not the code: a new advisory would fail every ticket. On pull requests it also fetches the base branch from GitHub.
- The `e2e` job (`npm run e2e`) needs Chromium and system packages installed outside the sandbox, and it starts the real sandbox.
- The evals reminder, Dependabot auto-merge and nightly report need a GitHub token and GitHub events, and they check no code.
````

Do not add Markdown links. `test/docs/docs.test.ts` checks the relative links in every `.md` file, and this section needs none. Do not use the project's old name.

### 2. The handoff (not a repo file)
Under "Needs you", write one of these:
- "Nothing in the lab needs to change: the check needs no network hosts, no extra tools and no setting."
- Or the specific item, if Verification step 2 finds one. For example: raise `CHECK_TIMEOUT_MIN` (default 15) if the measured time is over 10 minutes. Or a tool that is missing from PATH.

## Verification
1. Run the check command above in the builder's Bash (the same sandbox runtime as the checks). It must exit 0.
   - If a test file other than the two left-out ones fails on unchanged code because of the sandbox (not because of this change), stop. Report it in the handoff under "Needs you", with the file and the error. Do not quietly widen the exclusions.
2. Measure the run with `time` around the command. Round it to whole minutes ("about N minutes"), or write "under a minute". Put that in `<TIME>`.
   - If the command can't be run in the builder's Bash, write the CI figure as "about 2 minutes (CI's Linux figure; not measured on macOS)" and say so in the handoff.
3. How each acceptance criterion is proved:
   - **AC1:** `git diff --name-only <base>` lists only `CLAUDE.md`. `git diff <base> -- CLAUDE.md` shows only added lines, at the end.
   - **AC2:** `grep -n '^## Checks for the lab$' CLAUDE.md` matches. The command line inside the fenced block is one line.
   - **AC3:** the plan's `checkCommand` and the line in the section are the same string. The lab runs it after the build, and it exits 0.
   - **AC4:** the command starts with `npx tsc &&`. Its `find` lists every `test/**/*.test.ts` except the two named files.
   - **AC5:** the tests that commit with no `-c` identity pass: `checks.test.ts`, `ship.test.ts`, `retro.test.ts`, `moved.test.ts`, the tasks tests. The command only sets environment variables, so no git config file changes.
   - **AC6:** the "Left out" bullet names both files and the reason.
   - **AC7:** the `REQUIRE_SANDBOX` bullet.
   - **AC8:** the "Time" and "Needs" bullets.
   - **AC9:** the "Regenerate" list has its three entries.
   - **AC10:** the "CI steps the check leaves out" list has every R7 item.
   - **AC11:** the handoff's "Needs you" entry.
4. The full suite run in step 1 includes `test/docs/docs.test.ts`. It checks that the new text breaks no doc rule (links, old name).

## Risks and open questions
- **Not measured yet.** Planning could not run commands, so nobody has yet seen the exact sandbox behaviour or the run time. Verification steps 1 and 2 check both before the section is final.
- **The two left-out files might start fine.** If nested Seatbelt does start in the lab, the two sandbox test files would pass or skip there, and leaving them out would cost local coverage. They are left out on purpose, because a check that fails on unchanged code would block every ticket. CI still runs them.
- **Install scripts.** The lab installs dependencies with `npm ci --ignore-scripts`, but CI runs install scripts. If a dependency ever needs its install script, `tsc` or the tests could fail in the lab and not in CI.
- **The audit is a choice.** `registry.npmjs.org` is reachable from checks here, so the audit could run. The approved spec leaves it out, because its result depends on the advisory database and not on the code.

## Decided without you
- Git identity goes in through `GIT_CONFIG_COUNT`/`KEY`/`VALUE` variables, not `git config --global`. The global form would overwrite your own identity if you ran the command by hand.
- The test file list comes from `find test -name '*.test.ts'` with two `! -path` exclusions, not `git ls-files`, so new uncommitted test files run too.
- `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts` are left out. They are the only tests that start the real sandbox runtime.
- The type-check is `npx tsc` (as CI), not `npm run check`. They run the same thing.
- The new section goes at the end of `CLAUDE.md`, in the file's flat `##` and bullet style.
- The audit is listed as CI-only with reason "other" (it checks the advisory database, not the code), even though its host is allowed here.
- The sandbox setup steps are listed in `CLAUDE.md` (the spec asks for them) but not in `ciOnly`, which leaves setup steps out.
- No visual check: the ticket changes no UI.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner; checks here run on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner; checks here run on macOS
- `npm test: test/core/sandbox.test.ts and test/features/checks/sandbox.test.ts` (test.yml / test (macos-15-intel); nightly, manual): other, they start the real sandbox runtime, and macOS can't start a sandbox inside the check's sandbox
- `node ci/audit.ts (npm audit)` (test.yml / audit; pull request, push, nightly, manual): other, checks the advisory database, not the code; on pull requests it also runs git fetch from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, needs Chromium and system packages installed outside the sandbox, and starts the real sandbox nested
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, uses GH_TOKEN and GitHub's API; checks no code
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status; checks no code
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT on Dependabot PRs; checks no code

## Visual check

Skipped: the ticket changes no UI (only CLAUDE.md)

## Task list

1. **Run and time the check command in the sandbox**: Verification steps 1-2: run the decided check command in the builder's sandboxed Bash with `time`, confirm exit 0 on unchanged code, and note the rounded time for <TIME>. No file changes; any sandbox-caused failure of another test file is reported under Needs you. (AC3, AC4, AC5, AC8) Check: `npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)`
2. **Add the 'Checks for the lab' section to CLAUDE.md**: Changes 1: append the exact section text at the end of CLAUDE.md with <TIME> filled in; change no other line or file. Changes 2: write the handoff's Needs you entry. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11) Check: `grep -q '^## Checks for the lab$' CLAUDE.md && npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_VALUE_1=ci@example.invalid node --import ./test/tmp.ts --test --test-timeout=300000 $(find test -name '*.test.ts' ! -path test/core/sandbox.test.ts ! -path test/features/checks/sandbox.test.ts)`

## Plan check: handed to you

Mostly buildable: the command, the section text, the CI step list and the AC mapping match the repo's workflows and tests. But three things in the plan contradict the spec. It leaves out the two sandbox test files and drops `REQUIRE_SANDBOX` without ever testing whether the nested sandbox starts (R4/R5). Its fallback for a new sandbox-caused test failure is to stop rather than exclude and document the file (R4, AC3). And its timing fallback writes CI's Linux figure instead of a time measured on this machine (R6/AC8).

- ✓ **AC1**: Step 1 only adds lines after the last line of `CLAUDE.md` (the `## Test strength` bullet; the file ends with a newline). Verification 3 checks with `git diff --name-only <base>` (only `CLAUDE.md`) and `git diff <base> -- CLAUDE.md` (only added lines).
- ✓ **AC2**: The section is headed `## Checks for the lab` and puts the command in a fenced block on one line. Checked with `grep -n '^## Checks for the lab$' CLAUDE.md`.
- ✓ **AC3**: The plan's checkCommand is the same string as the line in the section. Verification step 1 runs it, and the lab runs it after the build. This is weakened by the step 1 fallback (stop instead of excluding the file, see problems).
- ✓ **AC4**: The command starts with `npx tsc &&` (whole project, as CI). `find test -name '*.test.ts'` lists the same files as `npm test`'s glob, minus the two named files.
- ✓ **AC5**: `GIT_CONFIG_COUNT`/`KEY`/`VALUE` env variables are inherited by test processes, and `gitEnv` spreads `process.env`. Commit tests such as `checks.test.ts:246` would fail without them. Nothing writes git config. (Small error: `tasks/harness.ts` already passes `-c user.name`, so the tasks tests don't prove this; the other cited files do.)
- ✓ **AC6**: The 'Left out' bullet names `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts` with a reason. Its reason is not measured (see problems).
- ✓ **AC7**: A bullet says `REQUIRE_SANDBOX` is not set and gives the reason. Whether that reason is right was never tested (see problems).
- ✗ **AC8**: The 'Needs' bullet lists Node ≥24, npm, git, no caches and no hosts. For the time, Verification step 2 measures with `time`, but its fallback writes CI's Linux figure ('about 2 minutes ... not measured on macOS'). That breaks the requirement that the time be measured on this machine during the ticket.
- ✓ **AC9**: The 'Regenerate' list has `package-lock.json`/`npm install`, `docs/images/*.png`/`npm run screenshots`, and `docs/images/demo.gif`/`npm run demo` with ffmpeg, each with when it is needed.
- ✓ **AC10**: The 'CI steps the check leaves out' list covers the Linux and Windows jobs, the runner sandbox setup (`apt-get`, `sysctl`, `bwrap` probe, `windows-install`), the audit, e2e, the evals reminder, Dependabot auto-merge and the nightly report, each with a reason.
- ✓ **AC11**: Plan step 2: the handoff's 'Needs you' either says nothing in the lab needs to change or names the specific item (for example `CHECK_TIMEOUT_MIN`, a missing tool).

### Problems

- R4/R5 and the decision "`test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts` are left out. They are the only tests that start the real sandbox runtime.": the spec keeps `REQUIRE_SANDBOX` only if the real sandbox starts inside the lab's check sandbox, and leaves out only files that actually fail there. The plan never tests this: no Verification step runs the two files, or `startSandbox`, inside the check sandbox. Its Risks section even says they 'might start fine' and are 'left out on purpose' anyway. The CLAUDE.md text then states as fact that 'macOS can't start a sandbox inside the check's sandbox'. Add a step that runs those two files (with `REQUIRE_SANDBOX=1`) in the check sandbox, and decide the exclusion and `REQUIRE_SANDBOX` from the result.
- Verification step 1 fallback ('If a test file other than the two left-out ones fails ... because of the sandbox ... stop. Report it in the handoff under "Needs you" ... Do not quietly widen the exclusions'): this contradicts R4. R4 says the command leaves out such a file and the section names it with its reason. If the plan stops instead, the check fails on unchanged code, and AC3 (exits 0 in the lab) fails.
- Verification step 2 fallback ('write the CI figure as "about 2 minutes (CI's Linux figure; not measured on macOS)"'): this contradicts R6/AC8, which ask for a time measured on this machine during the ticket. The fallback should not be allowed. If the command can't be timed here, the build should say it is blocked.
