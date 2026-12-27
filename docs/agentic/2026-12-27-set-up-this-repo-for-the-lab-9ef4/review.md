# Review: Set up this repo for the lab

| | |
|---|---|
| Ticket | `t-my62xt9l-9ef4` |
| Rounds | 1 |

## Round 1: passed

2026-12-27 17:01:49 UTC · strong (high), opus

The change does what the spec and plan ask. Only `CLAUDE.md` changes. It gains a "Checks for the lab" section at the end, and it matches the plan's text word for word, with the measured time ("about 3 minutes") filled in. I checked the command against the code: the test flags match `npm test` in package.json, and only the two left-out files import `test/sandbox.ts`, the only file that reads `REQUIRE_SANDBOX`. Every acceptance criterion is met, and I have no findings.

### Acceptance criteria

- ✓ **AC1**: The diff touches only CLAUDE.md. It is one hunk of added lines after `## Test strength`; no existing line changes. The two blank lines before the new heading match how the file already separates sections.
- ✓ **AC2**: CLAUDE.md:56 `## Checks for the lab`. The command is a single line in the fenced block at line 60.
- ✓ **AC3**: The command at CLAUDE.md:60 is the same string as the plan's check command and the agreed check that passed.
- ✓ **AC4**: The command starts with `npx tsc &&` (whole project, as in CI). Then `node --import ./test/tmp.ts --test --test-timeout=300000` (the same flags as `npm test` in package.json:19) runs every `test/**/*.test.ts` from `find test -name '*.test.ts'`, except the two `! -path` files.
- ✓ **AC5**: The env vars `GIT_CONFIG_COUNT`/`KEY_n`/`VALUE_n` give an identity without writing any config file. The bullet at CLAUDE.md:66 says so. The agreed check run, which includes the committing tests, passed.
- ✓ **AC6**: CLAUDE.md:67 names `test/core/sandbox.test.ts` and `test/features/checks/sandbox.test.ts`, with the nested-sandbox reason. Grep confirms they are the only tests that import `test/sandbox.ts` or call `createCheckRunner`.
- ✓ **AC7**: CLAUDE.md:68 says `REQUIRE_SANDBOX` is not set, with the reason. This matches the code: only `test/sandbox.ts` reads it, and only the two left-out files import it.
- ✓ **AC8**: CLAUDE.md:64 gives 'about 3 minutes on macOS'. CLAUDE.md:65 lists Node 24 or newer, npm, git, the installed dependencies, no network hosts and no caches.
- ✓ **AC9**: CLAUDE.md:71-73 list package-lock.json/`npm install`, docs/images/*.png/`npm run screenshots` and docs/images/demo.gif/`npm run demo` with ffmpeg, each with when it is needed.
- ✓ **AC10**: CLAUDE.md:76-80 cover the Linux and Windows jobs, the runner sandbox setup (apt-get, sysctl, the bwrap probe, windows-install), the audit, e2e, the evals reminder, the Dependabot auto-merge and the nightly report, each with a reason. The audit's reason differs from R7's network reason, as the plan decided, because the registry is reachable here.
- ✓ **AC11**: Plan step 2 defines the handoff's 'Needs you' entry; it is not a repo file, so the diff cannot show it. The measured ~3 minutes is far under CHECK_TIMEOUT_MIN (15), and the command needs no hosts or extra tools, so 'nothing needed' is the expected entry.

No findings.
