# Verification: Escalate a stuck review fix to the strong tier before stopping

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap sandbox; here checks run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, Fetches the base branch lockfile from github.com (git fetch origin) and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs the Playwright Chromium download (npx playwright install --with-deps), which the empty sandbox HOME doesn't have
- `gh issue list/create/comment/close (nightly report)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token)
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT; Dependabot PRs only
