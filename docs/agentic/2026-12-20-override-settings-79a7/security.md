# Security review: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| Rounds | 6 |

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

## Round 1: passed

2026-12-20 16:13:35 UTC · strong (high), opus

I found nothing that blocks shipping. Only the user can change settings at run time, through the token-protected /api/settings route, and every save is checked before it is written. Neither the agent's sandbox nor a check's sandbox can write settings.json or reach the server. I have one suggestion: with this change the allowed hosts can change while the server runs, and the new code that restarts the shared check sandbox has a race. In a narrow case, a check could run with a different host list than the one the server believes is active.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -        allowedDomains,
- src/app.ts: +        get allowedDomains() { return allowedDomains(); },
- src/app.ts: -          allowedDomains,
- reviewer: It parses command-line flags into settings, makes VERIFY_ALLOWED_DOMAINS (the sandbox's network allowlist) and TARGET_REPO/REPO_ROOTS change live through an authenticated API, and changes when the shared sandbox restarts.

### Suggestions

- **Concurrent sandbox restarts can leave `started` out of step with the host allowlist actually in force** (`src/features/checks/sandbox.ts:153`): While a check is running, the user saves VERIFY_ALLOWED_DOMAINS twice: first narrowing it (K2), then changing it again (K3). Each save is followed by a new check, and each of those calls startSandbox and waits in the `while (busy > 0)` loop. When the running check ends, `idle.splice(0).forEach(r => r())` wakes both waiters together. Both see `started !== key`, both call SandboxManager.reset(), and both call initialize() with their own allowedDomains at the same time. Whichever sets `started` last does not have to be the one whose initialize() set up the network proxy last. Later checks can then match `started` and skip the restart while the runtime still enforces the other list. That list may still include a host the user just removed. A second gap: a check whose startSandbox has returned but which has not yet run `busy++` (there is an await in between) is not counted as busy. Another key can reset the sandbox under it in that gap. Only the user can trigger either case, and it needs two saves while a check runs, so this is a robustness issue, not something an attacker can drive. — Fix: Run sandbox restarts one at a time through a single promise chain (a mutex): wait for any restart already in progress, re-check `started === key`, then reset and initialize. Count a check as busy before it awaits startSandbox, or take the mutex for both the key check and `busy++`, so a reset can't happen between the two.

## Round 1: passed

2026-12-20 17:30:35 UTC · strong (high), opus

I found nothing blocking, and the change looks safe to ship. Settings can still only be changed through the token-protected Settings API, a flag or the environment. Each save is checked before it is stored. Each check, capture and agent run reads the allowed domains when it starts, and user regular expressions come only from the person running the lab and are capped in length. There is one suggestion: the new live sandbox restart in startSandbox isn't serialised, so the label it uses to track the running sandbox's allowed hosts can drift from what the sandbox actually allows.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -        allowedDomains,
- src/app.ts: +        get allowedDomains() { return allowedDomains(); },
- src/app.ts: -          allowedDomains,
- reviewer: It changes the check sandbox's allowed network domains and how the sandbox restarts while running, parses command-line flags, and compiles user-given regular expressions (userRegExp).

### Suggestions

- **startSandbox restarts can overlap, so `started` can name a different host list than the sandbox actually has** (`src/features/checks/sandbox.ts:152`): VERIFY_ALLOWED_DOMAINS can now change while the server runs, so checks and captures can call startSandbox with different keys. Restarts aren't serialised. Each caller waiting for busy===0 is woken in turn, calls SandboxManager.reset(), sets `started = null`, then calls initialize(). The runtime's initialize() returns early if another initialize is already running (`if (initializationPromise) { await initializationPromise; return; }`). So one caller's host list gets installed, and the other caller then sets `started` to its own key. Example: a check is running. The operator widens the hosts to W, and check A (W) starts waiting. The operator then narrows them to N, and check C (N) starts waiting. When the running check ends, A and C reset and initialize at the same time. The sandbox can end up with W installed while `started` says N. From then on every check with N skips the restart (`started === key`) and runs with the wider host list the operator just removed, until something else restarts the sandbox. A check command in a repo the lab works on could reach hosts the operator thought were blocked. This needs the operator to change the setting twice while a check runs, and the extra hosts are ones the operator once allowed. That is why it is a suggestion. — Fix: Run sandbox restarts one at a time behind a single promise chain or mutex. Under that lock: wait for busy===0, re-check `started === key`, reset, initialize, and only then set `started`. Callers that find `started === key` should also wait on that lock while a restart is in progress.

## Round 1: passed

2026-12-20 17:43:15 UTC · strong (high), opus

I found nothing blocking, and the change looks safe to ship from a security standpoint. The new ways to change settings (command-line flags and live saves on the Settings screen) can only be used by whoever runs the lab, and the token check on the Settings API is unchanged. Restarting the sandbox when the allowed network hosts change still fails closed: it waits until no check is running, takes one restart at a time, and if the sandbox can't start again it refuses to run any check rather than running it unprotected.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -        allowedDomains,
- src/app.ts: +        get allowedDomains() { return allowedDomains(); },
- src/app.ts: -          allowedDomains,
- reviewer: Allowed network domains for the sandbox can now change at runtime and the sandbox restarts under them. The change also adds command-line flag parsing and regexes compiled from settings values.

No findings.

## Round 1: passed

2026-12-20 17:49:48 UTC · strong (high), opus

I found nothing exploitable, so the change looks safe to ship from a security view. Only the operator can set values: through the token-protected Settings screen, a hand-edited settings.json, `npm start` flags or the environment. Those were already trusted inputs; the change makes them apply right away instead of at restart, and saves are now checked before they are written. The new sandbox restart logic waits until no check or capture is running, and both checks and captures (via runInSandbox) are counted. The agent's Bash sandbox reads the allowed hosts fresh for each run.

### Trigger

- path src/features/checks/sandbox.ts
- src/app.ts: +    const dir = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -      targetRepo = fs.realpathSync(env.TARGET_REPO);
- src/app.ts: -  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRep
- src/app.ts: +    clones: path.join(dataDir, "repos"),
- src/app.ts: -  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: +  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
- src/app.ts: -        allowedDomains,
- src/app.ts: +        get allowedDomains() { return allowedDomains(); },
- src/app.ts: -          allowedDomains,
- reviewer: It parses command-line arguments, makes the sandbox's allowed network domains changeable while checks run (with a sandbox restart), and compiles regexes from settings the user controls.

No findings.
