# Security review: Risky changes wait for a human before auto-merge

| | |
|---|---|
| Ticket | `t-mxufp2rf-754a` |
| Rounds | 1 |

## Round 1: passed

2026-12-19 15:53:05 UTC · strong (high), opus

I found nothing that blocks shipping this change. The new Merge endpoint is a token-protected `/api/tickets` POST like the others. It merges only a `pr_held` ticket whose current head equals `held_sha` with CI passing, and pins that commit with `--match-head-commit`. The gh API path is built from the already-validated `prRef` regex, with args passed as an array. A failed or incomplete file list never merges. Two hardening suggestions follow about ways a PR could get around the hold.

### Trigger

- docs/guide/configuration.md: +| `RISKY_PATHS` | `src/core/permissions.ts, src/features/checks/sandbox.ts, src/core/runner.ts` | Comma-separated globs
- docs/guide/shipping.md: +When a pull request changes a file that matches `RISKY_PATHS` (by default the lab's own permission, sandbox and runner 
- test/features/ship/ship.test.ts: +import { parseRiskyPaths } from "../../../src/features/ship/risky.ts";
- test/features/ship/ship.test.ts: +  const s = await heldPr(undefined, ["src/core/permissions.ts"]);
- test/features/ship/ship.test.ts: +  assert.match(heldNotes(s)[0].text, /`src\/core\/permissions\.ts`/);
- test/features/ship/ship.test.ts: +  assert.deepEqual(s.shipper.heldOf("t-1")!.files, ["src/core/permissions.ts"]);
- test/features/ship/ship.test.ts: +test("risky: sandbox.ts and runner.ts are each held by default", async () => {
- test/features/ship/ship.test.ts: +  for (const f of ["src/features/checks/sandbox.ts", "src/core/runner.ts"]) {
- test/features/ship/ship.test.ts: +  const s = await heldPr("", ["src/core/permissions.ts"]);
- test/features/ship/ship.test.ts: +  const g = "docs/**/*.md, src/**/secret*.ts";
- reviewer: It controls whether changes to the lab's own permission, sandbox and runner files merge without a person. It adds a gh API shell call and a new merge endpoint, using globs built from env and owner/repo values parsed from the PR URL.

### Suggestions

- **The hold doesn't protect its own code, so a PR that weakens it auto-merges** (`src/features/ship/risky.ts:3`): Who: an agent run influenced by prompt injection (for example a PR comment or an issue body). It opens or updates a PR that changes only src/features/ship/risky.ts (empties RISKY_DEFAULTS) or ship.ts / app.ts (skips riskOf). None of those paths are in the default list, so the PR auto-merges once CI is green. After the next server restart the hold is gone, and a later PR to src/core/permissions.ts merges without a person. The default list follows R2, so this is a hardening gap, not a code bug. — Fix: Add the files that enforce the hold to the defaults: src/features/ship/risky.ts, src/features/ship/ship.ts, and where RISKY_PATHS is read in src/app.ts. Or tell users in docs/guide/configuration.md to add them.
- **Path matching is case-sensitive, but the lab runs on case-insensitive filesystems (macOS)** (`src/features/ship/risky.ts:26`): A PR could add a path that differs only in case, such as `src/core/Permissions.ts`, using plumbing like `git update-index --cacheinfo`. The anchored, case-sensitive regex doesn't match it, so the PR auto-merges. When main is checked out on a default macOS filesystem, both index entries map to one file. The case-variant content can end up as the permissions.ts that Node loads. This requires a deliberately crafted case collision. — Fix: Build the glob regex with the `i` flag, or lowercase both the glob and the path before matching.
