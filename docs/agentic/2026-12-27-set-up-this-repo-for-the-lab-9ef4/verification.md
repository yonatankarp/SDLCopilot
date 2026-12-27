# Verification: Set up this repo for the lab

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner; checks here run on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner; checks here run on macOS
- `npm test: test/core/sandbox.test.ts and test/features/checks/sandbox.test.ts` (test.yml / test (macos-15-intel); nightly, manual): other, they start the real sandbox runtime, and macOS can't start a sandbox inside the check's sandbox
- `node ci/audit.ts (npm audit)` (test.yml / audit; pull request, push, nightly, manual): other, checks the advisory database, not the code; on pull requests it also runs git fetch from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, needs Chromium and system packages installed outside the sandbox, and starts the real sandbox nested
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, uses GH_TOKEN and GitHub's API; checks no code
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status; checks no code
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT on Dependabot PRs; checks no code
