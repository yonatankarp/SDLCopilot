# Spec: Risky changes wait for a human before auto-merge

| | |
|---|---|
| Ticket | `t-mxufp2rf-754a` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Today the lab merges any open PR on its own once CI and review pass. A one-line docs fix and a change to the lab's own permission rules (`src/core/permissions.ts`) go through the same way. The owner wants changes to a configurable set of risky paths to stop at "Ready to merge" and wait for a human, so the most sensitive code never lands without a person deciding.

## Requirements
**Setting**
- R1. A setting, `RISKY_PATHS`, lists risky paths as comma-separated globs matched against repo-relative file paths (for example `src/core/permissions.ts` or `src/**/sandbox*.ts`). Spaces around entries are ignored and empty entries are dropped.
- R2. If `RISKY_PATHS` is not set, the default list is the lab's own permission, sandbox and runner files: `src/core/permissions.ts`, `src/features/checks/sandbox.ts`, `src/core/runner.ts`. If it is set, even to an empty value, it replaces the default. An empty value means no path is risky, so auto-merge works as it does today.
- R3. The same list applies to every repository the lab ships to. A path that doesn't exist in a repo just never matches.
- R4. The setting is documented in the configuration guide with the other settings: its default and its syntax. The shipping guide explains the hold.

**Detecting a risky PR**
- R5. A PR is risky when any file it changes compared with its base branch matches a risky glob. The changed files are the PR's own file list as GitHub reports it: added, modified or deleted files, plus both the old and the new path of a renamed file. Files that only arrive by merging the base branch into the PR branch don't count.
- R6. The lab checks for risky paths again every time it would otherwise auto-merge, using the PR's current head commit. If a later commit removes every risky change, the PR is no longer risky and auto-merges as usual. If a later commit adds a risky change, the PR is held.
- R7. If the lab can't read the PR's changed files, or can't be sure the list is complete, it does not merge on that poll. It adds one note to the ticket saying why and tries again on the next poll. It never merges a PR it couldn't check.

**Holding**
- R8. When a risky PR reaches the point where the lab would merge it (CI passed, mergeable, not a draft), the lab does not merge it. Instead the ticket goes to the board's "Needs you" column with the label "Ready to merge". It shows which changed files matched, at least the first few by name plus a count of any others.
- R9. The ticket's timeline gets one note when the hold starts, naming the matched files. Later polls of the same head commit don't add more notes.
- R10. While a PR is held, the lab keeps watching it as it does an open PR. New trusted comments start a fix run. Failed CI starts a CI-fix run, within the same limits as today (the run cap and the same-commit rule). A base branch that is behind or conflicting is merged in. Once the PR's new head is green again, R6 and R8 apply again, so it waits again and is never auto-merged.
- R11. The board's summary line for an open risky PR does not say "merges when green". It says the PR will wait for you when green, so the user knows ahead of time that it won't merge on its own.

**Releasing**
- R12. A held ticket offers a Merge action. When you use it, the lab merges the PR, but only if the head commit is still the one that went green and was held. If the head changed, CI is no longer passing, or GitHub refuses the merge, nothing is merged and you see a message saying why.
- R13. A merge made from the Merge action is handled like a lab merge today: there is a timeline note saying a person approved it, the base-branch CI watch starts on the merge commit, the worktree and branch are cleaned up, and the ticket ends as Merged.
- R14. The Merge action is not blocked by a base-branch CI pause, because the human is deciding. If base CI is paused for that branch, the held ticket shows that fact before you merge.
- R15. If you merge or close the held PR on GitHub yourself, the lab notices on its next poll and cleans up as it does today (Merged or PR closed).
- R16. The Merge action is offered only for a held PR. It is not offered for a draft (Hold), or for a PR that isn't open. If it's called anyway, it is refused with a message.

**Unchanged**
- R17. Non-risky PRs behave exactly as today. PRs with no CI are never merged by the lab, as today. Local merges for non-GitHub repos are not affected.

## Acceptance criteria
- AC1. Given `RISKY_PATHS` is unset, when an open PR changes `src/core/permissions.ts` and its CI passes, then the lab does not call merge. The ticket shows "Ready to merge" in "Needs you", the matched file is `src/core/permissions.ts`, and there is exactly one hold note even after several polls.
- AC2. Given `RISKY_PATHS` is unset, when the same happens with only `src/features/checks/sandbox.ts` changed, then the PR is held. The same is true with only `src/core/runner.ts` changed.
- AC3. Given `RISKY_PATHS` is unset, when an open PR changes only `README.md` and CI passes, then the lab merges it as today.
- AC4. Given `RISKY_PATHS=""`, when a PR changes `src/core/permissions.ts` and CI passes, then the lab merges it.
- AC5. Given `RISKY_PATHS="docs/**/*.md, src/**/secret*.ts"`, then a PR changing `docs/guide/a.md` is held, and so is one changing `src/x/secret-store.ts`. A PR changing only `src/core/permissions.ts` is merged, because the default list is replaced.
- AC6. Given a PR that renames `src/core/permissions.ts` to `src/core/perms.ts`, then it is held, because the old path matches.
- AC7. Given a PR whose only risky file came in by merging the base branch (not in the PR's own file list), then it is not held.
- AC8. Given the PR's changed-files list can't be read (the gh call fails), when CI passes, then the lab does not merge. One note explains it, and a later poll where the list reads fine and has no risky file merges the PR.
- AC9. Given a held PR, when a trusted comment arrives, then a fix run starts. When that run's new head goes green, the PR is held again (the label is "Ready to merge" again and merge is not called). The run cap still applies.
- AC10. Given a held PR, when a later commit reverts the risky file so the PR no longer changes it, and CI passes, then the lab auto-merges it.
- AC11. Given a held PR whose head is unchanged and green, when you use Merge, then the PR is merged on that head commit. The timeline notes a human approval, a base-CI watch row exists for the merge, and the ticket is Merged.
- AC12. Given a held PR, when a new commit is pushed and you then use Merge, then nothing is merged and you see a message that the PR changed since it was held.
- AC13. Given a held PR and base CI paused for its base branch, then the ticket shows the pause, and Merge still merges the PR.
- AC14. Given a held PR that you merge on GitHub, then the next poll cleans up and the ticket ends as Merged. If you close it instead, it ends as PR closed.
- AC15. Given an open PR (draft or not) that isn't held, or a ticket with no PR, when Merge is called, then it is refused with a message and nothing is merged.
- AC16. Given an open risky PR with CI pending, then its board line does not contain "merges when green" and says it will wait for you. A non-risky PR's line still says "merges when green".
- AC17. The configuration guide lists `RISKY_PATHS` with its default list and glob syntax, and the shipping guide describes the hold and the Merge action.

## Non-goals
- Holding a PR based on the agent's own confidence, or on a separate plan-check pass (the "later" part of the issue).
- Different risky lists for each repository, or per-ticket overrides.
- Matching on the content of the diff (the security review's pattern matching already covers that). This feature looks only at file paths.
- Changing how non-GitHub repos are merged locally, or how a PR with no CI is handled.
- Requiring a GitHub review approval. The hold is a lab-side wait for the lab's user.

## Open questions
None
