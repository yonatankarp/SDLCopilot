# Intent: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my62xt9l-9ef4` |
| Created | 2026-12-27 16:45:44 UTC |
| Branch | `agent/set-up-this-repo-for-the-lab-9ef4` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Set up this repository for the lab, so the lab's tickets can run its checks locally before they open a pull request.

1. Read the CI workflows and the build files. Find the fastest local command that runs what CI checks (build, typecheck, lint, tests) on this machine. Leave out steps that only work in CI, and say why for each.
2. Plan that command as this ticket's check command: the lab runs it after the build, in its sandbox, on code this ticket doesn't change. It must pass there.
3. Write a "Checks for the lab" section in the repo's agent instructions (the CLAUDE.md or AGENTS.md it has, else a new CLAUDE.md): the check command, roughly how long it takes, what it needs (toolchains, caches, network hosts), and generated files to regenerate after a change, with the command that does it.
4. Change nothing else in the repo. What the lab itself must change (a host for VERIFY_ALLOWED_DOMAINS, a tool to install) goes under "Needs you", since you can't change the lab's settings.
