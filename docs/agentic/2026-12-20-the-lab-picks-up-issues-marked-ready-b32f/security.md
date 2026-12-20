# Security review: The lab picks up issues marked ready

| | |
|---|---|
| Ticket | `t-mxvzvlmy-b32f` |
| Rounds | 1 |

## Round 1: passed

2026-12-20 15:45:29 UTC · strong (high), opus

From a security standpoint this change is safe to ship. I found no exploitable issues. Auto-start is off by default. It only acts on issues whose author is OWNER, MEMBER or COLLABORATOR (checked against the shared TRUSTED list), only in repos that pass the existing `allowed()` filter, and the ticket goes through the same `startTicket` validation as the new-ticket dialog, with auto-approve off. Each gh call passes its arguments as an array. Values that come from an issue (issue numbers, and blocker repo names matched by the `[\w.-]+/[\w.-]+#\d+` pattern) only feed read-only `gh issue view` lookups or fixed label edits. The text from the issue goes into the prompt the same way as in the dialog: the body is quoted, and only comments from trusted people are included.

### Trigger

- src/features/issues/github.ts: +  /** The author's association with the repo (OWNER, MEMBER, COLLABORATOR, CONTRIBUTOR, NONE…). */
- src/features/issues/github.ts: -    number title body createdAt updatedAt author { login } labels(first: 20) { nodes { name } }
- src/features/issues/github.ts: +    number title body createdAt updatedAt author { login } authorAssociation labels(first: 20) { nodes { name } }
- src/features/issues/github.ts: +      association: i.authorAssociation ?? "NONE", createdAt: i.createdAt, updatedAt: i.updatedAt, body: i.body ?? "",
- src/features/issues/index.ts: +  // Auto-start: every poll looks at the offered GitHub repos for open, unblocked "agent: ready" issues by trusted auth
- src/features/tickets/index.ts: +  // A filled-in intent form (checked against the form, written as Markdown), or free text ("Blank", curl).
- src/features/tickets/index.ts: -          // A filled-in intent form (checked against the form, written as Markdown), or free text ("Blank", curl).
- test/features/issues/deps.test.ts: -    number: 7, title: "T", author: "ana", labels: ["bug"], createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00
- test/features/issues/deps.test.ts: +    number: 7, title: "T", author: "ana", labels: ["bug"], association: "NONE", createdAt: "2026-01-01T00:00:00Z", upda
- test/features/issues/issues.test.ts: +import { execFileSync } from "node:child_process";
- reviewer: It runs gh commands on a timer and starts agent tickets on its own from external GitHub issue content, with a trust boundary based on the author's association.

No findings.
