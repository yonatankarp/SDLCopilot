# Review: Instructions from: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxt4p7if-c342` |
| Rounds | 6 |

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

## Round 1: 3 blocking, sent back to the build

2026-12-19 09:05:51 UTC · strong (high), opus

This change should not be accepted as it stands. Both requested bullets are in CLAUDE.md with the right wording, but they replace the file instead of being appended to it. The existing "Acceptance criteria", "Reuse" and "E2E" sections are deleted, and the request did not ask for that. The second bullet also sits after a blank line rather than inside the "## Tests" list.

### Acceptance criteria

- ≠ **AC1**: CLAUDE.md lines 1-2: the "## Tests" section and its first bullet match the request word for word. But they replace the existing content instead of being appended, so the Acceptance criteria, Reuse and E2E sections are gone.
- ≠ **AC2**: CLAUDE.md line 4: the bullet about adding tests to the feature's existing test file matches the request word for word. It belongs to the same edit that deletes the existing sections, so it is not an append either.

### Blocking

- **Existing CLAUDE.md sections were deleted instead of appended to** (`CLAUDE.md`): Both items in the request say "(append)", but the diff removes the "## Acceptance criteria", "## Reuse" and "## E2E" sections. Those are the rules about fixing code instead of tests, importing shared helpers instead of copying them, and updating the e2e fake model. Losing them would bring back the problems they were written to stop. Fix: put those three sections back unchanged and add the new "## Tests" section after them.
- **AC1 is changed**: CLAUDE.md lines 1-2: the "## Tests" section and its first bullet match the request word for word. But they replace the existing content instead of being appended, so the Acceptance criteria, Reuse and E2E sections are gone.
- **AC2 is changed**: CLAUDE.md line 4: the bullet about adding tests to the feature's existing test file matches the request word for word. It belongs to the same edit that deletes the existing sections, so it is not an append either.

### Suggestions

- **Second bullet is cut off from the Tests list by a blank line** (`CLAUDE.md`): There is an empty line between the two bullets under "## Tests". The request shows the second bullet with no heading, so it is meant to continue the same list. Removing the blank line keeps both bullets in one list, the same way the other sections are formatted.

## Round 2: passed

2026-12-19 09:06:16 UTC · strong (high), opus

The change now appends a "## Tests" section to CLAUDE.md, after the Acceptance criteria, Reuse and E2E sections, which are unchanged. Both bullets match the request word for word. The only thing left from round 1 is the blank line between the two bullets.

### Acceptance criteria

- ✓ **AC1**: CLAUDE.md lines 10-11: the "## Tests" heading and the bullet about checking every part of a named test or AC (both branches of an "or", each "no X" claim) match the request exactly. They are appended after the existing sections (lines 1-8), which are unchanged.
- ✓ **AC2**: CLAUDE.md line 13: the bullet about adding tests to the feature's existing test file and sharing helpers matches the request exactly. It is appended under ## Tests, and nothing else in the file is touched.

### Previous round

- ✓ fixed: **Existing CLAUDE.md sections were deleted instead of appended to**: The diff now only adds lines after the E2E section. Lines 1-8 (Acceptance criteria, Reuse, E2E) are present and unchanged.
- ● still open (suggestion): **Second bullet is cut off from the Tests list by a blank line**: CLAUDE.md line 12 is still an empty line between the two bullets under ## Tests. Markdown still treats this as one loose list, so this stays a suggestion.
- ✓ fixed: **AC1 is changed**: The ## Tests heading and first bullet are now appended without removing the existing content.
- ✓ fixed: **AC2 is changed**: The second bullet is now part of a pure append. No existing sections are removed.

### Suggestions

- **Second bullet is cut off from the Tests list by a blank line** (`CLAUDE.md`): There is an empty line between the two bullets under "## Tests". The request shows the second bullet with no heading, so it is meant to continue the same list. Removing the blank line keeps both bullets in one list, the same way the other sections are formatted.

## Round 1: passed

2026-12-19 09:09:25 UTC · strong (high), opus

I found nothing that blocks this change. It appends both requested rules to CLAUDE.md, word for word, under a new "## Tests" heading. The plan is empty, so there are no plan tests to check. The only small issue is a blank line between the two bullets.

### Acceptance criteria

- ✓ **AC1**: CLAUDE.md lines 10-11: the new '## Tests' heading and the 'check every part of it' bullet, matching the requested text exactly.
- ✓ **AC2**: CLAUDE.md line 13: the 'Add new tests to the existing test file for the feature' bullet, matching the requested text exactly, under the Tests heading.

### Suggestions

- **Stray blank line between the two Tests bullets** (`CLAUDE.md`): The other sections of CLAUDE.md use tight lists with no blank lines between items. The blank line at line 12 makes the Tests list a loose list, which doesn't match the rest of the file. Removing it would keep the formatting consistent. The content is unaffected.
