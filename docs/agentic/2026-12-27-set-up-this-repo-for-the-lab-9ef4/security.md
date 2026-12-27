# Security review: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my62xt9l-9ef4` |
| Rounds | 1 |

## Round 1: passed

2026-12-27 17:02:03 UTC · strong (high), opus

From a security view this is safe to ship. The diff only adds a "Checks for the lab" section to CLAUDE.md. It gives no agent new tools or permissions, needs no network hosts, and changes nothing about the sandbox or settings.

### Trigger

- CLAUDE.md: +The lab runs this check after each build, in its check sandbox (no network, an empty private HOME). Run it from the rep
- CLAUDE.md: +npx tsc && GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=user.name GIT_CONFIG_VALUE_0=ci GIT_CONFIG_KEY_1=user.email GIT_CONFIG_V
- CLAUDE.md: +- Left out: `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`. They start the real sandbox runtime
- CLAUDE.md: +- `REQUIRE_SANDBOX` is not set: only those two files read it.
- CLAUDE.md: +- Sandbox setup on the CI runners (`apt-get`, `sysctl`, the `bwrap` probe, the Windows `windows-install`) needs root or
- CLAUDE.md: +- The `e2e` job (`npm run e2e`) needs Chromium and system packages installed outside the sandbox, and it starts the rea
- reviewer: It defines the shell command the lab runs in its check sandbox, and which sandbox tests are left out of that run; it is documentation only.

No findings.
