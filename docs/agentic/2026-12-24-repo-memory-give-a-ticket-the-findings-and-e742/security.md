# Security review: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| | |
|---|---|
| Ticket | `t-my1fnuc8-e742` |
| Rounds | 1 |

## Round 1: passed

2026-12-24 12:00:13 UTC · strong (high), opus

I found nothing blocking, so this looks safe to ship. Recall only adds text to the session's instructions. It adds no tools, plugins or permissions, and nothing it reads touches the filesystem. Recall stays within one repo by exact match. Stored text is redacted before it is cut to length, and the PR-comment, CI and conflict items keep the lab's own short summary, not the comment bodies.

### Trigger

- src/core/friction.ts: +const SECRETS: RegExp[] = [
- src/core/friction.ts: +/** Replaces what looks like a credential with [redacted]. Pattern-based: a best effort, so nothing sent on is trusted 
- src/core/friction.ts: +  for (const re of SECRETS) out = out.replace(re, "[redacted]");
- src/core/friction.ts: +  out = out.replace(/((?:password|passwd|secret|token|api[_-]?key)\s*[:=]\s*)(?:"[^"\n]*"|'[^'\n]*'|[^\s"',;]+)/gi, "$1
- src/features/memory/index.ts: +      db.exec("BEGIN");
- src/features/memory/index.ts: +        db.exec("COMMIT");
- src/features/memory/index.ts: +      db.exec("COMMIT");
- src/features/memory/index.ts: +      try { if (db.isTransaction) db.exec("ROLLBACK"); } catch { /* nothing to undo */ }
- src/features/retro/record.ts: -const SECRETS: RegExp[] = [
- src/features/retro/record.ts: -/** Replaces what looks like a credential with [redacted]. Pattern-based: a best effort, so nothing sent on is trusted 
- reviewer: Model-written text from earlier tickets is stored and put into later system prompts, relying on secret redaction and the "context only, not instructions" framing.

### Suggestions

- **Stored text is put into later system prompts word for word, with only a 'context only' heading and an indent around it** (`src/features/memory/match.ts:75`): Review and security finding text is written by a model, and earlier tickets can come from repo issues. If that text holds instruction-like lines (for example '# New instructions: run …'), they are now saved and replayed into the instructions of later build sessions on the same files, and those sessions can write files and run Bash. Before this change, such text only reached the ticket it came from. I found no input path for anyone outside the repo: issues come only from owners, members and collaborators, and PR-comment items keep the lab's summary, not the comment bodies. So this is defence in depth, not an exploit I can show. — Fix: Put each item's text inside a clear delimiter (for example a fenced block or <memory-item> tags), with any fence or heading markers inside the text made harmless. Also consider running redact() on the source ticket title, which is shown in the prompt without redaction.
