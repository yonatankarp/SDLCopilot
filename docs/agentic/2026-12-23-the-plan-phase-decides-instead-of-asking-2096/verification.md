# Verification: The plan phase decides instead of asking

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the checks here run the same steps on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `node ci/audit.ts (with --base-lock on pull requests)` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch from github.com and queries the advisory database
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs Chromium from 'npx playwright install --with-deps' (Playwright's CDN isn't an allowed host) and a Linux runner set up with sudo
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT, only for Dependabot PRs
