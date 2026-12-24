# Verification: The nightly test run is red

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; checks here run on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime installed; this is where the three failures happened
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with a Playwright Chromium install and the Linux sandbox
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses github.token to manage the nightly issue
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses github.token to set a commit status
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, Dependabot PRs only
