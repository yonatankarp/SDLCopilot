# Verification: Record each phase's outcome per tier and show it on the Report

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap. The same steps run here once, on macOS.
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04. On pull requests it also fetches the base lockfile from GitHub.
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04, and it needs a Playwright Chromium download and the Linux sandbox packages
- `nightly issue report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token) to open or close the nightly issue
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN (github.token)
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs for Dependabot PRs
