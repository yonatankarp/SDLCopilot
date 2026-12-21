# Security review: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxwzquqb-d7c0` |
| Rounds | 1 |

## Round 1: passed

2026-12-21 09:24:23 UTC · strong (high), opus

Safe to ship. The new audit job runs on `pull_request`, not `pull_request_target`, and the workflow only has `contents: read`. The base ref reaches the shell through an env var, so it can't be used to inject commands. `spawnSync` runs `npm` with a fixed argument list and no shell. Registry text written into `::error`/`::warning` commands is flattened to one line and `%` is escaped, so it can't start a new workflow command.

### Trigger

- ci/audit.ts: +import { spawnSync } from "node:child_process";
- ci/audit.ts: +      const id = /GHSA-[\w-]+/.exec(url)?.[0] ?? `npm-${via.source}`;
- ci/audit.ts: +    const npm = spawnSync("npm", AUDIT_ARGS, { encoding: "utf8", maxBuffer: 64 << 20, timeout: 120_000 });
- test/ci/audit.test.ts: +import { spawnSync } from "node:child_process";
- test/ci/audit.test.ts: +import { ALLOW_FILE, AUDIT_ARGS, lockPackages, parseAllowlist, runAudit } from "../../ci/audit.ts";
- test/ci/audit.test.ts: +const root = path.join(import.meta.dirname, "../..");
- test/ci/audit.test.ts: +  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-"));
- test/ci/audit.test.ts: +    fs.writeFileSync(path.join(dir, name), text);
- test/ci/audit.test.ts: +    return path.join(dir, name);
- test/ci/audit.test.ts: +    spawnSync(
- reviewer: It adds a CI job that fetches git refs and runs `npm audit` over the network through spawnSync. It also writes registry-supplied advisory text into workflow commands (::error/::warning) and GITHUB_STEP_SUMMARY.

No findings.
