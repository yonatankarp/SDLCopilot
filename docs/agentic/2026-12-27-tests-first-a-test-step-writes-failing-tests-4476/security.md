# Security review: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| Rounds | 1 |

## Round 1: passed

2026-12-27 17:49:31 UTC · strong (high), opus

This change looks safe to ship from a security point of view. The new deny decision can only refuse a call, and it never skips the core's rules: test-file writes still go through the `.git` and outside-the-worktree checks. Paths are resolved through realpath, the test phase gets no Bash, and the commands the test step reports run only in the checks sandbox. The build agent's Bash already runs unasked in a sandbox much like that one. The git commit runs through labGit (hooks off, fsmonitor off), and the files it commits come from `git status`, not from what the agent reported. The one finding is a small hardening suggestion.

### Trigger

- path src/core/sandbox.ts
- path src/features/checks/sandbox.ts
- docs/design-notes/steps/12-tests-first.md: +- It reads code and writes test files only (`TEST_PATTERNS`). Any other write is refused by a `deny` decision (a decisi
- docs/design-notes/steps/12-tests-first.md: +The lab, not the agent, runs each distinct command once, one at a time, in the checks sandbox, on the worktree as it is
- docs/design-notes/steps/12-tests-first.md: +The lab commits exactly the test files the step created or changed, before the build. From then on, in every run on the
- src/app.ts: +  // The checks' sandbox, shared with tests first. Fails closed: no sandbox for this OS (or its dependencies missing) a
- src/app.ts: +    get allowedDomains() { return allowedDomains(); },
- src/app.ts: -        // Fails closed: no sandbox for this OS (or its dependencies missing) and the server doesn't start.
- src/app.ts: -          get allowedDomains() { return allowedDomains(); },
- src/app.ts: +      // After the plan is approved: a test step writes the tests the plan names, and the checks' sandbox proves they f
- reviewer: It adds a deny path to the runner's canUseTool, adds sandbox read-only paths, runs agent-reported commands in the checks sandbox, and runs git add/commit on paths the agent reported.

### Suggestions

- **git add/commit read the file names from `git status` as pathspecs, not literal paths** (`src/features/testsfirst/index.ts:87`): The test step may create any file whose path matches TEST_PATTERNS, and git status reports those names exactly as written. git reads each name in `git add -- <files>` and `git commit -- <files>` as a pathspec, so wildcards and `:(glob)`-style magic in a name apply. For example, a test file at `:(glob)src/app.t[/test/]` passes the `/test/` pattern, but as a glob it matches `src/app.ts`. If the red-check command (also chosen by the agent, and run in the checks sandbox) changed that non-test file, it would land in the 'tests first' commit. The impact is small: the build agent can write non-test files anyway. But the commit would no longer hold exactly the test files, as R9 requires. — Fix: Run these two git calls with `--literal-pathspecs` (or put `:(literal)` before each path), so each name matches only itself.
