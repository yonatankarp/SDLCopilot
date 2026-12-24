# Shipping

## What it does

Gets the finished work out of the ticket's worktree.

## When it happens

After the review passes.

## What you see and do

- The **Changes** section of the drawer shows the diff.
- A GitHub repo gets a pull request on its own.
- Any other repo gets a **Merge** button, which merges locally into a clean checkout on the branch the ticket started from.
- When the pull request is merged or closed, or after a local merge, the worktree is removed. A merged ticket's branch is deleted too, locally and on GitHub; a closed one's stays.
- A ticket that stopped and waits for you (Failed, Interrupted, a plan to approve) is still checked: if you merge its pull request on GitHub, it ends as **Merged** the same way. If the pull request is closed without merging, the ticket stays as it is.

## While the pull request is open

Every `PR_POLL_MIN` minutes the lab looks at each open pull request and does the first thing it needs:

1. **Behind or conflicting with its base branch:** the lab merges the base branch in and pushes. If that conflicts, the agent resolves the files and the lab commits the merge as soon as the run ends, before the checks and review, so they see only the ticket's change. A conflict marker left behind stops it, at "Ship failed".
2. **New review comments** from people with write access (PR comments, review bodies, line comments; not bots, and not an approval's "LGTM"): the agent addresses them. Comment on the PR to ask for a change.
3. **Failed CI:** if every failed job was only cancelled or timed out (a job's time limit, no runner free), the lab reruns those jobs once itself, with no agent run, and notes it. If the rerun is cancelled too (or the job can't be rerun), the ticket waits for you at "PR needs you", still with no agent run: rerun it or merge the pull request on GitHub, and the lab sees the merge. Otherwise the agent gets the failed jobs' logs and fixes the cause. It may adapt a test to another OS (paths, line endings), never what the test checks; the reviewer blocks that. One fix per commit: if CI still fails on the same commit, the ticket waits for you.
4. **Every check passed:** the lab merges the pull request (a merge commit, or a squash or rebase with `MERGE_METHOD`), exactly the commit whose checks passed. When the repo's rules on GitHub require some checks, the lab waits only for those, as GitHub's own auto-merge does: a check they don't require (a reminder status, an optional scan) may still be pending. A failed check still counts, required or not.

The lab never merges a **draft** (mark the PR as draft to keep it open), nor a pull request with **no CI at all** (checks that were all skipped don't count): merge those yourself. Nor one where a reviewer **requested changes** on GitHub, even with CI green: the ticket waits at **PR needs you** with a note, until the reviewer approves or you merge it yourself. If GitHub refuses the merge (a required review), or the lab has started `MAX_PR_RUNS` runs since your last message, the ticket shows **PR needs you**; send a message to let it carry on, or merge or close it on GitHub yourself, and the lab cleans up.

## After the lab merges

When the lab merges a pull request itself, it watches CI on the merge commit on the PR's base branch (not only `main`), every `PR_POLL_MIN` minutes. Pull requests you merge or close on GitHub, and local merges, aren't watched. The watch survives a restart.

- **Every check passed:** the merged ticket gets a note that CI passed on the base branch, and the lab stops watching.
- **Checks only cancelled or timed out:** that isn't a failure of the change (a job's time limit, a slow runner), so the lab reruns those jobs once and notes it on the merged ticket; the watch's time limit starts over. If the rerun is cancelled again, or the check isn't a GitHub Actions job it can rerun, the lab adds a note, opens no ticket and stops watching. A real failure on the rerun is handled as below.
- **Checks failed:** once every check has finished (never while some are pending), the lab opens one new ticket in the same repo, titled "CI failed on <base> after merging ...", and adds a note to the merged ticket that links to it. The new ticket waits in **Needs you**, and no agent runs until you act on it. Its description has links to the merged ticket, the pull request and the merge commit (with its SHA), and for each failed check its name, a link, the end of its log, and whether it also failed on the commit before the merge ("also failed before", "passed before" or "unknown"). That tells you whether the merge is likely the cause. Send the ticket a message to ask for a fix forward or a revert; it then goes through the normal pipeline.
- **Not finished in time:** if no CI ran, or GitHub isn't answering, within `MAIN_CI_WATCH_MIN` minutes of the merge, the lab stops watching. Checks still queued or running keep the watch going, since GitHub ends them itself, for up to 24 hours. Then the lab stops watching and notes why on the merged ticket, with the last error if there was one. It opens no ticket and doesn't pause merges.

The merged ticket stays "Merged"; it only gets notes. The lab never reverts, never pushes to the base branch and never opens a revert PR on its own.

### Merge pause

While a failure ticket for a repo's base branch is open, the lab doesn't merge any other pull request into that repo and branch. Other repos and other branches are unaffected, and the failure ticket's own fix PR can still merge. A held PR stays **PR open**, gets one note saying merges are paused (with a link to the failure ticket), and keeps getting updates from its base branch, CI fixes and review-comment runs.

The pause ends at the first of these:

- A later commit on that base branch has CI that finished with every check passing, whoever made it.
- Every failure ticket behind the pause is closed (cancelled or finished).

Held pull requests then merge on their next poll, if they still meet the usual merge rules.

## Risky changes wait for you

When a pull request changes a file that matches `RISKY_PATHS` (by default anything under `.github/` and the lab's own risky-path list, permission, sandbox, runner, web guard and git files), the lab doesn't merge it, even when CI and review pass. The ticket moves to **Needs you** as **Ready to merge**, lists the matched files, and gets one note naming them. Files that only arrive by merging the base branch don't count; a renamed file counts by its old and new path. The board says the pull request "waits for you when green" before it gets there.

If the lab can't read the pull request's changed files, it doesn't merge: it adds one note and tries again on the next poll.

- **Merge** merges the pull request, only if its head is still the commit that went green and was held, and CI still passes. It adds a note that you approved it, starts the base-branch CI watch, and ends the ticket as **Merged**. A base-branch CI pause doesn't block it: the ticket shows the pause, and the decision is yours.
- Merging or closing the pull request on GitHub also works: the lab cleans up on its next poll.
- A held pull request is still kept up to date: new comments and failed CI start runs (within the usual limits), and a base branch that is behind is merged in. When the new head is green, it waits for you again. If a later commit removes every risky change, the lab merges it as usual.

## Settings

`PR_POLL_MIN`, `MAX_PR_RUNS`, `MAIN_CI_WATCH_MIN` (default 120), `RISKY_PATHS` ([Configuration](configuration.md)).
