# Verification: A ticket waits for the issues GitHub says block it

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox windows-install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch's lockfile from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs the Playwright Chromium download from the Playwright CDN and Linux sandbox packages
- `node ci/eval-reminder.ts` (evals.yml / evals; pull request): other, reads the pull request's event context, which only exists in GitHub Actions
- `dependabot auto-merge` (dependabot.yml; pull request): needs secrets, uses secrets.CI_PAT
