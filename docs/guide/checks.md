# Checks

## What it does

After each build, the check command you approved in the plan runs in [Anthropic's sandbox runtime](https://github.com/anthropics/sandbox-runtime).

## When it happens

After the build, and again after each fix.

## What you see and do

If the check fails, the agent gets the output and fixes it, up to `MAX_FIX_ROUNDS` times; then the ticket waits for you ("Checks failed"). If a fix round changes no file and the check fails again, the lab first merges the base branch's newer commits into the ticket's branch and runs the check once more, with no agent run: the fix may have landed there (a test fixed on main). If the base has nothing new, or the merge conflicts (the lab undoes it), the rounds stop early: the cause is likely outside the code (dependencies, the environment, the check command). Fix that, then send a message. A check command that couldn't start at all stops at once, with no fix run: the error quotes the line. In any language, that's exit code 127 (a program not found) or 126 (one that can't run); the lab also knows a few tools' own words for it (no Gradle build in the folder, a missing npm script, no Java). Reply to send it to the agent if the change caused it. **Retry checks** reruns the check; if it fails again, the agent gets one more fix round with the new output, then the ticket waits for you again (one extra round per click). A check that runs longer than `CHECK_TIMEOUT_MIN` minutes fails.

**Network.** None by default. `VERIFY_ALLOWED_DOMAINS` is a comma-separated list of hosts checks may reach (wildcards allowed); no hosts means no network. For npm: `registry.npmjs.org`. For Maven: `repo.maven.apache.org`. For a Gradle project from a cold cache:

```
services.gradle.org,downloads.gradle.org,plugins.gradle.org,plugins-artifacts.gradle.org,repo.maven.apache.org,github.com,*.githubusercontent.com,dl.google.com,maven.google.com
```

The last two are Google's Maven, for builds that use `google()` (Android and Compose); leave them out otherwise.

A failed check's output ends with the sandbox's list of denied hosts, so you can tell a sandbox rule from a bug.

## What CI runs

The plan reads the repo's CI config (every workflow, job and matrix entry, whatever triggers it). The check runs the CI verification steps that can run on the lab's machine, in CI order. The others are listed as "CI only" with a trigger and a reason (different OS, needs secrets, network, needs root, other), in the plan and in `verification.md`. Setup steps (installs, downloads, caches, uploads) are not listed. With no CI config, the list says so.

## Settings

`VERIFY_ALLOWED_DOMAINS`, `MAX_FIX_ROUNDS`, `CHECK_TIMEOUT_MIN`. See [Configuration](configuration.md).

How this was designed: [step 03](../design-notes/steps/03-verify.md).
