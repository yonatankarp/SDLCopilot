# Security model

## What it does

Limits what the board, the agents and the checks can reach.

## When it happens

Always.

## What you see and do

- **Token:** printed once, only its hash stored, sent as the `X-SDLCopilot-Token` header. The server listens on 127.0.0.1 only, and requests without a valid token are rejected, so an agent's `curl localhost` can't drive the board.
- **Permission prompts:** commands and questions an agent raises wait for your approval in the drawer.
- **Worktrees:** each ticket works in its own worktree; your checkout is not touched.
- **Agent Bash sandbox:** the agent's shell commands run in the same sandbox without asking: they write only inside the ticket's worktree and reach only `VERIFY_ALLOWED_DOMAINS`.
  - This includes commands the SDK's own text checks would have shown you (a `sed -i` or a `python3` heredoc that edits files, for example). The lab lets those run because the sandbox bounds them whatever the text says: writes stay in the worktree, its `.git` is read-only, tests are read-only in a fix run, network is allowlisted, and a machine without a sandbox fails the run instead. Each one's Debug row says "sandboxed" and why the SDK flagged it. On Windows, where there's no such sandbox, they still ask.
  - A command that needs more asks you first, except a short list of network commands that run with your git and gh logins without asking: `git fetch` from `origin`, `gh pr checks` (the branch's own PR) and `gh run list --branch <the ticket's branch>` and `gh run view` of a run or job on the ticket's own branch (the lab checks the run's branch with GitHub first; another branch's run, or a failed check, asks you), this repository only. Package installs aren't on it: put your registry in `VERIFY_ALLOWED_DOMAINS` and they run in the sandbox. Each must be a single command: no pipes, `;`, `&&`, redirects or `$(…)`.
- **Agent file tools:** Read, Glob, Grep, Edit and Write run without asking inside the ticket's worktree. In the ticket's repository two reads also run: Glob anywhere (file names only), and Read, Grep or Glob in its `.git` (the worktree's log, refs, commit message), except git's config files, where a remote URL can hold a token. Anything else outside the worktree asks.
- **Check sandbox:** can't read your home folder or the data folder, and has no network unless `VERIFY_ALLOWED_DOMAINS` allows hosts.
- **Caps:** `MAX_TURNS` and `MAX_BUDGET_USD` per run.

## Settings

`MAX_TURNS`, `MAX_BUDGET_USD`, `VERIFY_ALLOWED_DOMAINS`.
