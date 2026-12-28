# Security review: A ticket waits for the issues GitHub says block it

| | |
|---|---|
| Ticket | `t-my62z5ze-53aa` |
| Rounds | 3 |

## Round 1: passed

2026-12-27 17:52:02 UTC · strong (high), opus

I found nothing exploitable, so security-wise this is safe to ship. The new gh calls get their arguments as an array, with no shell. Issue numbers come from `\d+` or the database, the GraphQL owner and name are passed with `-f` (taken literally), and only the database integer goes through `-F`, so nothing can trigger an `@file` read. The issue body is untrusted, but it only adds read-only `gh issue view` lookups, run with your own token, of issues you can already see. The new links can't carry a `javascript:` URL: they are either built as `https://github.com/...` or are the URL GitHub itself returns. Text from gh errors is rendered through the sanitising `md()`.

### Trigger

- test/features/checks/checks.test.ts: +  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a],
- test/features/issues/issues.test.ts: +import { execFileSync } from "node:child_process";
- test/features/issues/issues.test.ts: +    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, stdio: "pipe" });
- reviewer: It runs new gh commands (graphql and issue view, with repo and number taken from issue bodies and accepted links) and a git fetch/merge on the ticket's worktree, and it adds external links to the page.

No findings.

## Round 1: passed

2026-12-27 18:09:13 UTC · strong (high), opus

I found nothing that blocks this change. The new gh calls go through argument arrays, never a shell. In the GraphQL query, owner and name are sent as raw `-f` variables, and the issue number is a number from the stored issue link. Blocker references taken from issue bodies only match `[\w.-]+/[\w.-]+#\d+`, so a body can't inject flags or a path. The branch update runs the same `git fetch origin <base>` / merge that `mergeBaseInto` already runs, on a base branch name that `check-ref-format` has already checked.

### Trigger

- test/features/checks/checks.test.ts: +  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a],
- test/features/issues/issues.test.ts: +import { execFileSync } from "node:child_process";
- test/features/issues/issues.test.ts: +    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, stdio: "pipe" });
- reviewer: It runs new gh and git commands (graphql, issue view, git fetch/merge in the worktree) with repo and issue values taken from GitHub data and issue bodies.

### Suggestions

- **An issue body can set how many `gh issue view` calls run, and against which repos, on every PR poll** (`src/features/issues/index.ts:212`): Anyone who can write an issue body (or edit it later) can list many "depends on owner/name#n" references. `blockersOf` then runs one `gh issue view -R <repo>` per reference with the user's gh credentials. It does this at the first check and again on every PR poll look (and at every lab merge) while the ticket waits. It can also hold the ticket waiting forever by naming any open issue. The damage is limited: the lab reads only state, title and url, and shows them only to the local user. So this is wasted API quota and a held ticket, not data leaving the machine. — Fix: Cap how many body or suggestion blockers are read per check (for example 20, and name the rest as unreadable). Also consider reading only blockers in the ticket repo's own owner, or in repos the lab knows.

## Round 1: passed

2026-12-27 18:54:38 UTC · strong (high), opus

Nothing here blocks shipping. The new gh calls pass their arguments as a list, with no shell. The issue references they use come from GitHub's own data or from bodyBlockers' restrictive regex, so a hostile issue body can at most make the lab do read-only lookups. The branch update reuses mergeBaseInto's existing fetch and merge (lab git in the worktree). Blocker text reaches the page through DOM text nodes or md(), never innerHTML.

### Trigger

- test/features/checks/checks.test.ts: +  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a],
- test/features/issues/issues.test.ts: +import { execFileSync } from "node:child_process";
- test/features/issues/issues.test.ts: +    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, stdio: "pipe" });
- reviewer: It adds gh calls (GraphQL and issue view) built from issue references, a git fetch/merge in the ticket's worktree, and GitHub links built from issue data in the page.

### Suggestions

- **Board blocker links use the raw `b.url` as href instead of `githubLink`'s https://github.com/ check** (`public/js/core/board.js:114`): Not exploitable today. `b.url` comes from GitHub (the GraphQL `url` field or `gh issue view --json url`), or the server builds it from a validated key. If a later change let that value come from elsewhere (a stored suggestion, an edited item), a `javascript:` URL would end up as the href of a link in the Working row. The Now screen in gates.js already checks the same data through `githubLink`. — Fix: Build the link with `githubLink(b.url, b.label, { onclick: (e) => e.stopPropagation() }) ?? b.label`, as the Now screen does.
