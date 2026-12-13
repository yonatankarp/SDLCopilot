# Approvals: Fix: CodeQL alerts: markdown cells escape `|` but not backslashes; an error response may expose a stack trace

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-13 12:50:53 UTC | AskUserQuestion | `Unexpected server errors (500s, i.e. anything that isn't a deliberate HTTP error) currently send the thrown error's message to the page. The fix guarantees no stack trace is ever sent. What should the page get for these 500s? / The plan.md 'Checks' table cell escapes `\|` but does nothing with newli` | answered ({"Unexpected server errors (500s, i.e. anything that isn't a deliberate HTTP error) currently send the thrown error's message to the page. The fix guarantees no stack trace is ever sent. What should the page get for these 500s?":"Keep error message (Recommended)","The plan.md 'Checks' table cell esc) |
