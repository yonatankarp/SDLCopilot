# Spec: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my65x0dp-cebe` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The lab's tickets for SDLCopilot run a local check after each build, so a broken change shows up before a pull request opens. An earlier ticket (t-my62xt9l-9ef4) already wrote a "Checks for the lab" section into `CLAUDE.md`, and its command passed in the lab's sandbox on 2026-12-27 (706 tests, 0 failures, about 134 s). This ticket checks that the section still matches what CI runs and what the sandbox can run, and fixes it only where it has drifted. A stale or wrong section would make every later ticket run the wrong check, or skip a step without saying why.

## Requirements
R1. The check command covers everything CI checks on code that can run inside the lab's check sandbox (no network, an empty private HOME, macOS): CI's type-check (`npx tsc`), then the test suite with the same test-runner flags as `npm test`. The repo has no build step and no lint step, and the section says so.

R2. The check command passes in the lab's sandbox on this ticket's unchanged code. This ticket's check command is the command written in the section, character for character.

R3. Two things in CI can't run in the sandbox: CI's global git identity and the real-sandbox tests. The command handles both without changing any file or the user's git config:
- It gives a git identity to the tests that make real commits, through environment variables only.
- It leaves out exactly `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`, which start the real sandbox runtime. macOS can't start a sandbox inside the check's sandbox. No other test file is left out.
- It does not set `REQUIRE_SANDBOX`. In this repo only those two files depend on it (through their shared test helper).

R4. The section says:
- the check command, and how to run it (from the repo root);
- roughly how long it takes;
- what it needs: the Node version from `package.json`'s `engines`, npm, git, and dependencies installed from `package-lock.json`. It needs no network hosts and no caches.

R5. The section lists the generated files to regenerate after a change, each with its command and what that command needs:
- `package-lock.json`: `npm install`, after a dependency change.
- `docs/images/*.png`: `npm run screenshots`, after a UI change. Needs Chromium.
- `docs/images/demo.gif`: `npm run demo`, after a UI change to a screen the demo shows. Needs ffmpeg with ffprobe.

These run outside the check.

R6. The section lists every CI step the check leaves out, each with why. It covers all three workflows (`test.yml`, `evals.yml`, `dependabot.yml`) and every OS the `test` job's matrix runs on today, including the nightly/manual macOS runner (`macos-15-intel`), which the current text doesn't name. The reasons are:
- another OS;
- needs root or system packages (sandbox setup, Chromium for e2e);
- checks the advisory database, not the code (audit; it also fetches from GitHub on pull requests);
- needs a GitHub token or GitHub events and checks no code (evals reminder, Dependabot auto-merge, nightly report).

R7. The section's facts are correct against today's repo:
- the existing command, timing, needs, regenerate list and left-out list are kept where they are still right, and corrected only where they have drifted;
- no rule is invented;
- other sections are not reworded.

R8. Nothing else in the repo changes: only the "Checks for the lab" section of the existing `CLAUDE.md`. No new `AGENTS.md` or second instructions file. If the section is already fully correct, the change is limited to what R6 adds.

R9. Anything the lab itself would have to change goes under "Needs you" in the handoff, not into the repo. This covers an allowed domain, a tool to install, and a change to the sandbox setup. If nothing is needed, the handoff says so.

## Acceptance criteria
AC1. Given this ticket's unchanged code, when the lab runs the section's command from the repo root in its check sandbox, then `npx tsc` exits 0, the test run reports 0 failed and 0 cancelled tests, and the whole command exits 0.

AC2. The section's command is the same string as this ticket's check command.

AC3. The test-file list the command builds equals every `*.test.ts` under `test/` except `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`. The test-runner flags in the command (`--import ./test/tmp.ts`, `--test`, `--test-timeout=300000`) match `package.json`'s `test` script.

AC4. The command sets no `REQUIRE_SANDBOX` and writes no git config file. The git identity comes only from `GIT_CONFIG_COUNT` / `GIT_CONFIG_KEY_n` / `GIT_CONFIG_VALUE_n` environment variables. After the check runs, `git config --global --get user.name` gives the same result as before.

AC5. The section states:
- a duration (about 2–3 minutes on macOS);
- Node 24 or newer, npm and git;
- dependencies installed from `package-lock.json`;
- no network hosts and no caches;
- that the repo has no lint step.

AC6. The section lists `package-lock.json` → `npm install`, `docs/images/*.png` → `npm run screenshots` (Chromium), and `docs/images/demo.gif` → `npm run demo` (ffmpeg with ffprobe).

AC7. The section's left-out list names each of these with its reason:
- the `test` job on `ubuntu-24.04`, `macos-15-intel` and `windows-latest`, with each one's triggers as in `test.yml`;
- the Linux/Windows sandbox setup steps;
- the `audit` job;
- the `e2e` job;
- the nightly report;
- the evals reminder;
- Dependabot auto-merge.

Every job in the three workflow files appears in the list or is covered by the check command.

AC8. `git diff` against the base branch touches only `CLAUDE.md`, and inside it only lines of the "Checks for the lab" section.

AC9. The handoff has a "Needs you" section. It lists what the lab must change, or says that nothing is needed (no domain to add to VERIFY_ALLOWED_DOMAINS, no tool to install).

## Non-goals
- Changing CI workflows, test files, `package.json` scripts, or any test so that it can run in the sandbox.
- Making the two real-sandbox test files, the e2e suite, or the audit run inside the lab's check.
- Changing the lab's own settings or how the lab's setup ticket works for other repos or languages.
- Adding a lint step, a build step, or an `AGENTS.md`.
- Rewording other sections of `CLAUDE.md`.

## Open questions
None
