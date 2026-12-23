# Security review: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| Rounds | 1 |

## Round 1: passed

2026-12-23 12:33:35 UTC · strong (high), opus

I found nothing blocking, so this looks safe to ship. The CI workflow runs on `pull_request`, not `pull_request_target`. It skips fork and Dependabot PRs, uses no secret, and only asks for `statuses: write`, which a same-repo PR author already has. The local command refuses fork PRs, stops before any build if its checks fail, passes every argument to git and gh as an array (and `-f` takes the value as plain text, not a file to read), and removes the hidden tests' `output` before anything is pushed. There are two small hardening suggestions.

### Trigger

- docs/guide/evals.md: +Both modes run a fixed set: every task in `evals/tasks`, each twice, at the build phase's default tier, effort and mode
- docs/guide/evals.md: +Run it on `main`. It stores the result only if your checkout is at `origin/main`'s head, has no uncommitted changes and
- docs/guide/evals.md: +A workflow sets the `evals` status to `pending` on a PR that changes a file that defines prompts, output schemas, phase
- docs/testing.md: +- A CI reminder marks PRs that change prompts, output schemas or model defaults as `pending`. It spends no tokens and h
- evals/evals.ts: -import { TIERS, EFFORTS, type Effort, type Tier } from "../src/core/models.ts";
- evals/evals.ts: +import { TIERS, EFFORTS, type Effort, type ModelChoice, type Tier } from "../src/core/models.ts";
- evals/run.ts: +import { gh } from "../src/core/git.ts";
- evals/run.ts: -const root = fs.mkdtempSync(path.join(os.tmpdir(), "lab-eval-"));
- evals/run.ts: -const tasks = loadTasks(path.join(import.meta.dirname, "tasks"), values.tasks ? values.tasks.split(",") : []);
- evals/run.ts: +  root: path.join(import.meta.dirname, ".."),
- reviewer: It runs git and gh commands through execFileSync/gh, pushes branches and posts to GitHub with the local login, and adds a workflow whose GitHub token can write statuses and whose actions are not SHA-pinned.

### Suggestions

- **upsertComment edits the first comment that starts with the marker, whoever wrote it** (`evals/compare.ts:299`): On a public repo, anyone can post a PR comment that starts with `<!-- sdlcopilot-evals -->`. The `--jq` filter matches on the body only, so the maintainer's `--pr` run edits the attacker's comment. The maintainer is an admin, so GitHub allows it. The eval results then appear under the attacker's name. The attacker can later edit the comment back to fake numbers, for example remove the drop warning, while the maintainer believes it is their own comment. The `evals` status is not affected, so the impact is only misleading results in the comment. — Fix: Also filter on the author: get the login once with `gh api user --jq .login` and add `select(.user.login == "<login>")` to the jq expression.
- **Actions are pinned to tags, not SHAs, unlike the other workflows** (`.github/workflows/evals.yml:19`): `actions/checkout@v7` and `actions/setup-node@v7` point to tags that can be moved. If either action's tag were hijacked, the job's GITHUB_TOKEN could be used against the repo. That token has `statuses: write`, and checkout also stores it in `.git/config`. The other workflows (test.yml) pin to full SHAs. — Fix: Pin both to the same SHAs as test.yml (`actions/checkout@3d3c42e5… # v7.0.1`, `actions/setup-node@8fccf151… # v7.2.0`). Add `persist-credentials: false` to checkout, since the script gets its token through `GH_TOKEN`.
