# Security review: The lab's checks run what CI runs

| | |
|---|---|
| Ticket | `t-mxvzr5c4-44c0` |
| Rounds | 1 |

## Round 1: passed

2026-12-20 15:37:34 UTC · strong (high), opus

From a security standpoint, this change is safe to ship. It adds prompt text for the planner and the plan check, plus a structured CI-only list that is stored in plan meta and rendered into plan.md and verification.md. The sandbox, the check runner, tool lists and network allowlists are unchanged. The only new data passed in is the VERIFY_ALLOWED_DOMAINS host list and the OS name, and neither is secret.

### Trigger

- docs/guide/checks.md: +The plan reads the repo's CI config (every workflow, job and matrix entry, whatever triggers it). The check runs the CI
- src/app.ts: +        allowedDomains,
- src/features/checks/index.ts: +  allowedDomains?: string[];
- src/features/checks/index.ts: -export const checks = ({ runCheck, maxFixRounds, testPatterns = TEST_PATTERNS, lastRoundModel, agentSandbox: box }: Che
- src/features/checks/index.ts: +export const checks = ({ runCheck, maxFixRounds, testPatterns = TEST_PATTERNS, lastRoundModel, agentSandbox: box, allow
- src/features/checks/index.ts: +    planOutput: ciPlanOutput(platform, allowedDomains),
- test/features/checks/checks.test.ts: -import { treeOf } from "../../../src/features/checks/index.ts";
- test/features/checks/checks.test.ts: +import { renderVerification, treeOf } from "../../../src/features/checks/index.ts";
- test/features/checks/checks.test.ts: +import { ciCheckInstructions, ciInstructions, ciPlanOutput, parseCiOnly, renderCiOnly, type CiOnlyStep } from "../../..
- test/features/checks/checks.test.ts: +import type { Item, Ticket } from "../../../src/core/store.ts";
- reviewer: It changes what the planner is told about which shell commands the check command may run, based on secrets and allowed network hosts (VERIFY_ALLOWED_DOMAINS), though the sandbox itself is unchanged.

No findings.
