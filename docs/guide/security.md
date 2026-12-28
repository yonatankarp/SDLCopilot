# Security model

## What it does

Limits what the board, the agents and the checks can reach.

## When it happens

Always.

## What you see and do

- **Token:** printed once, only its hash stored, sent as the `X-SDLCopilot-Token` header. The server listens on 127.0.0.1 only, and requests without a valid token are rejected, so an agent's `curl localhost` can't drive the board.
- **Permission prompts:** commands and questions an agent raises wait for your approval in the drawer.
- **Worktrees:** each ticket works in its own worktree; your checkout is not touched.
- **Agent Bash sandbox:** the agent's shell commands run in the same sandbox without asking: they write only inside the ticket's worktree and its own check home, and reach only `VERIFY_ALLOWED_DOMAINS`.
  - The agent's environment leaves out variables named like secrets (`GH_TOKEN`, `*_SECRET`, `*_PASSWORD`, `*_API_KEY`, cloud keys). Claude Code's own sign-in (`ANTHROPIC_*`, `CLAUDE_*`, and AWS or Google keys when Bedrock or Vertex is on) stays, because the agent needs it to reach the model, so its shell can see that one.
  - Your home is unreadable, except the folder of each tool on your `PATH` (a `bin` folder's install folder, such as `~/.nvm/versions/node/v24`), never a folder right in home such as `~/Library` or `~/.local`.
  - The repository's `.git` is readable, its config included, because git stops when it can't read its config. A remote URL with a token in it is therefore visible to the agent's shell: use a credential helper (as `gh` sets up) instead.
  - This includes commands the SDK's own text checks would have shown you (a `sed -i` or a `python3` heredoc that edits files, for example). The lab lets those run because the sandbox bounds them whatever the text says: writes stay in the worktree, its `.git` is read-only, tests are read-only in a fix run (except those a merge conflict is in, for the run that resolves it), network is allowlisted, and a machine without a sandbox fails the run instead. Each one's Debug row says "sandboxed" and why the SDK flagged it. On Windows, where there's no such sandbox, they still ask.
  - A command that needs more asks you first, except a short list of network commands that run with your git and gh logins without asking: `git fetch` from `origin`, `gh pr checks` (the branch's own PR) and `gh run list --branch <the ticket's branch>` and `gh run view` of a run or job on the ticket's own branch (the lab checks the run's branch with GitHub first; another branch's run, or a failed check, asks you), this repository only. Package installs aren't on it: put your registry in `VERIFY_ALLOWED_DOMAINS` and they run in the sandbox. Each must be a single command: no pipes, `;`, `&&`, redirects or `$(…)`.
- **Agent file tools:** Read, Glob, Grep, Edit and Write run without asking inside the ticket's worktree. In the ticket's repository two reads also run: Glob anywhere (file names only), and Read, Grep or Glob in its `.git` (the worktree's log, refs, commit message), except git's config files, where a remote URL can hold a token. A Grep or Read of `.git` itself asks too, since it would search the config. A Glob with an absolute pattern counts by the folder it names. Anything else outside the worktree asks.
- **Codex, when it reviews:** its whole process is in a sandbox of its own: the worktree is read-only, your home and the lab's data are unreadable except Codex's own home, and only OpenAI's hosts can be reached ([Reviews by Codex](agents.md)).
- **Check sandbox:** can't read your home folder or the data folder, and has no network unless `VERIFY_ALLOWED_DOMAINS` allows hosts.
  - Each ticket's checks get their own `HOME` in the data folder's `check-home/homes/<ticket>`, so one ticket's `.npmrc` or shell rc file can't run in another's checks. Gradle's home stays shared so its caches stay warm, but no ticket can write the scripts Gradle runs in every build there (`init.d`, `init.gradle`, `gradle.properties`). On Windows tickets still share one home.
  - The data folder is made private to you (`0700`).
- **Review diff and screenshots:** a new file the agent made that is a link is shown as the link, never read through, so a link to a key in your home can't reach the reviewer. The visual check uses only PNG files right in its own output folder.
- **Caps:** `MAX_TURNS` and `MAX_BUDGET_USD` per run.

## Settings

`MAX_TURNS`, `MAX_BUDGET_USD`, `VERIFY_ALLOWED_DOMAINS`.
