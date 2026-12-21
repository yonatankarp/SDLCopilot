# Verification: Dependency audit in CI

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npm test (REQUIRE_SANDBOX=1, bubblewrap sandbox)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; the check runs on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 and needs Playwright's Chromium download and the bubblewrap sandbox
- `node ci/audit.ts (with the base lockfile on PRs)` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04. The same command also runs in checkCommand, where it only warns if registry.npmjs.org can't be reached
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT and runs only on Dependabot PRs
