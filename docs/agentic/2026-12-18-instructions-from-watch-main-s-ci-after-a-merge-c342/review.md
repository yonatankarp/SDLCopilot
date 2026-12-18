# Review: Instructions from: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxt4p7if-c342` |
| Rounds | 3 |

## Round 1: 1 blocking, sent back to the build

2026-12-18 19:07:31 UTC · strong (high), opus

Both requested Tests bullets are in CLAUDE.md, word for word. But the diff also adds three sections the request doesn't ask for: Acceptance criteria, Reuse and E2E. They come from a different ticket (t-mxt54phg-7f5c, written up in docs/agentic/...-7f5c/intent.md), so this change goes beyond its request.

### Acceptance criteria

- ✓ **AC1**: CLAUDE.md lines 1-2: the '## Tests' heading and the bullet on checking every part of a named test or AC are present word for word.
- ✓ **AC2**: CLAUDE.md line 4: the bullet on adding tests to the existing feature test file and sharing helpers is present word for word, under the Tests section.

### Blocking

- **Adds three sections from another ticket that this request doesn't ask for** (`CLAUDE.md`): The request asks for two bullets under '## Tests' and nothing else. The diff also adds '## Acceptance criteria', '## Reuse' and '## E2E'. All three are copied word for word from the proposal for ticket t-mxt54phg-7f5c (docs/agentic/2026-12-18-instructions-from-a-security-review-for-risky-7f5c/intent.md), which has its own branch. Shipping them here mixes two tickets' changes, and the two branches will conflict when both create CLAUDE.md. Fix: remove lines 6-13 so the file holds only the '## Tests' section.

### Suggestions

- **Blank line between the two bullets in the Tests list** (`CLAUDE.md`): The second bullet is meant to sit in the same '## Tests' list, but a blank line separates it from the first. That makes a loose Markdown list. Removing the blank line would keep both bullets in one tight list.

## Round 2: 1 blocking, sent back to the build

2026-12-18 19:07:48 UTC · strong (high), opus

I found nothing that blocks. CLAUDE.md now holds only the '## Tests' section, and both bullets match the request word for word. The extra sections from ticket 7f5c are gone. One small issue from last round remains: a blank line still separates the two bullets.

### Acceptance criteria

- ✓ **AC1**: CLAUDE.md lines 1-2: the '## Tests' heading and the first bullet (test every part of a named test or criterion), word for word as requested.
- ✓ **AC2**: CLAUDE.md line 4: the second bullet (add tests to the feature's existing test file and share helpers), word for word as requested.

### Previous round

- ? not followed up, still open (blocking): **Adds three sections from another ticket that this request doesn't ask for**
- ? not followed up, still open (suggestion): **Blank line between the two bullets in the Tests list**

### Blocking

- **Adds three sections from another ticket that this request doesn't ask for** (`CLAUDE.md`): The request asks for two bullets under '## Tests' and nothing else. The diff also adds '## Acceptance criteria', '## Reuse' and '## E2E'. All three are copied word for word from the proposal for ticket t-mxt54phg-7f5c (docs/agentic/2026-12-18-instructions-from-a-security-review-for-risky-7f5c/intent.md), which has its own branch. Shipping them here mixes two tickets' changes, and the two branches will conflict when both create CLAUDE.md. Fix: remove lines 6-13 so the file holds only the '## Tests' section.

### Suggestions

- **Blank line between the two bullets in the Tests list** (`CLAUDE.md`): The second bullet is meant to sit in the same '## Tests' list, but a blank line separates it from the first. That makes a loose Markdown list. Removing the blank line would keep both bullets in one tight list.

## Round 3: 1 blocking, sent back to the build

2026-12-18 19:08:06 UTC · strong (high), opus

The change creates CLAUDE.md with a '## Tests' section holding both requested bullets, worded exactly as in the request. The extra sections from the other ticket are gone. The only thing left from last round is the cosmetic blank line between the two bullets.

### Acceptance criteria

- ✓ **1**: CLAUDE.md lines 1-2: the '## Tests' heading and the bullet about checking every part of a plan-named test or acceptance criterion, word for word as in the request.
- ✓ **2**: CLAUDE.md line 4: the bullet about adding tests to the existing feature test file and not copying setup helpers and fake gh, word for word as in the request.

### Previous round

- ? not followed up, still open (blocking): **Adds three sections from another ticket that this request doesn't ask for**
- ? not followed up, still open (suggestion): **Blank line between the two bullets in the Tests list**

### Blocking

- **Adds three sections from another ticket that this request doesn't ask for** (`CLAUDE.md`): The request asks for two bullets under '## Tests' and nothing else. The diff also adds '## Acceptance criteria', '## Reuse' and '## E2E'. All three are copied word for word from the proposal for ticket t-mxt54phg-7f5c (docs/agentic/2026-12-18-instructions-from-a-security-review-for-risky-7f5c/intent.md), which has its own branch. Shipping them here mixes two tickets' changes, and the two branches will conflict when both create CLAUDE.md. Fix: remove lines 6-13 so the file holds only the '## Tests' section.

### Suggestions

- **Blank line between the two bullets in the Tests list** (`CLAUDE.md`): The second bullet is meant to sit in the same '## Tests' list, but a blank line separates it from the first. That makes a loose Markdown list. Removing the blank line would keep both bullets in one tight list.
