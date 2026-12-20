# Security review: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| Rounds | 2 |

## Round 1: passed

2026-12-20 16:00:54 UTC · strong (high), opus

I found nothing blocking, so the change looks safe to ship. Only the token-protected Settings API and the local operator's own command line can change settings, and both could already change these values before (they took effect after a restart). A save validates the whole merged config before anything is written. DATA_DIR is still taken only from the environment, and the agent's sandbox reads VERIFY_ALLOWED_DOMAINS when each run starts. One suggestion: while the sandbox restarts with a new list of allowed hosts, a check that starts at the same moment can briefly run under the wrong list. That list is always one the operator chose, so it is not an exploit.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -          allowedDomains,
- src/app.ts: +          get allowedDomains() { return allowedDomains(); },
- src/app.ts: -        agentSandbox: { allowedDomains, env, home: os.homedir(), checkHome: path.join(fs.realpathSync.native(dataDir), 
- reviewer: It adds command-line flag parsing and makes VERIFY_ALLOWED_DOMAINS (the sandbox's network allowlist) and REPO_ROOTS/TARGET_REPO (file paths) changeable while the server runs, from the Settings API.

### Suggestions

- **A check that starts while the sandbox restarts can run under a different allowed-host list than it asked for** (`src/features/checks/sandbox.ts:155`): When an operator saves a new VERIFY_ALLOWED_DOMAINS, the next check with the new list (key2) waits until busy drops to 0 and then calls SandboxManager.reset(). During that await, `started` still holds the old key (key1). It is only set to null after the reset. So a check with key1 that starts in that window passes the `started === key` test and bumps busy. It then runs while the runtime is torn down and re-initialised with key2's allowlist. If several different lists are waiting at once, each can call reset/initialize at the same time. The effect is that a check may run with no proxy (it fails closed) or with the newer list the operator saved. An attacker cannot choose that list, so this is a correctness and isolation weakness, not an exploit. — Fix: Treat the restart as one locked step. Set `started = null` (or a 'restarting' marker) before awaiting reset. Have every caller, including those whose key matches, await a shared restart promise. Only allow `busy++` once the runtime has finished starting with the caller's key, for example by doing the key check and `busy++` in the same synchronous step after startSandbox resolves and checking the key again.

## Round 1: passed

2026-12-20 16:08:47 UTC · strong (high), opus

This looks safe to ship from a security standpoint. Only someone holding the token can save settings, saves are validated before they are written, `DATA_DIR` still comes only from the environment, and flags are parsed strictly. There is one hardening suggestion: because saved changes now apply live, the check sandbox restarts while the server runs on macOS and Linux, and a check that uses the old network allow-list can still start during that restart.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -          allowedDomains,
- src/app.ts: +          get allowedDomains() { return allowedDomains(); },
- src/app.ts: -        agentSandbox: { allowedDomains, env, home: os.homedir(), checkHome: path.join(fs.realpathSync.native(dataDir), 
- reviewer: It parses command-line flags into settings, makes the sandbox's allowed network domains change live (resetting the shared SandboxManager), and reads paths (TARGET_REPO, REPO_ROOTS) from saved settings at runtime.

### Suggestions

- **A check can start while the shared SandboxManager is being reset for a new VERIFY_ALLOWED_DOMAINS** (`src/features/checks/sandbox.ts:155`): Before this change, a check's sandbox key on macOS and Linux never changed after start (`filesystem` is undefined and the allowed domains were fixed), so `SandboxManager.reset()` never ran there while the server was up. Now a saved `VERIFY_ALLOWED_DOMAINS` changes the key. Check B, which uses the new domains, waits until `busy` reaches 0 and then runs `await SandboxManager.reset()`. During that await, and during the `initialize()` that follows, `started` still holds the old key. So check C, which still has the old domain list, gets `started === key` at line 150 and returns immediately. It then increments `busy` and calls `runSandboxed`, which wraps its command with `wrapWithSandboxArgv` while the runtime is being reset or re-initialised. Two things can go wrong: C may run against a half-built network setup (proxies down, or the new allow-list instead of the one it expected), and B's reset can tear down the proxies under C, which is the cut-off the `busy` counter was added to prevent. I could not confirm that this ever produces a command with no sandbox at all, so this is not marked blocking. — Fix: Set `started = null` (or an "in transition" marker) before awaiting `reset()`, and make every caller of `startSandbox` wait on one shared promise for the restart in progress. Then no check can pass the `started === key` fast path, or increment `busy`, until `initialize` has finished and `started` is set to the new key.
