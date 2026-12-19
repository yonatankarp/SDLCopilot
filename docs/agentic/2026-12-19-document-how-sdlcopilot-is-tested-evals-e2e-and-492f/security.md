# Security review: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

| | |
|---|---|
| Ticket | `t-mxueksrg-492f` |
| Rounds | 1 |

## Round 1: passed

2026-12-19 12:51:28 UTC · strong (high), opus

The change is safe to ship from a security standpoint. It only changes documentation (README.md, docs/testing.md, docs/guide/evals.md, docs/development.md) and adds string checks to test/docs/docs.test.ts. The words that triggered this review (sandbox, permission, canUseTool, ../) appear only in prose and in relative markdown links, and no code paths that run change.

### Trigger

- docs/guide/evals.md: +How the evals fit with the other tests: [How it's tested](../testing.md).
- docs/guide/evals.md: +- `hidden/`: `*.test.js` files the agent never sees. After the build ends they are copied into the worktree as `.eval-h
- test/docs/docs.test.ts: +  has("Real-SDK e2e", ["only the model is faked", "tool calls", "sandbox", "permission"]);
- test/docs/docs.test.ts: +  assert.ok(t.includes("](../testing.md)"));
- docs/testing.md: +One ticket, from the dialog to an open pull request, runs on the real Agent SDK and its CLI, with the real tools, `canU
- docs/testing.md: +**Catches:** breakage in how the pipeline uses the SDK: tool calls, the sandbox and permission handling.

No findings.
