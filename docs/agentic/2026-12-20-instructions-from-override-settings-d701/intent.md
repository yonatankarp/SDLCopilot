# Intent: Instructions from: Override settings

| | |
|---|---|
| Ticket | `t-mxw7m2qv-d701` |
| Created | 2026-12-20 18:58:52 UTC |
| Branch | `agent/instructions-from-override-settings-d701` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

The stale 'restart the server' message was flagged in four separate review rounds.

Add:

```

## Changing behaviour
- When a change alters how something behaves (for example a setting that used to need a restart now applies live), search the code, error messages, prompts and docs for text describing the old behaviour (for example "restart the server") and update it in the same change.
```

Evidence:

- review round 1 finding 2: The blocked-host message still says to restart the server... VERIFY_ALLOWED_DOMAINS now takes effect without a restart
- review round 2 finding 2: Blocked-host message still says to restart the server. The text is out of date, because VERIFY_ALLOWED_DOMAINS now applies live.
- review round 1 finding 1: Blocked-host message still tells you to restart the server (a saved VERIFY_ALLOWED_DOMAINS applies to the next check, R8)

### 2. CLAUDE.md (append)

Values captured once at startup were found not live in two later reviews.

Add:

```

## Live settings
- A setting that can change while the server runs must be read through a getter at the point of use. Do not compute it once when a feature is created (for example `planOutput: ciPlanOutput(platform, s.allowedDomains)` or `autoStartSettings(env)` at start), and do not pass plain values into a feature. Validate it on save too.
```

Evidence:

- review round 1 finding 2: `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created. The planning agent's instructions keep listing the old hosts
- review round 1 finding 1: AUTO_START and ISSUE_POLL_MIN are not live, not checked on save... `const autoStart = autoStartSettings(env)` runs once at start

### 3. CLAUDE.md (append)

The same sandbox reset race was reported in three review rounds across two review cycles.

Add:

```

## Concurrency
- When a shared resource (for example the check sandbox) can be reset or re-initialised at runtime, run start/reset one at a time behind a single in-flight promise. Clear the state key before awaiting the reset, and make a check that arrives mid-reset wait for it. Count a user as busy before it awaits the start.
```

Evidence:

- review round 1 finding 3: A check can start while the sandbox is being reset... Set started = null before the reset and run start/reset one at a time behind a promise lock
- review round 1 finding 2: Small race between startSandbox returning and busy++... serialise the reset with a promise that run() also awaits
- review round 1 finding 3: Two checks waiting for the sandbox can both reset it at the same time... A single in-flight restart promise, or a mutex around reset and initialize, would close the race

From ticket `t-mxw07k06-79a7`: Override settings
