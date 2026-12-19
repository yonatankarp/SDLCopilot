# Spec: Propose CLAUDE.md and skill changes from each merged ticket

| | |
|---|---|
| Ticket | `t-mxlx6jlt-2eac` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

Each ticket starts with no memory of earlier ones. When something goes wrong on a ticket (review findings, failed checks, CI fixes, PR comments, questions the user answered), the fix stays on that ticket, so the next build can make the same mistake. Today the only way to turn those lessons into lasting repo instructions is a manual retro, as was done for #26 and #27. The lab should propose these instruction changes itself, and the user stays the only one who can approve them.

## Requirements

**Trigger**

R1. When a ticket is merged, a short retro run starts for that ticket. This applies to a merged pull request and to a local Merge. It does not apply to a closed, cancelled, failed or interrupted ticket.

R2. The retro is on by default. A setting turns it off for all repositories. When it is off, nothing happens after a merge.

R3. Tickets that the retro itself created never trigger another retro.

R4. If the ticket's record has no friction signals, no retro run starts and no model cost is spent. A friction signal is any one of:
- a review finding;
- a failed local check;
- a CI fix run;
- a PR review comment the agent addressed;
- a question the agent asked that the user answered;
- a follow-up message from the user;
- a spec or plan the user sent back with feedback;
- a conflict-resolution run.

**What the retro reads and may propose**

R5. The retro reads only the merged ticket's own record:
- the intent, spec, plan, review and checks documents;
- the approvals and feedback;
- the answered questions and follow-ups;
- the PR comments the agent addressed;
- the CI failures and their fixes.

It also reads the repo's current CLAUDE.md (with its @imports) and its skills, as they are on the default branch, so it can see what is already there.

R6. A proposal may only change files that hold the repo's own instructions: the CLAUDE.md file, the files CLAUDE.md @imports, and the repo's skills. It never changes the user's own instructions (such as ~/.claude/CLAUDE.md), code, tests, settings or anything else.

R7. A proposal is small: at most 3 changes. Each change is one short item, such as a rule, a command or a pitfall, of a few lines at most.

R8. Every proposed change has evidence. The evidence names the record entries that motivated the change (for example "review finding 2", "CI failure on commit abc123: <job>", "PR comment by @user") and quotes or summarises them faithfully. A change with no evidence in the record is not proposed.

R9. The retro does not propose a change when either of these is true:
- the existing instructions already state the same thing;
- an earlier retro proposal for the same repo that is still waiting for a decision already covers it.

R10. The retro may conclude that nothing is worth proposing, even when friction signals exist (for example a one-off flaky CI run). In that case no ticket is created.

R11. Proposals never contain credentials, tokens, passwords or other secrets, even if they appear in logs or comments in the record.

**Delivery and approval**

R12. When the retro has something to propose, a new ticket is created for the same repository. It appears on the board under **Needs you**. Its title shows that it is an instruction proposal and names the source ticket.

R13. The proposal ticket shows the proposal the way a spec is shown. For each change it shows:
- the target file;
- the exact text to add or change;
- a one-line reason;
- the evidence.

It also links to the source ticket.

R14. The user can do one of three things with a proposal:
- **Approve** it.
- **Send it back with feedback.** The proposal is revised under the same rules (R6 to R11) and shown again.
- **Reject** it. The ticket stops and no files change.

R15. On approval, the lab applies exactly the approved changes on the proposal ticket's own branch and ships them through the normal ship flow: a PR for GitHub repos, the Merge button for other repos. The proposal's evidence goes into the PR description or merge record. Any later review comments or CI handling follow the existing ship rules.

R16. Nothing ever writes instruction changes directly to the default branch or main. The only path to a change is through an approved proposal ticket and its normal ship.

**Errors and edge cases**

R17. If the retro run fails, for example with a model error or an unreadable record, the merged source ticket is unaffected and stays merged. No proposal ticket is created. The failure can be seen in the source ticket's Debug record.

R18. A retro run that is still in progress when the source ticket's worktree is cleaned up still completes. It relies only on the record, not on the worktree.

R19. If the repo has no CLAUDE.md, a proposal may create one at the repo root.

R20. A proposal may add to or change an existing skill. It does not create new skills.

R21. Retro runs and proposal tickets count toward the day's spend shown in the header. The retro's model tier and effort follow the same per-phase model settings as other phases.

## Acceptance criteria

AC1. Given the retro setting is on and a ticket merges whose record includes a review finding, then a retro run starts for that ticket.

AC2. Given a ticket merges with none of the friction signals listed in R4, then no retro run starts, no model cost is recorded, and no proposal ticket appears.

AC3. Given the retro setting is off, when any ticket merges, then no retro run starts.

AC4. Given a ticket is closed on GitHub without merging, or is cancelled, then no retro run starts.

AC5. Given a proposal ticket created by a retro is approved and merged, then no retro run starts for it.

AC6. Given a merged ticket had a CI failure fixed by changing Windows path handling in a test, when the retro proposes a pitfall about cross-OS paths, then the proposal ticket shows:
- the target file;
- the exact line;
- a reason;
- evidence that names that CI failure (job and commit) and the fix.

AC7. Given the retro produces any proposal, then it has at most 3 changes, each targets only CLAUDE.md, an @imported file or an existing repo skill, and each has at least one evidence entry from the source ticket's record.

AC8. Given the repo's CLAUDE.md already says "Run `npm test` before committing", when the source ticket's friction was a forgotten test run, then the retro does not propose that rule again.

AC9. Given an earlier proposal for the same repo that adds rule X is still in Needs you, when a later retro would propose rule X, then it does not propose it again.

AC10. Given the retro decides nothing is worth proposing, then no ticket is created. The source ticket's Debug record shows the retro ran and proposed nothing.

AC11. Given a proposal is in Needs you, when the user clicks Reject, then the ticket stops and the repository's files are unchanged.

AC12. Given a proposal is in Needs you, when the user sends feedback ("drop change 2"), then the revised proposal is shown without change 2 and is waiting for approval again.

AC13. Given the user approves a proposal for a GitHub repo, then a PR opens that contains only the approved instruction-file changes, with the evidence in its description. The default branch is unchanged until that PR is merged.

AC14. Given the user approves a proposal for a non-GitHub repo, then the ticket offers the Merge button, and nothing is merged until the user clicks it.

AC15. Given the source ticket's CI log contains a token-like string, when the retro proposes a change based on that failure, then the proposal text and its evidence do not contain the token.

AC16. Given the retro run fails, then the source ticket still shows as merged in Done this week, no proposal ticket exists, and the source ticket's Debug record shows the failure.

AC17. Given a proposal is generated, then it never targets the user's ~/.claude/CLAUDE.md, code files, tests or settings.

## Non-goals

- Weekly or cross-ticket batching, and spotting patterns across several tickets.
- Proposing changes to the user's own instructions (~/.claude/CLAUDE.md) or to anything else outside the repo.
- Creating new skills, or changing repo settings, hooks or permissions.
- Applying any change automatically, without the user's approval.
- Running retros on tickets that were not merged.
- A per-repository on/off setting (the setting covers all repositories).
- A manual "run retro now" action on older merged tickets.

## Open questions

None.
