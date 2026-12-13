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

## While the pull request is open

Every `PR_POLL_MIN` minutes the lab looks at each open pull request and does the first thing it needs:

1. **Behind or conflicting with its base branch:** the lab merges the base branch in and pushes. If that conflicts, the agent resolves the files and the lab commits the merge as soon as the run ends, before the checks and review, so they see only the ticket's change. A conflict marker left behind stops it, at "Ship failed".
2. **New review comments** from people with write access (PR comments, review bodies, line comments; not bots, and not an approval's "LGTM"): the agent addresses them. Comment on the PR to ask for a change.
3. **Failed CI:** the agent gets the failed jobs' logs and fixes the cause. It may adapt a test to another OS (paths, line endings), never what the test checks; the reviewer blocks that. One fix per commit: if CI still fails on the same commit, the ticket waits for you.
4. **Every check passed:** the lab merges the pull request (a merge commit), exactly the commit whose checks passed.

The lab never merges a **draft** (mark the PR as draft to keep it open), nor a pull request with **no CI at all** (checks that were all skipped don't count): merge those yourself. If GitHub refuses the merge (a required review), or the lab has started `MAX_PR_RUNS` runs since your last message, the ticket shows **PR needs you**; send a message to let it carry on, or merge or close it on GitHub yourself, and the lab cleans up.

## Settings

`PR_POLL_MIN`, `MAX_PR_RUNS`.
