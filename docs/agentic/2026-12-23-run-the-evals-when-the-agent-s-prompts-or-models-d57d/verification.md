# Verification: Run the evals when the agent's prompts or models change

No check ran for this ticket.

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macos-latest entry is the one run here
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with Playwright Chromium and bubblewrap for the real-SDK sandbox
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs on Dependabot PRs
- `node ci/eval-reminder.ts (new)` (evals.yml / evals reminder; pull request): needs secrets, Calls the GitHub API with the PR's github.token to read files and write a status; its logic is covered here by test/ci/eval-reminder.test.ts
