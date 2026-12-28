# SDLCopilot

[![test](https://github.com/yonatankarp/sdlcopilot/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/yonatankarp/sdlcopilot/actions/workflows/test.yml) ![Node 24+](https://img.shields.io/badge/node-24%2B-339933?logo=node.js&logoColor=white) ![macOS | Linux | Windows (alpha)](https://img.shields.io/badge/platforms-macOS%20%7C%20Linux%20%7C%20Windows%20%28alpha%29-lightgrey) [![Built with the Claude Agent SDK](https://img.shields.io/badge/built%20with-Claude%20Agent%20SDK-D97757)](https://code.claude.com/docs/en/agent-sdk/overview) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A local kanban board where Claude agents take each ticket through intent → spec → plan → build → checks → review → security review → ship. You approve at the gates: the spec, the plan, and anything the agent asks to run.

![Demo walkthrough: a new ticket, its spec approved at the gate, parallel builds, a pull request, a CI failure the agent fixes, and the merge](docs/images/demo.gif)

```mermaid
flowchart TD
  intent["Intent"] --> spec["Spec"] --> specGate{{"You approve<br/>the spec"}} --> plan["Plan"] --> planCheck{"Plan check"}
  planCheck --> build["Build in its<br/>own worktree"]
  planCheck -.->|misses a criterion| planGate{{"You approve<br/>the plan"}} -.-> build
  build --> checks["Checks in<br/>a sandbox"] --> review["Fresh-context<br/>review"] --> security["Security review<br/>when it matters"] --> pr["Pull request"] --> merge["Merge"]
  checks -.->|failures| build
  review -.->|blocking findings| build
  security -.->|blocking findings| build
  pr -.->|failed CI or review comments| build
  classDef human fill:#fff3bf,stroke:#9a6700,color:#1f2328,stroke-width:2px
  class specGate,planGate human
```

Yellow hexagons are where you decide; dotted arrows send work back to the agent. How each step works, and what it protects you from: [How SDLCopilot works](docs/architecture.md).

## Requirements

- Node 24+ and git.
- macOS, Linux or Windows (alpha).
- Sandbox prerequisites for checks, which run in [Anthropic's sandbox runtime](https://github.com/anthropics/sandbox-runtime). Without them the server says what's missing and doesn't start.
  - macOS: nothing extra.
  - Linux: `bubblewrap`, `socat` and `ripgrep` (Ubuntu 24.04 also `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`).
  - Windows: once, as admin, `npx @anthropic-ai/sandbox-runtime windows-install --allow-loopback --skip-profile-grant`.
- Claude authentication, like Claude Code: run `claude` once and log in, or set `ANTHROPIC_API_KEY`.
- For GitHub repos: the [`gh` CLI](https://cli.github.com/), logged in with `gh auth login`. The lab pushes, opens and merges pull requests with it.

## Install and first start

```bash
git clone https://github.com/yonatankarp/sdlcopilot.git && cd sdlcopilot
npm install
npm start                          # repos are found under ~/Projects
REPO_ROOTS=~/code,~/work npm start # look somewhere else
```

The first start prints a `http://localhost:3457/#token=…` link, once. Open it; your browser keeps the token. A new browser, or one that lost its key: run `npm run link`, which makes a new key and opens the lab with it. Your other browsers stay signed in.

## Your first ticket

1. Click **New ticket** and pick a repository. A repo new to the lab offers **Create the setup ticket** first: it finds the check command and writes down what the checks need. Run it once per repo. If the checks download packages, add the registry to `VERIFY_ALLOWED_DOMAINS` (for npm, `registry.npmjs.org`); without it the checks have no network.

   Then, for the real ticket, pick the repository, choose an intent form (or Blank), and describe the change. Pick the [model per phase](docs/guide/models.md) if you like.

   ![The new-ticket dialog: repository, intent form and models per phase](docs/images/new-ticket.png)

2. Read the spec the agent drafts and approve it, or ask for changes. A plan check then holds the plan to the spec: if it covers every acceptance criterion, the build starts on its own; otherwise the plan waits for you too.

   ![A spec waiting for approval in the ticket drawer](docs/images/approval.png)

3. The build runs, then the checks and a review. A change that touches permissions, shell commands, file paths, secrets or the network also gets a security review. A GitHub repo gets a pull request on its own, which the lab then looks after: it keeps it up to date with its base branch, sends failed CI and your review comments back to the agent, and merges it once CI passes. Any other repo gets a Merge button.

   ![A reviewed ticket's changes, with its pull request](docs/images/review-ship.png)

## Common settings

| Env var | Default | Meaning |
|---|---|---|
| `REPO_ROOTS` | `~/Projects` | Folders searched for git repos you can pick |
| `DATA_DIR` | `~/.sdlcopilot` | Database, worktrees, the token's hash |
| `PORT` | `3457` | Bound to 127.0.0.1 only |
| `MAX_BUDGET_USD` | `5` | Per agent run, except the build (`MAX_BUILD_BUDGET_USD`) |
| `MAX_PARALLEL` | `3` | Tickets whose agent runs at once |
| `VERIFY_ALLOWED_DOMAINS` | (none) | Hosts checks may reach; none means no network |

All of them: [configuration reference](docs/guide/configuration.md).

**What it costs.** Each run is billed to your Claude account. Real tickets have cost from $0.54 to $11.95, most of it in the build and fix rounds. `MAX_BUDGET_USD` and `MAX_BUILD_BUDGET_USD` cap each run, and `MAX_TICKET_USD` caps a whole ticket. The card shows what a ticket has spent.

## Documentation

- [How SDLCopilot works](docs/architecture.md): the pipeline and its safety boundaries
- [How it's tested](docs/testing.md): evals on held-out tasks, deterministic tests with fake models, and a run on the real Agent SDK
- [User guide](docs/guide/README.md)
- [Upgrading from Agentic SDLC Lab](docs/guide/upgrading.md)
- [Developer docs](docs/development.md)
- [Design notes](docs/design-notes/README.md): how SDLCopilot was built, step by step
