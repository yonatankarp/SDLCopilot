# Review: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxwzquqb-d7c0` |
| Rounds | 1 |

## Round 1: 2 blocking, sent back to the build

2026-12-21 09:16:47 UTC · strong (high), opus

The change follows the plan closely. It adds `ci/audit.ts` with the planned exports and logic, the empty `.github/audit-allow.yml`, an `audit` job in `test.yml` (one job, no matrix, no `continue-on-error`, base lockfile fetched only on PRs), the `dependabot.yml` comment and `ci` in `tsconfig.json`. Every test the plan names is in `test/ci/audit.test.ts` and checks what the plan asks, often more. The one gap is AC12: the `main` ruleset doesn't list `audit` as a required check yet. The plan leaves that as a manual step for the owner after merge, so until it's done a red audit doesn't block merging.

### Acceptance criteria

- ✓ **AC1**: `ci/audit.ts`: `changedKeys` and `judge` (fails when `changed.has(name@version)`). Test `AC1: a PR adding a package with a high advisory fails and names it` covers a nested package and a direct one, and checks exit 1, the name, version, GHSA ID and `changed by this PR`.
- ✓ **AC2**: A version change yields a new `name@version` key in `changedKeys`. Test `AC2: …critical advisory fails` uses `x` 1.0.0 → 1.1.0 and gets exit 1.
- ✓ **AC3**: `judge` sets `fails: touched !== false`; the report puts those verdicts in the Warnings table as `already on the base branch`. Test `AC3` checks exit 0, no errors, the warning row and no Fails section.
- ✓ **AC4**: Without `--base-lock`, `changed` is null, so every finding fails. The workflow passes `--base-lock` only when `GITHUB_EVENT_NAME` is `pull_request`. Test `AC4` gets exit 1 and finds the ID in the Fails section.
- ✓ **AC5**: `parseAudit` keeps only `high` and `critical`. Test `AC5` checks exit 0, `No high or critical advisories.`, that neither ID appears, and that there are no errors or warnings.
- ✓ **AC6**: `judge` drops findings with an active entry (`today < expires`). Test `AC6` checks exit 0, no errors or warnings, and that the report doesn't contain the ID.
- ✓ **AC7**: Activity is a string compare, so an entry is inactive from its expiry day. Test `AC7`: expiry today on a PR-changed package gives exit 1; expiry yesterday on an unchanged package with `baseLock` null gives exit 1.
- ✓ **AC8**: `parseAllowlist` produces errors for an empty reason, missing expires, an invalid date and a duplicate ID, and `runAudit` exits 1 on any of them, even when the audit is unavailable. Test `AC8` has four subtests, each run in PR and nightly mode, and checks the entry number, the ID and the error text.
- ✓ **AC9**: `judge` returns `stale` entries, and `runAudit` adds them to warnings only. Test `AC9` checks exit 0 and the stale line in both the warnings and the report.
- ✓ **AC10**: `runAudit` treats a null or unparseable result, or a JSON `error`, as unavailable: it warns and exits 0. `main` maps spawn errors (including timeout) to null. Test `AC10` covers 3 inputs × PR/nightly; the CLI test covers the outage path end to end.
- ✓ **AC11**: `formatReport` tables have Package, Version, `[id](url)`, Severity, Title and Change, under Fails or Warnings sections, plus the accept instructions. Test `AC11` matches the exact rows and checks the `ALLOW_FILE`, `id`, `reason` and `expires` text. The CLI test checks the `::error` annotation and the step summary.
- ✗ **AC12**: The `main` ruleset isn't changed. The plan makes it a manual owner step after merge (Change 7), and nothing in the diff or the run shows it has been done.
- ✓ **AC13**: `test.yml` has an `audit` job with a fixed `runs-on: ubuntu-24.04` and no `strategy`, `continue-on-error` or job-level `if`. Test `AC13` checks all of this, plus the triggers, the PR-only base-lock step and that only one job runs `ci/audit.ts`.
- ✓ **AC14**: `AUDIT_ARGS` is `["audit","--json"]` with no `--omit`, and `lockPackages` ignores `dev`. Test `AC14` checks exit 1 for a `dev: true` entry and that `AUDIT_ARGS` has no `--omit` or `--only`.

### Planned tests

- ✓ **AC1: a PR adding a package with a high advisory fails and names it**: `test/ci/audit.test.ts`: nested `node_modules/a/node_modules/evil` plus a direct case; checks exit 1 and the name, version, ID and `changed by this PR`.
- ✓ **AC2: a PR bumping a package to a version with a critical advisory fails**: `x` 1.0.0 → 1.1.0, critical, exit 1.
- ✓ **AC3: an advisory on a package the PR didn't change only warns**: Checks exit 0, the warning row with `already on the base branch` and no `Fails the check`.
- ✓ **AC4: without a base lock (push, nightly, manual) any high advisory fails**: `baseLock: null` gives exit 1, with the ID in the Fails section.
- ✓ **AC5: moderate and low advisories are ignored**: Checks exit 0, `No high or critical advisories.`, and that neither ID is in the report.
- ✓ **AC6: an accepted advisory with a future expiry neither fails nor warns**: Expiry 2099-01-01; checks exit 0, empty errors and warnings, and that the ID isn't in the report.
- ✓ **AC7: an expired acceptance fails again on a PR and on nightly**: Expiry `TODAY` on a PR and `2026-12-20` with a null base both give exit 1.
- ✓ **AC8: malformed accept-list entries fail on PR and nightly runs**: Four subtests (empty reason, missing expires, `2026-13-45`, duplicate ID), each with a base lock and with null; checks exit 1 and that the entry and ID are named.
- ✓ **AC9: an accept-list entry matching nothing is reported stale but passes**: Checks exit 0 and `Stale accept-list entry GHSA-…` in both the warnings and the report.
- ✓ **AC10: an unreachable registry passes with a warning on PR and nightly**: Error JSON, null and `not json`, each in PR and nightly mode; checks exit 0 and `did not run`.
- ✓ **AC11: the failure report lists every field and how to accept**: Matches the exact table rows (link, severity, title, change) and checks the `ALLOW_FILE`, `id`, `reason` and `expires` text.
- ✓ **AC14: a new devDependency with a high advisory fails, and npm audit omits nothing**: A `dev: true` lock entry gives exit 1; `AUDIT_ARGS` has no `--omit` or `--only`.
- ✓ **lockPackages reads scoped and nested package names**: Covers `@s/p` and the nested `b`.
- ✓ **CLI: exit code, stdout report and step summary**: Spawns `process.execPath ci/audit.ts` with all the flags: status 1, an `::error title=Dependency audit::evil@1.0.0` line and `## Dependency audit` in the summary file. The outage run gives status 0 and `::warning`.
- ✓ **the committed accept list is valid**: `parseAllowlist` of `.github/audit-allow.yml` returns no errors.
- ✓ **AC13: the audit is one non-matrix, required-to-pass job on every trigger**: Parses `test.yml` and checks the 4 triggers, the job's `name`, that it has no `strategy`, `continue-on-error` or `if`, that `runs-on` is a string, the audit step and the PR base-lock step, and that no step runs with `--omit`.

### Blocking

- **AC12 not done yet: `audit` isn't a required check in the `main` ruleset**: No file in the diff can do this, and the plan leaves it as manual Change 7 (repo admin, after merge). Until it's done, a failing audit doesn't block merging or Dependabot's auto-merge. The `dependabot.yml` comment already says the audit is required, so for now it overstates. To close it, after merge run `gh api repos/yonatankarp/SDLCopilot/rulesets`, then a `PUT …/rulesets/<id>` that adds `audit` (from the `test` workflow) to `required_status_checks`. Check it with `gh api …/rulesets/<id> --jq '.rules[]|select(.type=="required_status_checks")'`. The ticket isn't done until this output lists `audit`.
- **AC12 is missing**: The `main` ruleset isn't changed. The plan makes it a manual owner step after merge (Change 7), and nothing in the diff or the run shows it has been done.

### Suggestions

- **`import.meta.main` needs Node ≥ 24.2, but `package.json` allows any Node 24** (`ci/audit.ts`): `engines` is `>=24`. On Node 24.0 or 24.1, `import.meta.main` is undefined, so `node ci/audit.ts` does nothing and exits 0. A local or `checkCommand` run would then pass without auditing anything. CI uses the latest 24.x, so it isn't affected. A fix is either to raise `engines` to `>=24.2` or to compare `import.meta.filename` with `process.argv[1]`.
- **The report goes to stdout without guarding against workflow commands** (`ci/audit.ts`): `console.log(result.report)` prints text from the repository and the registry. That includes accept-list IDs in the `entry i (id)` labels, which aren't passed through `oneLine`, and lockfile-derived package names. A quoted YAML `id` containing a newline could start a line with `::…::` and be read as a workflow command. Annotations are already flattened to one line, but the report isn't. Wrapping the report in `::stop-commands::<random token>` … `::<token>::`, or flattening the IDs in the labels, would close this. The risk is low because the PR author already controls the repository and the job's token is read-only.
