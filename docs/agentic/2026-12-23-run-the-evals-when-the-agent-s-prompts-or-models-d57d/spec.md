# Spec: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
In SDLCopilot the prompts, output schemas and model defaults decide how well the agent works, but nothing measures them when they change. `npm run eval` exists, yet a change like 09d's review checklist merges on unit tests alone, so a change that makes the agent worse goes unnoticed. The maintainer needs a cheap, repeatable way to see a PR's eval results next to `main`'s, and to see the trend over time. The runs go on the maintainer's own machine and Claude Code subscription, so CI holds no API key.

## Requirements
**Running the evals (locally, on the maintainer's machine)**

- **R1. Fixed baseline set.** The eval command has a comparison mode that always runs the same set:
  - every task in `evals/tasks`;
  - each task run twice;
  - at the build phase's default tier/effort as the code defines it, ignoring any local `TIER_*` / `MODEL_*` overrides.

  A PR that changes the build default is therefore measured with its new default. Each result records the commit SHA, the date, the tier/effort/model it used and the per-run outcomes (task, passed, status, cost, turns, time).
- **R2. Local credentials only.** Comparison mode runs with the credentials the Agent SDK finds on the machine (the intended one is the maintainer's Claude Code login). It needs no API key, and no repo secret or CI job holds one.
- **R3. Budget cap.** Every run in comparison mode has a dollar cap, measured by the cost the SDK reports. The default is today's `--budget` default ($2) and can be overridden. If the cap stops any build from running, the result is incomplete (see R7 and R9).
- **R4. Plain mode unchanged.** Plain `npm run eval` (with `--models`, `--tasks`, `--repeat` and so on) behaves as it does today, and it never posts to GitHub or writes to the results branch.

**PR mode**

- **R5. Checks before spending tokens.** When given a PR number, the command checks all of the following before it starts any build. If any check fails, it stops with a message saying which one, and posts nothing.
  - `gh` is logged in.
  - The PR exists and is open.
  - The PR is not from a fork.
  - The local checkout is at the PR's head commit with no uncommitted changes.
- **R6. Comparison.** The PR result is compared with the latest result stored on the results branch (the baseline).
  - It is compared only on tasks present in both results.
  - Tasks that only one of them has are listed separately and are not counted in the comparison.
- **R7. One PR comment.** The command posts one comparison comment on the PR. A later run edits that same comment instead of adding a new one. The comment shows:
  - pass count out of runs, mean cost, mean turns per task and mean time, each with its change versus the baseline;
  - a per-task pass table for the PR and the baseline;
  - the baseline's commit SHA and date;
  - the pass rate of the last 5 stored main results (the trend);
  - a clearly marked warning when the PR passes fewer runs than the baseline;
  - for an incomplete run, a note that it stopped at the budget, and how many builds were skipped.
- **R8. Commit status.** The command sets a commit status named `evals` on the PR's head commit. Its description states the pass counts, for example "9/10 vs main 10/10".

  | Case | `evals` status |
  |---|---|
  | The PR passes at least as many compared runs as the baseline | `success` |
  | The PR passes fewer compared runs than the baseline | `failure` |
  | The run was incomplete (the budget stopped a build) | `error` |
  | No baseline exists yet | `success`; the description and comment say there was nothing to compare with |

**Main mode (storing the baseline)**

- **R9. Storing a result.** Run on `main`, the command stores a result on a dedicated results branch named `eval-results` only when all of these hold:
  - the checkout is at `origin/main`'s head;
  - there are no uncommitted changes;
  - the run is complete.

  The stored result becomes the new baseline. Only main runs are stored; PR results live only in their PR comment.
- **R10. Append-only.** Storing a result only adds to the results branch and never rewrites its history (no force push).
  - If the branch doesn't exist yet, the first stored result creates it.
  - If the push is rejected, the command reports the error and keeps the result file locally.
  - If the run can't be stored (not at `origin/main`, uncommitted changes, or incomplete), it still prints the summary and says why it was not stored.

**CI reminder**

- **R11. When it applies.** A CI job runs on pull requests. When the PR changes any file that defines agent prompts, structured output schemas, phase model defaults or the tier→model mapping, or anything under `evals/`, the job sets the `evals` status on the head commit to `pending`. The description says to run the local command with that PR's number. The list of matching paths is kept in one place.
- **R12. What it never does.**
  - It never fails or turns red.
  - It spends no tokens and uses no secrets.
  - It sets nothing on PRs that change none of the matching files.
  - On fork and Dependabot PRs, where the token can't write statuses, it ends successfully without setting anything.
  - It does not overwrite an `evals` status the local command already set on the same commit.
- **R13. Docs.** The testing docs and the evals guide describe both modes, the CI reminder and the results branch. The statement that nothing runs the evals automatically, and that they are not a prompt-regression gate, is replaced with the new behaviour. No text calls the `evals` status a required check.

## Acceptance criteria
- **AC1 (R1, R2).**
  - **Given** 5 tasks in `evals/tasks` and `TIER_BUILD`/`MODEL_BALANCED` set locally to other values
  - **When** comparison mode runs
  - **Then** it runs 10 builds, all at the code's default build tier/effort and that tier's default model. The result records the commit SHA, date, tier/effort/model and the per-run outcomes. No step reads an API key from CI.
- **AC2 (R3).**
  - **Given** a $0.10 cap and builds that each cost $0.08
  - **When** comparison mode runs
  - **Then** the later builds are skipped and the result is marked incomplete.
- **AC3 (R4).** Plain `npm run eval -- --models fast/low --repeat 1` still writes its result to `evals/results/` as today. It makes no GitHub call and doesn't touch `eval-results`.
- **AC4 (R5).** For each of these cases, PR mode stops with a message naming the cause. No build starts and no comment or status is posted.
  - (a) `gh` is not logged in
  - (b) the PR is closed
  - (c) the PR comes from a fork
  - (d) HEAD is not the PR's head commit
  - (e) the working tree has uncommitted changes
- **AC5 (R7, R8).**
  - **Given** a baseline of 10/10 and a PR result of 9/10
  - **When** PR mode finishes
  - **Then** the PR has one comment with the pass, cost, turns-per-task and time comparison, the per-task table, the baseline SHA/date and a marked drop warning. The `evals` status on the head commit is `failure` with "9/10 vs main 10/10".
- **AC6 (R7, R8).** Given a baseline of 9/10 and a PR result of 10/10 (and also a PR result of 9/10), the `evals` status is `success` in both cases.
- **AC7 (R7).** Running PR mode twice on the same PR leaves exactly one eval comment, holding the second run's numbers.
- **AC8 (R8).** With no stored result on `eval-results` (or no such branch), PR mode sets `success`, and both the comment and the description say there was no baseline. With an incomplete PR run, the status is `error` and the comment names how many builds were skipped.
- **AC9 (R6).** Given a baseline with tasks A–E and a PR with tasks A–F, the pass counts compare A–E only, and F is listed as new.
- **AC10 (R7, R9).**
  - **Given** 6 stored main results
  - **When** PR mode posts
  - **Then** the trend shows the pass rates of the 5 most recent, newest first or clearly ordered by date.
- **AC11 (R9, R10).**
  - (a) A complete main-mode run at `origin/main`'s head with a clean tree adds one result to `eval-results` (creating the branch if absent) without rewriting earlier history, and the next PR run compares with it.
  - (b) A main-mode run that is behind `origin/main`, has uncommitted changes, or is incomplete prints its summary, says why it wasn't stored, and adds nothing.
  - (c) A rejected push reports the error and leaves the result file on disk.
- **AC12 (R11, R12, R13).**
  - CI behaviour on pull requests:
    - (a) A PR changing `src/features/review/prompts.ts` gets a `pending` `evals` status whose description includes the run command with its PR number.
    - (b) A PR changing only `README.md` gets no `evals` status.
    - (c) The job succeeds on a fork or Dependabot PR without setting a status, and it references no secret.
    - (d) When the local command has already set `evals` on that commit, the job leaves it unchanged.
  - The docs describe both modes, the reminder and `eval-results`, and no longer say nothing runs the evals.

## Non-goals
- Running the evals in CI, or storing an Anthropic API key as a repo secret.
- Evaluating phases other than build (spec, plan, review, ship prompts). Today's tasks only exercise the build phase, so a PR that changes only those prompts gets a build-only comparison.
- Making `evals` a required check, or blocking merges. Adding it to the `main` ruleset is a manual GitHub setting.
- Configuring branch protection on `eval-results`. The maintainer does that on GitHub; the change only has to push to that branch without force.
- Running evals on fork PRs.
- Adding new eval tasks or changing the existing ones.
- A nightly or scheduled run (the runs happen on the maintainer's machine, when the maintainer starts them).
- A chart or dashboard. The trend is the last-5 list in the PR comment, plus the stored results on the branch.

## Open questions
None
