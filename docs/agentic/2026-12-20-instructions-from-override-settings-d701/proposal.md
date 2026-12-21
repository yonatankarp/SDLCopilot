### 1. CLAUDE.md (append)

The user asked for a sectioned, better-looking Settings screen, and it was then cut back to a plain table after review.

Add:

```

## UI design
- The user has ADHD. Make screens easy to scan: group related items into sections with a short heading and a one-line note, not one long flat list or table.
- Show each item as one clear block: name and meaning, then its control. Make the main action and what the user changed stand out. A screen that only works is not done; it must look well designed.
- If a plan or review asks for a plain layout instead, keep the sectioned design and say so under "Needs you".
```

Evidence:

- follow-up: properly designed for my ADHD - break them into sections and make sure they're looking better than the current shitty setting screen we have
- review round 1 finding 1: The review called the section/card layout unplanned, and the agent went back to the plain table: "I followed the review and removed it."

### 2. CLAUDE.md (append)

Values captured at startup and stale restart text came up in several review rounds.

Add:

```

## Live settings
- Saved settings apply while the server runs (except PORT and OPEN_BROWSER; DATA_DIR is env-only). Read them through a getter where used, not once when a feature is created (as with `ciPlanOutput(platform, s.allowedDomains)` or `autoStartSettings(env)`). Validate on save too.
- When you make a setting live, update text that still says to restart the server (messages, prompts, Settings screen, docs).
```

Evidence:

- review round 1 finding 2: `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created
- review round 1 finding 1: AUTO_START and ISSUE_POLL_MIN are not live, not checked on save
- review round 2 finding 2: 'Add the host to VERIFY_ALLOWED_DOMAINS, restart the server...' is out of date, because VERIFY_ALLOWED_DOMAINS now applies live

### 3. CLAUDE.md (append)

The sandbox reset race was reported in several review rounds.

Add:

```

## Concurrency
- When a shared resource (for example the check sandbox) can be reset at runtime, run start/reset one at a time behind a single in-flight promise. Clear the state key before awaiting the reset, and make a caller that arrives mid-reset wait for it. Count a user as busy before it awaits the start.
```

Evidence:

- review round 1 finding 3: A check can start while the sandbox is being reset... run start/reset one at a time behind a promise lock
- review round 2 finding 1: Small race between startSandbox returning and busy++... serialise the reset with a promise that run() also awaits

From ticket `t-mxw07k06-79a7`: Override settings

State: approved
