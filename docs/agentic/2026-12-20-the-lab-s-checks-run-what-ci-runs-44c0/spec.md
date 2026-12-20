# Spec: The lab's checks run what CI runs

| | |
|---|---|
| Ticket | `t-mxvzr5c4-44c0` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

The plan proposes one check command, but a repo's CI often runs more: type-checks, other test suites, e2e, and other operating systems. A failure CI would catch, such as a broken e2e test or a type error the check command skipped, shows up only after the pull request opens. That costs a CI round and a fix run, and the human approving the plan can't tell how much of CI the check covers.

## Requirements

**Reading CI (the planner does this; the lab does not parse workflows itself)**

- R1. During planning, the planner reads the repo's CI configuration. That means GitHub Actions workflows under `.github/workflows`, plus any other CI config it finds (for example GitLab CI or CircleCI). It considers every workflow, job and matrix entry, whatever triggers it: pull request, push, schedule or manual dispatch.
- R2. The planner sorts the CI's **verification steps** (tests, type-check, lint, build, e2e and similar) into "runs locally" or "CI only". **Setup steps** are neither checked nor listed: checkout, toolchain setup, dependency installs, OS package installs, browser downloads, system settings, caches, artifact uploads. They count as already done on the lab's machine.
- R3. A verification step is "CI only" if any of these is true:
  - (a) it runs on a different operating system from the one the lab's checks run on;
  - (b) it needs secrets or credentials (it references CI secrets or tokens);
  - (c) it needs network access to hosts outside `VERIFY_ALLOWED_DOMAINS` (no hosts configured means no network);
  - (d) it needs root or system changes the check sandbox can't make;
  - (e) it can't run locally for some other reason, which the planner must state.

  A step that runs on a matrix of operating systems runs once locally, on the lab's OS. Each other OS appears as a CI-only entry.
- R4. The planner is told the lab's OS and the current `VERIFY_ALLOWED_DOMAINS` list, so it can apply R3.
- R5. The check command the plan proposes covers every verification step marked "runs locally", in the order CI runs them, in one command. It keeps the current rules for check commands: one command for the lab's shell, run from the repo root, nothing installed or downloaded, no one-off inline scripts.
- R6. The check command never includes a step that needs secrets, or network beyond `VERIFY_ALLOWED_DOMAINS`. This is the request's constraint. The sandbox already blocks network, but such steps must not be proposed at all.
- R7. The plan returns the CI-only list as structured data alongside the check command. Each entry has:
  - the step: what it runs, and its workflow and job;
  - the trigger(s) it runs on, for example "pull request", "nightly", "manual";
  - the reason it is CI only (R3's category and a short explanation).
- R8. A repo with no CI configuration behaves exactly as today. The planner picks the check command from build files and the README, and the CI-only list is empty. The plan says that no CI config was found.
- R9. A repo whose CI has no verification steps that can run locally gets an empty check command, or one the planner finds elsewhere, as today. The plan says why.

**Showing it**

- R10. The plan review screen shows the CI-only list next to the check command, so the human sees what the check won't cover before approving. An empty list shows an explicit "none" line, or "no CI config found" in the R8 case.
- R11. `plan.md` in the audit trail includes the CI-only list.
- R12. `verification.md` includes a "CI only" section listing every entry with its trigger and reason. The file is written whenever the approved plan has a CI-only list or at least one check ran. If no check ran, the file contains only the CI-only section and says no check ran.
- R13. The human can still edit only the full check command at approval. The CI-only list isn't edited by hand; "Request changes" revises it with the rest of the plan. If the human edits the check command, the CI-only list stays as the planner wrote it.

**Plan check**

- R14. When a plan check runs (an approved spec exists), it reads the repo's CI config too. It reports a problem, naming the step, for each of these:
  - (a) a verification step that could run locally but is in neither the check command nor the CI-only list;
  - (b) a CI-only entry whose reason doesn't hold, for example a "different OS" step that actually runs on the lab's OS;
  - (c) a check command that includes a step needing secrets or disallowed network.
- R15. These plan-check problems follow the existing plan-check flow: a plan with problems waits for the human, or, with auto-approve, goes back to the planner within the existing retry limit.

**Unchanged**

- R16. How checks run doesn't change: the sandbox, timeout, fix rounds, blocked-host handling and per-item task checks. A longer check command still has to finish within `CHECK_TIMEOUT_MIN`.

## Acceptance criteria

- AC1. **This repo's pull-request steps.** Given a repo with this repo's `.github/workflows/test.yml` and the lab running on Linux, the planner proposes a check command. Then the command runs the type-check (`npx tsc`), the unit tests (`npm test`) and e2e (`npm run e2e`). It doesn't run `npm ci`, `apt-get`, `sysctl`, `playwright install` or the artifact upload. The CI-only list contains the `macos-latest` and `windows-latest` runs of the test job, each with reason "different OS" and trigger "nightly / manual".
- AC2. **Lab on macOS.** Given the same workflow and the lab running on macOS, the macOS test-job entry is not CI-only (it is covered by the check command). The `ubuntu-24.04` and `windows-latest` entries and the Linux-only e2e job are CI-only, with reason "different OS".
- AC3. **Secrets.** Given a workflow with a verification step that uses `${{ secrets.X }}` (in `env` or its command), the plan comes back. Then the step is not in the check command, and it is in the CI-only list with reason "needs secrets".
- AC4. **Network.** Given a verification step that needs a host outside `VERIFY_ALLOWED_DOMAINS`, for example a test that calls an external API the workflow sets up, the step is CI-only with reason "network" naming the host. If `VERIFY_ALLOWED_DOMAINS` includes that host, the step is in the check command instead.
- AC5. **Setup steps.** Given any workflow, no setup step (checkout, setup-node, `npm ci`, `apt-get install`, `playwright install`, artifact upload) appears in either the check command or the CI-only list.
- AC6. **No CI config.** Given a repo with no CI config, the plan's check command comes from build files or the README as today. The CI-only list is empty, the plan review shows "no CI config found", and `verification.md` has no CI-only entries.
- AC7. **Plan review screen.** Given a plan with a non-empty CI-only list, the plan review shows each entry's step, trigger and reason next to the check command. Given an empty list, it shows "none".
- AC8. **plan.md.** Given an approved plan with CI-only entries, `plan.md` lists them.
- AC9. **verification.md with checks.** Given a ticket whose approved plan has CI-only entries and whose checks ran, `verification.md` has the existing table and runs plus a "CI only" section listing every entry with trigger and reason.
- AC10. **verification.md without checks.** Given a ticket whose approved plan has CI-only entries and an empty check command, so no check ran, `verification.md` exists. It contains the "CI only" section and says no check ran.
- AC11. **Plan check: missed step.** Given an approved spec and a plan whose check command omits a locally runnable CI step (for example `npm run e2e` on Linux) without listing it as CI-only, the plan check reports a problem naming that step, and the plan doesn't auto-start the build.
- AC12. **Plan check: wrong reason.** Given a plan that lists a step as CI-only with reason "different OS" when it actually runs on the lab's OS, the plan check reports a problem naming the step.
- AC13. **Plan check: secrets in the command.** Given a plan whose check command includes a step that needs secrets, the plan check reports a problem naming the step.
- AC14. **Revise.** Given a plan sent back with "Request changes", the revised plan returns a full CI-only list again, possibly changed. Given the human edits the check command at approval, the stored CI-only list is unchanged.
- AC15. **Unchanged check behaviour.** Given the existing check, fix-round, blocked-host and task-list tests, they still pass unchanged.

## Non-goals

- Running CI-only steps anywhere: no other-OS VMs or containers, no secrets passed to checks, no dispatching or re-running CI.
- Running setup steps (installs, downloads, system settings) or checking that the lab's machine has done them. A missing tool fails the check as it does today.
- Parsing CI config in the lab's own code.
- Changing `CHECK_TIMEOUT_MIN`, `VERIFY_ALLOWED_DOMAINS`, `MAX_FIX_ROUNDS` or how the sandbox runs checks.
- Changing per-item checks in task lists. Items keep their own scoped check commands; only the full check covers CI.
- Letting the human edit the CI-only list by hand.

## Open questions

None
