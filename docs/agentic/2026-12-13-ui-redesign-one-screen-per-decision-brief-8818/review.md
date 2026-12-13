# Review: UI redesign: one screen per decision (brief)

| | |
|---|---|
| Ticket | `t-mxlh96zm-8818` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 06:48:24 UTC · strong (high), opus

The change does what the spec and plan ask. It adds design note step 11 with R1–R12 in order and the sections the plan names, adds a roadmap row to the design-notes index, and adds the planned docs test that keeps the note complete. Nothing under public/ or src/ changes, so the UI behaves as before.

### Acceptance criteria

- ✓ **AC1**: docs/design-notes/steps/11-ui-redesign.md states R1–R12 as bold-labelled paragraphs in order. R6 points to `## Target layout` and R3 points to `## Internals`. docs/design-notes/README.md has the new row `[11](steps/11-ui-redesign.md)`.
- ✓ **AC2**: The `## Target layout` section names the Inbox (#67), the Now/History/Debug tabs (#68, #69) and the new-ticket dialog (#70). It also gives the order Needs you → Working on it → On GitHub → Done. R11 says #67 and #69 come first and are independent, and #68 and #70 follow in any order.
- ✓ **AC3**: The `## Internals` section lists model tier, branch name, session id, per-run cost, raw diff, tool calls, step dashes and relative time stamp ("now"). It ends by saying these appear only in Debug or behind a folded details control.
- ✓ **AC4**: `## Checklist for each child issue` has 9 `- [ ]` items. They cover what was removed (R5), the real ticket and what was above the fold (R8), the primary action visible without scrolling (R2), live updates keeping open sections, scroll position and typed text (R9), and axe passing in light and dark (R7). They also cover R3, R4 and R10.
- ✓ **AC5**: The diff touches only docs/design-notes/README.md, docs/design-notes/steps/11-ui-redesign.md and test/docs/docs.test.ts. No public/ or src/ files change. `npm run check && npm test` passes. The note mentions `public/css/core/base.css` in backticks, and that file exists.

### Planned tests

- ✓ **test/docs/docs.test.ts: "the UI redesign rules cover every shared requirement"**: It sits right after "design notes keep every step and lesson" and reads the note with the existing `read` helper. It checks the index link `](steps/11-ui-redesign.md)`, checks that `**R${n}. ` appears in strictly increasing order for n = 1..12, and checks the screen names, child-issue numbers and Inbox order string. Lowercased, it checks all eight internals. It cuts the checklist section at the next `\n## ` and asserts at least 5 `- [ ] ` lines and the six keywords. All of this matches the plan.

No findings.
