# Spec: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxwzquqb-d7c0` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
CI runs only typecheck and tests. Nothing stops a pull request that adds or upgrades to a dependency with a known high or critical vulnerability. This includes Dependabot PRs, which merge themselves once the required checks pass. We want a dependency audit that blocks those PRs. It must not turn unrelated PRs red when a new advisory is published against a dependency that is already on `main`.

## Requirements
R1. CI runs a dependency audit on every pull request, on every push to `main`, on the nightly scheduled run and on manual runs. It audits the whole installed dependency tree: runtime and dev dependencies, direct and transitive.

R2. Only advisories rated **high** or **critical** count. Low and moderate advisories never fail the audit and are not reported.

R3. On a pull request, a package counts as "changed by the PR" if its exact name and version are in the PR's lockfile but not in the base branch's lockfile. That covers new packages and version changes, direct or transitive.

R4. On a pull request, the audit **fails** if any changed package has a high or critical advisory that isn't accepted (R7).

R5. On a pull request, high or critical advisories on packages the PR did **not** change are shown as **warnings** and never fail the check.

R6. On non-PR runs (push to `main`, nightly, manual), the audit **fails** if any package in the tree has a high or critical advisory that isn't accepted. Nobody owns these runs as "their PR", so new advisories on existing dependencies get noticed here.

R7. Specific advisories can be accepted through a list committed in the repository. Each entry needs:
  - the advisory ID (for example `GHSA-xxxx-xxxx-xxxx`)
  - a reason, which can't be empty
  - an expiry date

An accepted advisory doesn't fail the audit or produce a warning until its expiry date passes. It is accepted wherever it appears, in any package and at any version.

R8. On or after its expiry date, an entry no longer counts. The advisory is treated as not accepted again, under R4, R5 and R6.

R9. If the list has a malformed entry (no ID, empty reason, no expiry date or an invalid one, or a duplicate ID), the audit fails on every run and names the bad entry. A bad list is a mistake in the repository, not a flaky result.

R10. An accepted entry that matches no current finding is reported as a warning ("stale, can be removed"). It never fails the audit.

R11. If the audit can't get advisory data (registry down, network error, timeout), the check **passes** with a visible warning that the audit did not run. This applies to every kind of run. Dependabot and the next nightly run are the second line of defence.

R12. When the audit fails or warns, its output lists every finding without anyone digging through raw logs. Each finding shows:
  - package name and version
  - advisory ID and severity
  - advisory title or link
  - whether the PR changed the package or it was already there
  - whether it fails the check or is only a warning

A failure also says how to accept an advisory (where the list is and which fields it needs).

R13. The audit is its own named check. It runs once per run, not once per OS in the test matrix. It is not optional, like the Windows leg is. It is added to the required checks in the `main` ruleset, so a failing audit blocks merging, including Dependabot's auto-merge.

R14. Dependabot PRs follow the same rules as any other PR. There is no exemption.

## Acceptance criteria
AC1. **Given** a PR that adds a package (directly or transitively) at a version with a high advisory, **when** CI runs, **then** the audit check fails and names that package, version and advisory ID.

AC2. **Given** a PR that only bumps an existing package to a version with a critical advisory, **when** CI runs, **then** the audit check fails.

AC3. **Given** a PR that doesn't touch the lockfile (or doesn't change the affected package), while `main` already has a package with a high advisory, **when** CI runs, **then** the audit check passes and the run shows that advisory as a warning, marked as already present.

AC4. **Given** the same tree as AC3, **when** the nightly run, a manual run or a push to `main` runs, **then** the audit check fails and lists the advisory.

AC5. **Given** a PR that adds a package with only a moderate (or low) advisory, **when** CI runs, **then** the audit check passes and that advisory is not reported.

AC6. **Given** the AC1 PR plus an accept-list entry for that advisory ID, with a reason and an expiry date in the future, **when** CI runs, **then** the audit check passes and the advisory is not shown as a failure or a warning.

AC7. **Given** an accept-list entry whose expiry date is today or earlier, **when** CI runs on a PR that changed the affected package, **then** the audit fails. **When** the nightly run runs with that package untouched, **then** it also fails.

AC8. **Given** an accept-list entry with an empty reason, no expiry, an unparseable expiry date, or a duplicate ID, **when** CI runs (PR or nightly), **then** the audit fails and names the bad entry. Each of these cases is checked separately.

AC9. **Given** an accept-list entry whose advisory matches nothing in the tree, **when** CI runs, **then** the audit passes and warns that the entry is stale.

AC10. **Given** the advisory registry can't be reached, **when** CI runs on a PR, **then** the audit check passes and the run shows a warning that the audit did not run. The same holds when the nightly run hits the same condition.

AC11. **Given** a failing audit, **when** a developer opens the check, **then** each finding shows all the fields in R12, along with instructions for accepting an advisory.

AC12. **Given** the `main` ruleset, **when** you list its required checks, **then** the audit check is one of them. **Given** a Dependabot PR that fails the audit, **then** auto-merge does not merge it.

AC13. **Given** a nightly run (three OSes), **when** it finishes, **then** the audit check appears exactly once, not once per OS.

AC14. **Given** a PR that adds a package with a high advisory in `devDependencies` only, **when** CI runs, **then** the audit check fails.

## Non-goals
- Automatically fixing or upgrading vulnerable packages. Dependabot already does that.
- Auditing GitHub Actions versions or anything that isn't an npm dependency.
- License checks or other supply-chain policies (typosquatting, install scripts, provenance).
- Opening issues or sending notifications when the nightly audit fails, beyond the failed run itself.
- Accepting advisories per package or per version. Acceptance is by advisory ID only.

## Open questions
None
