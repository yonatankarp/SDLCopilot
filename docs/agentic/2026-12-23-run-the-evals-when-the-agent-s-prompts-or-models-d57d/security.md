# Security review: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| Rounds | 2 |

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

## Round 1: passed

2026-12-23 22:05:58 UTC · strong (high), opus

I found nothing blocking, so this looks safe to ship. The workflow uses `pull_request`, not `pull_request_target`, so it never gets a write token on a fork PR. It reads no secret and only has `contents: read` and `statuses: write`. All local `gh` and `git` calls pass their arguments as arrays through execFile, so no shell is involved, and the results PR is pushed as a new branch without force. I have two hardening suggestions: pin the workflow's actions to a commit SHA, and only reuse an eval comment the maintainer wrote.

### Trigger

- .github/workflows/evals.yml: +# `evals` commit status to pending. It uses no tokens and no secret, never fails, and does not block merging.
- .github/workflows/evals.yml: +permissions:
- .github/workflows/evals.yml: +          GH_TOKEN: ${{ github.token }}
- ci/eval-reminder.ts: +// as a reminder to run the evals locally. It spends no tokens, uses no secret and never fails the job.
- ci/eval-reminder.ts: +      log("Skipped: fork or Dependabot PR (no write token).");
- ci/eval-reminder.ts: +    const res = await fetch(`${base}${path}`, {
- ci/eval-reminder.ts: +        Authorization: `Bearer ${process.env.GH_TOKEN}`,
- docs/evals/README.md: +How the build phase does on main over time: every task in `evals/tasks` twice, at the build phase's default model. How 
- docs/guide/evals.md: +Both modes run a fixed set: every task in `evals/tasks`, each twice, at the build phase's default tier, effort and mode
- docs/guide/evals.md: +Run it on `main`. It stores the result only if your checkout is at `origin/main`'s head, has no uncommitted changes and
- reviewer: It adds a workflow that holds a statuses:write token and calls the GitHub API. It also runs git and gh commands (push, temporary index, pr create, api) from the local CLI.

### Suggestions

- **Actions pinned by mutable tag (@v7) in a job that holds a statuses:write token** (`.github/workflows/evals.yml:19`): `actions/checkout@v7` and `actions/setup-node@v7` follow a tag that can be moved. If either action's tag were compromised upstream, the new code would run with this job's GITHUB_TOKEN (statuses:write). It could then forge commit statuses on PR heads. test.yml already pins both actions to full commit SHAs, so this new workflow is the only exception. — Fix: Pin both actions to the same commit SHAs (with version comments) that test.yml uses. Optionally add `persist-credentials: false` to the checkout step, because the script reads GH_TOKEN from env and doesn't need the token stored in .git/config.
- **Any user's comment with the marker can be picked as 'the' eval comment** (`evals/compare.ts:237`): `upsertComment` takes the first PR comment whose body starts with `<!-- sdlcopilot-evals -->`, no matter who wrote it. On a public repo, any GitHub user can post such a comment on a PR before the maintainer runs `--pr`. The maintainer owns the repo, so the PATCH succeeds and the eval report lands in the attacker's comment. The attacker can then edit that comment, for example to remove the pass-rate drop warning or change the numbers. The `evals` status is set separately and stays correct, so the impact is limited to a misleading report. — Fix: In the `--jq` filter, also require that the comment's author is the logged-in user. Get the login with `gh api user --jq .login` and add `select(.user.login == $me)`. Or match on `performed_via_github_app`/`author_association`, so the command only edits its own comment.
