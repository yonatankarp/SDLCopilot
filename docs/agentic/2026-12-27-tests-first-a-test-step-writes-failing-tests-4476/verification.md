# Verification: Tests first: a test step writes failing tests before the build

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with its own sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch from github.com and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs Playwright's Chromium download (playwright CDN) and Linux sandbox packages
- `nightly report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, uses github.token
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status
- `dependabot auto-merge` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT
