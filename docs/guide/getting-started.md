# Getting started

## What it does

SDLCopilot is a local kanban board. You describe a change; Claude agents take it through spec, plan, build, checks, review, a security review when the change needs one, and ship, and you approve at the gates.

## When it happens

Once, when you install it, and each time you start the server.

## What you see and do

**Requirements.** Node 24+ and git, on macOS, Linux or Windows (alpha).

**Sandbox prerequisites.** Checks run in [Anthropic's sandbox runtime](https://github.com/anthropics/sandbox-runtime). What it needs depends on your OS. Without it the server says what's missing and doesn't start.

- **macOS:** nothing extra.
- **Linux:** install `bubblewrap`, `socat` and `ripgrep`.
  - Ubuntu 24.04 also needs `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`.
  - Ubuntu 26.04 fails in CI even with it (not yet diagnosed).
- **Windows (alpha):** once, as administrator, run `npx @anthropic-ai/sandbox-runtime windows-install --allow-loopback --skip-profile-grant`.

**Authentication.** The SDK authenticates like Claude Code does. Run `claude` once and log in, or set `ANTHROPIC_API_KEY`.

**GitHub.** For GitHub repos, install the [`gh` CLI](https://cli.github.com/) and run `gh auth login` (and `gh auth setup-git`, so `git push` uses the same login). The lab pushes, opens pull requests, reads CI and merges with it. Local repos don't need it.

**Install and start.**

```bash
git clone https://github.com/yonatankarp/sdlcopilot.git && cd sdlcopilot && npm install && npm start
```

**First start and the token.** The first start prints a `http://localhost:3457/#token=…` link, once. Open it; your browser keeps the token. Only the token's hash is stored. With `OPEN_BROWSER=1` the server opens the link for you. Later starts print only the address. A new browser, or one that lost its key: run `npm run link`, which makes a new key and opens the lab with it, without a restart. Your other browsers stay signed in. More in [Troubleshooting](troubleshooting.md).

**Picking a repo.** In the New ticket dialog, choose a repository: git repos found under `REPO_ROOTS` (default `~/Projects`), or a GitHub repo you add. See [Repositories](repositories.md).

**A repo's first ticket.** A repo new to the lab offers **Create the setup ticket**. Run it first: it finds the check command and writes down what the checks need, so later tickets don't each find out on a failing check. Checks have no network, so if they download packages, add the registry to `VERIFY_ALLOWED_DOMAINS` (for npm, `registry.npmjs.org`; more in [Checks](checks.md)). The setup ticket lists the hosts it needs under "Needs you".

**What it costs.** Every agent run is billed to your Claude account or API key. Real tickets have cost from $0.54 to $11.95; the build and its fix rounds cost the most. `MAX_BUDGET_USD` caps each run except the build's, `MAX_BUILD_BUDGET_USD` each run in the build's session, and `MAX_TICKET_USD` a whole ticket. The card shows what each ticket has spent, and the [Report](report.md) adds it up.

## Settings

`REPO_ROOTS`, `PORT`, `OPEN_BROWSER`, `DATA_DIR`, `VERIFY_ALLOWED_DOMAINS`, `MAX_BUDGET_USD`, `MAX_BUILD_BUDGET_USD`, `MAX_TICKET_USD`. See [Configuration](configuration.md).
