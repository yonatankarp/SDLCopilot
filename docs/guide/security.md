# Security model

## What it does

Limits what the board, the agents and the checks can reach.

## When it happens

Always.

## What you see and do

- **Token:** printed once, only its hash stored, sent as the `X-SDLCopilot-Token` header. The server listens on 127.0.0.1 only, and requests without a valid token are rejected, so an agent's `curl localhost` can't drive the board.
- **Permission prompts:** commands and questions an agent raises wait for your approval in the drawer.
- **Worktrees:** each ticket works in its own worktree; your checkout is not touched.
- **Agent Bash sandbox:** the agent's shell commands run in the same sandbox without asking: they write only inside the ticket's worktree and reach only `VERIFY_ALLOWED_DOMAINS`. A command that needs more asks you first, except a short list of network commands that run with your git and gh logins without asking: `git fetch`/`pull` from `origin`, `git merge origin/<branch>`, `gh pr checks` (the branch's own PR) and `gh run list|view` (this repository only). Package installs aren't on it: put your registry in `VERIFY_ALLOWED_DOMAINS` and they run in the sandbox. Each must be a single command: no pipes, `;`, `&&`, redirects or `$(…)`.
- **Check sandbox:** can't read your home folder or the data folder, and has no network unless `VERIFY_ALLOWED_DOMAINS` allows hosts.
- **Caps:** `MAX_TURNS` and `MAX_BUDGET_USD` per run.

## Settings

`MAX_TURNS`, `MAX_BUDGET_USD`, `VERIFY_ALLOWED_DOMAINS`.
