# Starting from a GitHub issue

## What it does

For a repo on GitHub, a ticket can start from an open issue instead of a form.

## When it happens

In the New ticket dialog after picking the repo, and then through the ticket's life.

## What you see and do

- Pick an open issue. The server reads its body and the comments by OWNER, MEMBER and COLLABORATOR with `gh` (your login); other comments are left out.
- When the ticket starts, SDLCopilot comments on the issue and sets a label: `agent: needs you`, `agent: stopped` or `agent: pr open`.
- The pull request closes the issue.
- **Done on GitHub:** a ticket that waits for you (Failed, Interrupted, a plan to approve) and has no pull request ends as **Done on GitHub**, under Done, when its issue is closed as completed (fixed by hand, or by another pull request). The lab checks this on every issues look, even with `AUTO_START` off. An issue closed as not planned leaves the ticket as it is.
- **The backlog:** **Backlog** in the side menu lists the open issues of every repo you have tickets in, except those a ticket came from. It is read from GitHub, not imported: nothing is stored or posted, and an issue closed on GitHub leaves it the next time you open it. **Start** opens the new-ticket dialog with the issue picked, so you read it before Create ticket.
- **Someone is on it:** an issue with an open pull request that closes it, or assigned to others and not to you, is listed last, under **Someone is on these**, with the pull request or the name. The New ticket dialog lists it last too. Auto-start leaves it alone and says so in the server's log; you can still start it yourself. The lab can't see work that shows in neither, such as a pushed branch or a comment.
- **Dependencies:** each issue comes after the issues it waits for: GitHub's blocked-by links, and "Depends on #12" or "Blocked by #12" in its text. Rows say **Blocked by #12**, **Ready**, or **In a dependency cycle**. **Suggest dependencies** asks the agent for links nobody wrote down; each waits for **Accept** (it orders the backlog in the lab; GitHub isn't changed) or **Dismiss**. **List | Graph** switches to a graph of every issue, in columns by how deep it waits (an issue with no links sits in the first), with an arrow from each blocker; a box opens its issue.
- **Blocked issues:** a ticket from an issue that open issues block runs its spec at once, and you can approve it. Its plan waits until every blocker is closed (completed or not planned) or merged in the lab. The ticket shows under the lab's turn as "Waiting for #67 to merge", sends no "needs you" notification, and its issue gets the label `agent: waiting`. The lab checks again on each PR poll and when a PR merges in the lab. When nothing blocks it, the lab brings the branch up to date with its base branch, then starts the plan. If it can't, the ticket stops and Resume tries again. If the blockers can't be read (gh fails, or the repo has no issue dependencies), the ticket doesn't wait and says so. Cancel asks first, as for any ticket that isn't running; Resume checks the blockers again. The issue picker shows "blocked by #67" next to an issue with open blockers; it can still be picked. A ticket without an issue never waits.

## Settings

None.
