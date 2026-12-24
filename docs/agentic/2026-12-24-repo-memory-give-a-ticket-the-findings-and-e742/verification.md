# Verification: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (with the Linux sandbox setup)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner; the check here runs on macOS
- `npx tsc && npm test (with the Windows sandbox install)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner
- `node ci/audit.ts --base-lock (pull requests) / node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, On pull requests it first fetches the base branch's lockfile from github.com, which is not on the allowed list
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs Playwright's Chromium in ~/.cache (the check's HOME is empty) and Linux sandbox packages installed with sudo
- `nightly report (gh issue create/comment/close)` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to write issues
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status on api.github.com
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT and runs only on Dependabot PRs
