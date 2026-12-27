# Spec: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my62xt9l-9ef4` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The lab's tickets on this repo (SDLCopilot) need one check command they can run in the lab's check sandbox after each build. It should catch locally what CI would catch, before a pull request opens. Today nothing in the repo's agent instructions names that command, says what it needs, or lists the files a change has to regenerate. So every ticket's plan has to work this out again, and may get it wrong.

## Requirements
R1. The ticket picks one check command for this repo: the fastest command that runs, on this machine, the verification steps CI runs on code. Today that is the type-check (`tsc`, the same as `npm run check`) followed by the test suite (`npm test`), in CI's order. The repo has no lint step. If a lint step is found, it is included.

R2. The check command passes in the lab's check sandbox on code this ticket does not change, with the lab's default settings: no network, and the dependencies the lab installs before checks. The lab runs it after the build, and it must pass there.

R3. CI gives the tests some things in its setup, for example a global git identity for the tests that make real commits. The sandbox hides the user's home, so it cannot see the user's own git identity. Where tests need such a thing, the check command supplies it itself and changes nothing of the user's (no global git config). Tests are only left out (R4) for needs the command cannot supply.

R4. Some test files may still fail in the sandbox on unchanged code because of the sandbox itself, for example tests that start the real check sandbox inside it, or that need something R3 cannot supply. The check command then runs every other test file and leaves out only those. Every left-out file is named in the instructions (R6) with the reason it can't run there, so only CI runs it.

R5. CI's `REQUIRE_SANDBOX=1` setting makes a sandbox that can't start fail the run instead of skipping its tests. The check command keeps this setting only if the real sandbox starts inside the lab's check sandbox on this machine. If it does not, the setting is left out, and the instructions say why.

R6. The repo's existing `CLAUDE.md` gets a new section titled "Checks for the lab". It contains:
- the exact check command, as one line that can be copied;
- roughly how long it takes on this machine, measured during this ticket, rounded (for example "about 3 minutes");
- what it needs: the Node version (package.json asks for ≥24), npm, git, any other tool, any cache, and the network hosts (or "none");
- the generated files a change may need to regenerate, each with the command that does it and when it is needed. These are at least:
  - `package-lock.json` (`npm install`, after a dependency change);
  - `docs/images/*.png` (`npm run screenshots`, after a UI change);
  - `docs/images/demo.gif` (`npm run demo`, needs ffmpeg, after a UI change to a screen the demo shows);
- the CI steps left out of the check, each with its reason (R7), and any test files left out (R4).

R7. Each CI step that is left out is named with its reason. These are at least:
- **Other operating systems:** the Linux job (run on pull requests and pushes) and the Windows job (nightly and manual). They run on a different OS than this machine.
- **Sandbox setup on the CI runners:** `apt-get` installs, `sysctl`, and the Windows sandbox install. They need root, or are another OS's setup.
- **The dependency audit (`ci/audit.ts`):** it needs network to the npm registry. Its result also depends on the advisory database, not on the ticket's code.
- **The e2e job (`npm run e2e`):** it needs a Chromium download and system packages installed outside the sandbox, and it starts its own servers and the real sandbox.
- **The evals reminder, the Dependabot auto-merge and the nightly report:** they need a GitHub token and GitHub events, and they check no code.

R8. The new section follows the repo's existing instruction style: short plain sentences, and code in backticks. The rest of `CLAUDE.md` is left unchanged.

R9. This ticket changes no file other than `CLAUDE.md`. That means no workflow, test, script, package or settings file.

R10. Anything the lab itself must change for the check to pass goes under "Needs you" in the handoff, not into the repo. For example: a host for `VERIFY_ALLOWED_DOMAINS`, a tool to install, or a setting such as `CHECK_TIMEOUT_MIN` if the measured time is close to it. If nothing is needed, the handoff says so.

## Acceptance criteria
AC1. Given the change, when the diff is listed, then the only changed file is `CLAUDE.md`, and every line it had before is still there, unchanged.

AC2. `CLAUDE.md` has a "Checks for the lab" section, and the section contains the check command as one copyable line.

AC3. Given the ticket's plan, its check command is the same as the one in the section. The lab runs it in its check sandbox, with default settings, on this ticket's branch, and it exits 0.

AC4. The check command runs the type-check before the tests. The type-check covers the whole project, as `npx tsc` does in CI. The tests run every `test/**/*.test.ts` file except those the section names as left out.

AC5. Given tests that make real git commits, when the check runs in the sandbox, then they do not fail for lack of a git identity. The user's global git config is not changed.

AC6. For each test file the check command leaves out, the section names the file and the reason. If none are left out, the section says the full suite runs.

AC7. The section says whether `REQUIRE_SANDBOX` is set in the check command. If it is not set, the section gives the reason.

AC8. The section gives a rounded run time, measured on this machine during the ticket. It lists the needed tools (Node ≥24, npm, git and any others found), caches, and network hosts (or "none").

AC9. The section lists `package-lock.json`, `docs/images/*.png` and `docs/images/demo.gif`, each with its regenerate command (`npm install`, `npm run screenshots`, `npm run demo` with ffmpeg) and when it is needed.

AC10. The section names each CI-only step listed in R7 with a reason: the Linux and Windows jobs, the runner sandbox setup, the audit, e2e, the evals reminder, the Dependabot auto-merge and the nightly report.

AC11. The handoff has a "Needs you" entry that lists each lab-side change the check needs (hosts, tools, settings), or says that none is needed.

## Non-goals
- Changing how the lab's setup ticket works in general, or for other languages or repos.
- Changing CI workflows, tests, scripts or package files so that more tests can run in the sandbox.
- Changing the lab's settings (`VERIFY_ALLOWED_DOMAINS`, `CHECK_TIMEOUT_MIN`, installed tools). Those go under "Needs you".
- Running e2e, screenshots, the demo recording or the audit as part of the check.

## Open questions
None
