# Plan: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxwzquqb-d7c0` |
| State | approved |
| Checks | `npx tsc && npm test && node ci/audit.ts` |
| Versions | 1 |

## Plan

## Goal
Add an `audit` job to CI. It runs `npm audit` through a small script. On pull requests it fails only on high or critical advisories in packages the PR added or changed, and shows the rest as warnings. On push, nightly and manual runs it fails on any high or critical advisory. Specific advisories can be accepted through a committed list with an ID, a reason and an expiry date. If the registry can't be reached, the check passes with a warning.

## Changes

1. **`tsconfig.json`**: add `"ci"` to `include` (it becomes `["src", "test", "evals", "ci"]`), so `npx tsc` type-checks the new script.

2. **`.github/audit-allow.yml`** (new): the list of accepted advisories. It starts empty:
   ```yaml
   # Advisories the dependency audit (ci/audit.ts) accepts. Each entry needs:
   #   id:      the advisory ID, e.g. GHSA-xxxx-xxxx-xxxx (shown in the audit report)
   #   reason:  why it is safe to accept for now (not empty)
   #   expires: YYYY-MM-DD; from that day on the advisory fails the audit again
   # Example:
   #   - id: GHSA-xxxx-xxxx-xxxx
   #     reason: only reachable from a dev script we never run in CI
   #     expires: 2027-03-01
   accepted: []
   ```

3. **`ci/audit.ts`** (new). It runs with Node 24's type stripping, imports `parse` from `yaml`, and imports `spawnSync`, `parseArgs` and `fs` from Node. Exports:
   - `export const AUDIT_ARGS = ["audit", "--json"]`. There is no `--omit`, so dev dependencies are audited (R1). Severity is filtered in code, not with `--audit-level`, so every advisory is in the JSON.
   - `export const ALLOW_FILE = ".github/audit-allow.yml"`.
   - Types:
     - `Finding { name: string; version: string; id: string; severity: "high" | "critical"; title: string; url: string }`
     - `AllowEntry { id: string; reason: string; expires: string }`
     - `Verdict { finding: Finding; changed: boolean | null; fails: boolean }`. `changed` is null outside PR mode.
     - `Result { exitCode: 0 | 1; report: string; errors: string[]; warnings: string[] }`. `errors` and `warnings` are one-line strings, used for annotations.
   - `lockPackages(lock: unknown): Map<string, { name: string; version: string }>`. Reads lockfile v2/v3 `packages`. It keeps every key that contains `node_modules/` and whose entry has a string `version`. The name is the part after the last `node_modules/` (this handles `@scope/pkg`). The root `""` key and links are skipped. Input that isn't an object, or has no `packages`, gives an empty map.
   - `changedKeys(headLock: unknown, baseLock: unknown): Set<string>`. Returns the `name@version` keys of head that are not in base. If base has no packages, every head key counts as changed (R3).
   - `parseAudit(json: string, headLock: unknown): Finding[] | null`. Returns `null` (audit unavailable) when the JSON doesn't parse, when it has a top-level `error`, or when `vulnerabilities` isn't an object. For each vulnerability `v`, it takes each object `via` entry where `via.name === v.name` and `via.severity` is `high` or `critical`. String `via` entries are transitive pointers and are skipped. For each path in `v.nodes`, it looks the path up in `lockPackages(headLock)` to get the version; if the path isn't there, it uses `v.range`. The ID is the `GHSA-[\w-]+` match in `via.url`, or else `npm-${via.source}`. The title is `via.title`. Results are deduplicated by `name@version|id`.
   - `parseAllowlist(text: string | null): { entries: AllowEntry[]; errors: string[] }`. Null text (no file) gives no entries and no errors. A YAML parse error gives the error `"audit-allow.yml: <message>"`. A missing or null `accepted` means an empty list; if it isn't an array, the error is `"accepted must be a list"`. Each entry `i` (counting from 1) is checked and gets these errors:
     - not a mapping: `"entry <i>: not a mapping"`
     - `id` is not a non-empty string: `"entry <i>: missing id"`
     - `reason` is not a non-empty string after trimming: `"entry <i> (<id>): reason is empty"`
     - `expires` is missing: `"entry <i> (<id>): expires is missing"`
     - `expires` is not a string matching `^\d{4}-\d{2}-\d{2}$` that round-trips through `new Date(s + "T00:00:00Z").toISOString().slice(0,10)`: `"entry <i> (<id>): expires '<v>' is not a YYYY-MM-DD date"`
     - an ID seen before: `"entry <i>: duplicate id <id>"`

     Only valid entries go into `entries`.
   - `judge(findings: Finding[], changed: Set<string> | null, entries: AllowEntry[], today: string): { verdicts: Verdict[]; stale: AllowEntry[] }`. An entry is active when `today < entry.expires` (string compare on YYYY-MM-DD), so it is inactive from the expiry date on (R8). A finding whose `id` has an active entry is dropped. For every other finding:
     - `changed` is `changed === null ? null : changed.has(name@version)`
     - `fails` is `changed === null || changed.has(name@version)`

     `stale` lists the entries (active or expired) whose `id` matches no finding (R10).
   - `formatReport(verdicts, stale, unavailable: string | null, allowErrors: string[]): string`. Markdown, in this order:
     1. `## Dependency audit`
     2. If there are allowlist errors: `### Accept list errors`, with one bullet per error.
     3. If there are failing verdicts: `### Fails the check`, as a table `| Package | Version | Advisory | Severity | Title | Change |`. The Advisory cell is `[id](url)`. The Change cell is `changed by this PR`, `already on the base branch` or `—` (non-PR).
     4. If there are warning verdicts, stale entries or `unavailable`: `### Warnings (don't fail the check)`, containing the same table for warning verdicts, `Stale accept-list entry <id>: matches no finding, can be removed` bullets, and `The dependency audit did not run: <unavailable>`.
     5. If anything fails: the line ``To accept an advisory, add it to `.github/audit-allow.yml` with `id`, `reason` and `expires` (YYYY-MM-DD).``
     6. If there is nothing at all: `No high or critical advisories.`
   - `runAudit(input: { auditJson: string | null; headLock: unknown; baseLock: unknown | null; allowText: string | null; today: string; failure?: string }): Result`.
     - It parses the allowlist first.
     - If `auditJson` is null, or `parseAudit` returns null, the audit is unavailable. The reason is `input.failure`, or `"npm audit returned no usable result"`. In that case there are no verdicts, it warns, and the exit code is 0 unless the allowlist has errors (R9, R11).
     - Otherwise, `changed` is `baseLock === null ? null : changedKeys(headLock, baseLock)`, and it calls `judge`.
     - `exitCode` is 1 if there are allowlist errors or any verdict with `fails`.
     - `errors` holds the allowlist errors plus one line per failing verdict: `"<name>@<version>: <id> (<severity>) <title> <url>"`.
     - `warnings` holds the same format for warning verdicts, plus the stale lines and the unavailable line.
   - `main(argv: string[]): number`. Uses `parseArgs` with these options:
     - `--lock` (default `package-lock.json`)
     - `--base-lock` (optional; when present the run is in PR mode; a missing or unparseable file is read as `{}`)
     - `--allow` (default `ALLOW_FILE`; a missing file is read as null)
     - `--audit-json` (read this file instead of running npm; used by the tests)
     - `--today` (default: the UTC date `new Date().toISOString().slice(0,10)`)

     Without `--audit-json`, it runs `spawnSync("npm", AUDIT_ARGS, { encoding: "utf8", maxBuffer: 64 << 20, timeout: 120_000 })`. A spawn `error` gives `auditJson = null` with `failure = error.message`. A non-zero exit is normal, because npm exits 1 when it finds anything, so stdout is used either way. Then `main`:
     - prints `report` to stdout
     - appends it to `process.env.GITHUB_STEP_SUMMARY` when that variable is set
     - prints `::error title=Dependency audit::<line>` for each error and `::warning title=Dependency audit::<line>` for each warning
     - returns `exitCode`

     The file ends with `if (import.meta.main) process.exitCode = main(process.argv.slice(2));`.

4. **`.github/workflows/test.yml`**:
   - Add a job `audit` with `name: audit`, `runs-on: ubuntu-24.04`, no `strategy` and no `continue-on-error`. Its steps are `actions/checkout@v7`, `actions/setup-node@v7` (node 24, cache npm), then `npm ci`.
   - Add a step `Base branch lockfile (pull requests)` with `if: github.event_name == 'pull_request'` and `env: BASE_REF: ${{ github.base_ref }}`. It runs:
     ```sh
     git fetch --depth=1 origin "$BASE_REF"
     git show FETCH_HEAD:package-lock.json > "$RUNNER_TEMP/base-lock.json" || echo '{}' > "$RUNNER_TEMP/base-lock.json"
     ```
   - Add a final step `Dependency audit` that runs:
     ```sh
     if [ "$GITHUB_EVENT_NAME" = pull_request ]; then node ci/audit.ts --base-lock "$RUNNER_TEMP/base-lock.json"; else node ci/audit.ts; fi
     ```
   - Add a comment above the job: high and critical only; on PRs it fails only for packages the PR changes; elsewhere it fails on everything; the accept list is in `.github/audit-allow.yml`; a registry outage only warns.
   - Update the header comment to mention the audit.

5. **`.github/workflows/dependabot.yml`**: change the comment "the checks main requires (the test jobs)" to "(the test jobs and the dependency audit)".

6. **`test/ci/audit.test.ts`** (new; there is no earlier test file for this feature). It has small local fixture builders:
   - `lock(pkgs: Record<string, string>)` builds `{ packages: { "": {}, [path]: { version } } }`.
   - `audit(vulns: Array<{ name, nodes, via: Array<{ id, severity, title? }> }>)` builds npm audit JSON with `url: https://github.com/advisories/<id>`.

   Tests:
   - `AC1: a PR adding a package with a high advisory fails and names it`. The head lock has `node_modules/a/node_modules/evil@1.0.0` and the base lock doesn't. Expect `exitCode` 1, and the report contains `evil`, `1.0.0`, the GHSA ID and `changed by this PR`.
   - `AC2: a PR bumping a package to a version with a critical advisory fails`. The base has `x@1.0.0` and the head has `x@1.1.0` (critical). Expect exit 1.
   - `AC3: an advisory on a package the PR didn't change only warns`. The same `y@2.0.0` is in both locks, with a high advisory. Expect exit 0, the warning section contains `y` and `already on the base branch`, and there is no "Fails the check" section.
   - `AC4: without a base lock (push, nightly, manual) any high advisory fails`. The same input with `baseLock: null`. Expect exit 1.
   - `AC5: moderate and low advisories are ignored`. A new package has a moderate advisory and another has a low one. Expect exit 0, and the report says `No high or critical advisories.` and doesn't contain either ID.
   - `AC6: an accepted advisory with a future expiry neither fails nor warns`. The AC1 input plus an entry expiring `2099-01-01`. Expect exit 0, and neither `warnings` nor the report contains the ID.
   - `AC7: an expired acceptance fails again on a PR and on nightly`. Expiry `2026-12-21` with today `2026-12-21` (expires today) gives exit 1 for the changed package in PR mode. Expiry `2026-12-20` on an unchanged package with `baseLock: null` also gives exit 1.
   - `AC8: malformed accept-list entries fail on PR and nightly runs`. Four subtests: an empty reason, a missing expires, `expires: 2026-13-45`, and a duplicate ID. Each runs with `baseLock` set and with `null`, and with no findings. Expect exit 1 every time, and `errors` names the entry (`entry 1`, and the ID where there is one).
   - `AC9: an accept-list entry matching nothing is reported stale but passes`. Expect exit 0 and the warning contains `Stale accept-list entry GHSA-…`.
   - `AC10: an unreachable registry passes with a warning on PR and nightly`. With `auditJson` set to `{"error":{"code":"ENOTFOUND","summary":"…"}}`, with `auditJson: null`, and with the text `not json`, each in PR mode and with a null base. Expect exit 0 and a warning containing `did not run`.
   - `AC11: the failure report lists every field and how to accept`. Expect the report to contain the package, version, `[GHSA…](https://github.com/advisories/GHSA…)`, `high`, the title, `changed by this PR` and `.github/audit-allow.yml` with `id`, `reason` and `expires`.
   - `AC14: a new devDependency with a high advisory fails, and npm audit omits nothing`. The lock entry has `dev: true`. Expect exit 1, and `AUDIT_ARGS` contains no argument starting with `--omit` or `--only`.
   - `lockPackages reads scoped and nested package names`. Covers `node_modules/@s/p` and `node_modules/a/node_modules/b`.
   - `CLI: exit code, stdout report and step summary`. Writes fixtures to `fs.mkdtempSync`, spawns `process.execPath ci/audit.ts --lock … --base-lock … --allow … --audit-json … --today 2026-12-21` with `GITHUB_STEP_SUMMARY` pointing at a temp file. Expects status 1, stdout containing `::error title=Dependency audit::`, and the summary file containing `## Dependency audit`. A second spawn with error JSON gives status 0 and `::warning`.
   - `the committed accept list is valid`. `parseAllowlist` of `.github/audit-allow.yml` gives no errors.
   - `AC13: the audit is one non-matrix, required-to-pass job on every trigger`. Parses `.github/workflows/test.yml` with `yaml`. Expects `on` to have `pull_request`, `push`, `schedule` and `workflow_dispatch`. `jobs.audit` exists, has `name` `audit`, has no `strategy` and no `continue-on-error`, and its `runs-on` is a plain string. It has a step whose `run` contains `node ci/audit.ts` and `--base-lock`, and a step whose `if` is `github.event_name == 'pull_request'` that writes `base-lock.json`. No step in the file has a `run` containing `--omit`.

7. **`main` ruleset** (a manual step for the repo owner after merge; no file changes it). Add the required status check `audit` from the `test` workflow, using the GitHub UI or:
   ```sh
   gh api repos/yonatankarp/SDLCopilot/rulesets
   ```
   to find the ID, then a `PUT …/rulesets/<id>` with `audit` added to `required_status_checks`. Confirm with:
   ```sh
   gh api repos/yonatankarp/SDLCopilot/rulesets/<id> --jq '.rules[]|select(.type=="required_status_checks")'
   ```

## Verification
- `npx tsc && npm test` runs the new `test/ci/audit.test.ts` with the rest of the suite. Then `node ci/audit.ts` runs the real audit on the current tree.
- What proves each acceptance criterion:
  - AC1–AC11 and AC14: the unit tests of the same names in `test/ci/audit.test.ts`. AC11 is also covered by the CLI test (annotations and step summary).
  - AC13: the workflow test, which checks there is one `audit` job with no matrix and no `continue-on-error`.
  - AC12, first half: the `gh api …/rulesets/<id>` output lists `audit` after the manual ruleset step. Second half: Dependabot's auto-merge waits for the required checks, so a red `audit` blocks it. To check it once, open a throwaway PR that pins a version with a known high advisory and see the check go red and the merge blocked.
- In the first PR's Actions run, look at the `audit` job summary and the annotations.

## Risks and open questions
- **AC12 can't be done by the build.** Changing the ruleset needs repo admin rights. The owner must add `audit` as a required check after this merges (Change 7). Until then a red audit won't block merging.
- `npm audit`'s JSON shape (`vulnerabilities[].via[]`) is what npm 7+ prints. If npm changes it, `parseAudit` returns null and the check only warns (fails open, as agreed in R11).
- The nightly and push runs fail on any unaccepted high advisory that already exists. That is the intended signal, but it means `main` can go red overnight with no code change.
- If `main` already has a high or critical advisory, the first push run after merge goes red until someone fixes or accepts it.
- The audit step is also in `checkCommand`. In a sandbox without registry access it only warns and passes.

### CI only

- `npm test (REQUIRE_SANDBOX=1, bubblewrap sandbox)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; the check runs on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 and needs Playwright's Chromium download and the bubblewrap sandbox
- `node ci/audit.ts (with the base lockfile on PRs)` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04. The same command also runs in checkCommand, where it only warns if registry.npmjs.org can't be reached
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT and runs only on Dependabot PRs

## Visual check

Skipped: The ticket changes only CI configuration and a CI script; no UI changes

## Task list

1. **Audit logic, accept list and unit tests**: Changes 1, 2, 3 (everything except main's CLI wiring can be tested through runAudit) and the unit tests in Change 6 for AC1–AC11, AC14, lockPackages and the committed accept list (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC14) Check: `npx tsc && node --test test/ci/audit.test.ts`
2. **CLI entry point**: Change 3's main(): flags, the npm audit spawn, stdout report, step summary, ::error/::warning annotations and the exit code, plus the 'CLI: exit code, stdout report and step summary' test from Change 6 (AC10, AC11) Check: `npx tsc && node --test test/ci/audit.test.ts`
3. **CI job, workflow test and ruleset instructions**: Changes 4 and 5 (the audit job in test.yml and the dependabot comment), the AC13 workflow test from Change 6, and the manual ruleset step in Change 7 written down for the owner in the handoff (AC12, AC13, AC14) Check: `npx tsc && npm test`

## Plan check: handed to you

Most of the plan can be built as written. The audit script, the accept list, the unit tests and the workflow test cover AC1–AC11, AC13 and AC14. AC12 is not covered: it needs a manual ruleset change and a throwaway PR, both outside the worktree, and no test or check proves it. The check command also runs a live, unfiltered `npm audit`, so the build can fail for reasons the change didn't cause.

- ✓ **AC1**: Task 1: runAudit/changedKeys/parseAudit in ci/audit.ts; test 'AC1: a PR adding a package with a high advisory fails and names it' (nested transitive evil@1.0.0, checks name, version, GHSA ID, 'changed by this PR').
- ✓ **AC2**: Task 1: changedKeys by name@version; test 'AC2' with base x@1.0.0 and head x@1.1.0 (critical), expects exit 1.
- ✓ **AC3**: Task 1: judge marks unchanged findings as warnings; test 'AC3' expects exit 0, the warning section with 'already on the base branch', and no 'Fails the check' section.
- ✓ **AC4**: Task 1: baseLock null means non-PR mode, where every finding fails; test 'AC4'. The workflow passes --base-lock only on pull_request, and the AC13 workflow test checks that.
- ✓ **AC5**: Task 1: parseAudit keeps only high/critical; test 'AC5' expects exit 0, 'No high or critical advisories.' and neither ID in the report.
- ✓ **AC6**: Task 1: judge drops findings with an active entry; test 'AC6' (expires 2099-01-01) expects exit 0 and the ID absent from warnings and from the report.
- ✓ **AC7**: Task 1: an entry is active only while today < expires; test 'AC7' covers expiry today in PR mode on a changed package, and an expired entry with baseLock null on an unchanged package.
- ✓ **AC8**: Task 1: parseAllowlist errors make the exit 1 even with no findings; test 'AC8' has four separate subtests (empty reason, missing expires, 2026-13-45, duplicate), each run in PR and null-base mode.
- ✓ **AC9**: Task 1: judge returns stale entries, which become warnings; test 'AC9' expects exit 0 and 'Stale accept-list entry GHSA-…'.
- ✓ **AC10**: Tasks 1–2: a null or error parseAudit result means unavailable, which warns with exit 0; test 'AC10' covers error JSON, null and invalid JSON in PR and null-base mode. The CLI test checks status 0 and a ::warning annotation.
- ✓ **AC11**: Tasks 1–2: formatReport table plus accept instructions; test 'AC11' checks package, version, linked ID, severity, title, change status and the .github/audit-allow.yml fields. The fails/warns section and the CLI step summary and annotations are checked by the CLI test.
- ✗ **AC12**: Task 3 lists AC12, but nothing in the build changes or checks the ruleset. Change 7 is a manual PUT to the GitHub API by the owner after merge. The auto-merge half relies on a throwaway PR. No test or check command would fail without the change.
- ✓ **AC13**: Task 3: a separate `audit` job with no strategy and no continue-on-error; the 'AC13' workflow test parses test.yml and checks the triggers, the job shape, the --base-lock step and the PR-only base lockfile step.
- ✓ **AC14**: Task 1: AUDIT_ARGS has no --omit; test 'AC14' (dev: true lock entry, exit 1, no --omit/--only in AUDIT_ARGS). The workflow test checks that no step passes --omit.

### Problems

- Change 7 (main ruleset) acts outside the worktree: it calls `gh api` and does a `PUT …/rulesets/<id>` on the GitHub repo. The person must approve it now, or the plan must drop it. Until it is done, AC12 is not met and nothing in the build proves it.
- The Verification section asks for steps outside the worktree. It says to 'open a throwaway PR that pins a version with a known high advisory' and to inspect 'the first PR's Actions run'. Both mean pushing a branch and opening PRs, which the build can't do without the person. Approve them now or drop them.
- The final check command ends with `node ci/audit.ts`. That runs a real `npm audit` against the live advisory database in non-PR mode, which fails on any high or critical advisory anywhere in the tree. If the current dependencies already have one, or one is published during the build, the check fails for a reason the change didn't cause, and the result changes from day to day. Either drop it from the check command, or first confirm the current tree is clean and accept any existing advisories in .github/audit-allow.yml.
- The 'CI only' entry for `node ci/audit.ts (with the base lockfile on PRs)` gives 'different OS' as the reason. The script is plain Node and the check command runs it on macOS. What can't run here is the PR-mode wiring (GITHUB_EVENT_NAME, RUNNER_TEMP, `git fetch origin $BASE_REF`), not the OS. The reason should say that.
- The AC8 test's expectations contradict Change 3's error format for the duplicate case. The test expects `errors` to name `entry 1`, but the duplicate-ID error is reported on the second entry ('entry 2: duplicate id <id>'). Under CLAUDE.md's rule against changing a test to fit the code, this mismatch should be settled in the plan.
