# Repositories

## What it does

Chooses which repository a ticket works on, and keeps your own checkout untouched.

## When it happens

When you create a ticket.

## What you see and do

- Local repos: git repos found up to 3 levels under the `REPO_ROOTS` folders.
- GitHub repos: add one in the dialog; it is cloned into the data folder and fetched before each ticket.
- `TARGET_REPO` adds one more repo and preselects it.
- Only these can be chosen; anything else is rejected with an error saying the path is outside the folders SDLCopilot may use.
- Each ticket gets its own branch and worktree under the data folder. Your checkout is never touched.

## Where a ticket starts

- **A GitHub repo:** GitHub's default branch, fetched just before.
- **A local repo on its origin's default branch, up to date:** your checkout's commit, including commits you haven't pushed.
- **A local repo on another branch, with no branch open, or behind origin:** the lab fetches origin and starts from `origin/<default branch>` instead, so a checkout left on an old feature branch doesn't give the ticket stale code or a pull request into that branch. The ticket's pull request targets the default branch.
- **A local repo with no `origin`:** your checkout's commit, as it is.
- **A branch you chose** (`base` in `POST /api/tickets`, or **Start from another branch** while the spec or plan waits for you): that branch, local or on origin.

The ticket's first setup line says where it started and why, for example "Started from origin/main, fetched just now: your checkout is on claude/creation-look." If the fetch fails (offline), the lab uses the copy of origin it fetched last.

## Settings

`REPO_ROOTS`, `TARGET_REPO`, `DATA_DIR`. See [Configuration](configuration.md).
