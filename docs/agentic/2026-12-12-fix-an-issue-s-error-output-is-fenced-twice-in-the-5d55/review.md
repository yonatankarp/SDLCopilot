# Review: Fix: an issue's Error output is fenced twice in the ticket

| | |
|---|---|
| Ticket | `t-mxkcwwdx-5d55` |
| Rounds | 3 |

## Round 1: passed

2026-12-12 14:04:26 UTC · strong (high), opus

The change does what the plan describes. The server now matches the issue form and strips GitHub's fence from `render` textareas only. The route returns `prefill: { form, answers }` and no longer returns `sections`. The dialog only sets values from that and no longer has the `shortcut:` comment. `renderAnswers` is unchanged. Every named test is there, both unit and e2e, and its assertions match what the plan specifies. Nothing is missing or wrong against the spec's requirements and acceptance criteria.

No findings.

## Round 1: passed

2026-12-12 17:53:27 UTC · strong (high), opus

The change does what the spec and plan ask. Issue-to-form matching now happens on the server in `prefill.ts`. `unfence` takes GitHub's fence off `render` textareas only, and only when the whole text is one fenced block. The new `tickets` api feature lets the issues feature read the forms without importing tickets code. The dialog only sets values, and the `shortcut:` comment is gone. Every test the plan named is in the diff: the unfence and prefillFrom unit tests, the route test, the renderAnswers test, and the e2e fixture and assertions. They cover AC1–AC11, and I found no bugs or departures from the plan.

No findings.

## Round 1: passed

2026-12-12 18:01:58 UTC · strong (high), opus

The change does what the spec and plan ask. GET /api/issues/:n now matches the issue to a form on the server (through the new "tickets" feature, which only exposes the forms) and returns `prefill: { form, answers }`. GitHub's outer fence is removed only from `render` textareas, and only when the whole text is one block; `unfence` follows the plan's algorithm step by step. The dialog now only sets field values, and the `shortcut:` comment is gone. The unit, route, renderAnswers and e2e tests cover every acceptance criterion the plan maps to them. The e2e dialog check still has to be run by hand (`npm run e2e`), since `npm run check && npm test` doesn't include it.

No findings.
