# Security review: A ticket waits for the issues GitHub says block it

| | |
|---|---|
| Ticket | `t-my62z5ze-53aa` |
| Rounds | 1 |

## Round 1: passed

2026-12-27 17:52:02 UTC · strong (high), opus

I found nothing exploitable, so security-wise this is safe to ship. The new gh calls get their arguments as an array, with no shell. Issue numbers come from `\d+` or the database, the GraphQL owner and name are passed with `-f` (taken literally), and only the database integer goes through `-F`, so nothing can trigger an `@file` read. The issue body is untrusted, but it only adds read-only `gh issue view` lookups, run with your own token, of issues you can already see. The new links can't carry a `javascript:` URL: they are either built as `https://github.com/...` or are the URL GitHub itself returns. Text from gh errors is rendered through the sanitising `md()`.

### Trigger

- test/features/checks/checks.test.ts: +  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a],
- test/features/issues/issues.test.ts: +import { execFileSync } from "node:child_process";
- test/features/issues/issues.test.ts: +    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, stdio: "pipe" });
- reviewer: It runs new gh commands (graphql and issue view, with repo and number taken from issue bodies and accepted links) and a git fetch/merge on the ticket's worktree, and it adds external links to the page.

No findings.
