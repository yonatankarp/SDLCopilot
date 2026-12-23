/**
 * The first ticket in a repo new to the lab: settle the check command and what it needs once, so the real tickets
 * don't each find out on their first failing check (the first Kotlin tickets did: a missing build, caches, hosts).
 */
export const SETUP_TITLE = "Set up this repo for the lab";

export const SETUP_PROMPT = `Set up this repository for the lab, so the lab's tickets can run its checks locally before they open a pull request.

1. Read the CI workflows and the build files. Find the fastest local command that runs what CI checks (build, typecheck, lint, tests) on this machine. Leave out steps that only work in CI, and say why for each.
2. Plan that command as this ticket's check command: the lab runs it after the build, in its sandbox, on code this ticket doesn't change. It must pass there.
3. Write a "Checks for the lab" section in the repo's agent instructions (the CLAUDE.md or AGENTS.md it has, else a new CLAUDE.md): the check command, roughly how long it takes, what it needs (toolchains, caches, network hosts), and generated files to regenerate after a change, with the command that does it.
4. Change nothing else in the repo. What the lab itself must change (a host for VERIFY_ALLOWED_DOMAINS, a tool to install) goes under "Needs you", since you can't change the lab's settings.`;
