# Verification: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macOS run here covers the same steps
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's windows-install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04; needs Playwright's Chromium and apt packages
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to manage the nightly issue
