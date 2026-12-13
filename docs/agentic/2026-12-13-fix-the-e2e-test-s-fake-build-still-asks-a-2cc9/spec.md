# Spec: Fix: The e2e test's fake build still asks a question, which a real build can't

| | |
|---|---|
| Ticket | `t-mxludmec-2cc9` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Since step 09a, a real build has no AskUserQuestion tool. Only the spec and plan phases can ask questions. The e2e lab's fake agent still asks its two questions during the build for "[asks]" tickets, so the e2e test checks a flow that real runs never reach and does not check questions where they actually happen. Maintainers who rely on the e2e suite therefore get false confidence about how questions work.

## Requirements
R1. The lab's fake build must never ask a question. For an "[asks]" ticket, the only thing the build asks the user for is permission to run one command outside the sandbox (today's `touch built.txt` with the sandbox disabled). Approving it lets the command take effect, as it does today.

R2. For a ticket whose request contains "[asks]" and that goes through the spec phase, the fake spec phase asks the same two questions the build used to ask, in the same order, before it returns a spec:
  - "Which operator?": single choice between "+" and "-".
  - "Which files?": multiple choice among "math.js", "README.md" and "package.json".

R3. The spec that the fake spec phase returns after the questions must include the answers it received. A reader of the spec waiting for approval can then see which operator and which files were picked. This proves that the answers reach the agent.

R4. Tickets without "[asks]" behave exactly as they do today in every phase: no question and no command request.

R5. "[asks]" tickets created with "Spec first" unchecked still reach the build's command request, with no question before it. The README screenshot run depends on this: it waits for the build's command request on such a ticket.

R6. The plan phase, the plan check, the review and follow-ups ("[also]") keep their current fake behavior. None of them asks a question.

R7. One e2e test covers the whole flow of a spec-first "[asks]" ticket, in a short browser window as today:
  - The spec's questions appear as the last item in the conversation and are scrolled into view. They are shown one at a time ("1 of 2", then "2 of 2"), and the second question's choices are hidden until the first is answered.
  - The single choice is a radio button, and picking it moves on to the next question. The multiple choice uses checkboxes, and more than one can be picked.
  - After "Send answers", the conversation shows the answers ("→ +" and "→ math.js, README.md"), and the spec waiting for approval contains them.
  - After approving the spec and the plan, the build's command request ("touch built.txt") appears as the last item in the conversation. Its Approve button is in view.
  - After approving the command, the ticket reaches "PR open".

R8. The test must not expect any question during the build. It must fail if a question is still shown during the build.

R9. The real-SDK mode (E2E_MODEL=1), the other e2e tests and the screenshot run keep passing unchanged, apart from the test replaced under R7.

R10. The lab's description of the "[asks]" keyword must match the new behavior: the spec asks questions and the build asks to run a command.

## Acceptance criteria
AC1. Given a spec-first ticket with intent "[asks] add() subtracts." in a 1280×420 window, when the spec phase runs, then the last conversation item contains "Which operator?", the "+" radio button is in view, "1 of 2 ·" is visible and the "math.js" checkbox is hidden.

AC2. Given AC1, when the user checks "+", then "2 of 2 ·" is visible. When the user then checks "math.js" and "README.md" and clicks "Send answers", the conversation contains "→ +" and "→ math.js, README.md".

AC3. Given AC2, when the spec comes up for approval, then the spec text shows "+" as the chosen operator and both "math.js" and "README.md" as the chosen files.

AC4. Given AC3, when the user clicks "Approve and plan" and then "Approve and build", then a command request containing "touch built.txt" is the last conversation item and its "Approve" button is in view. No question item appears between approving the plan and this request.

AC5. Given AC4, when the user clicks "Approve", then the ticket's card shows "PR open" within 20 seconds, and no question was asked during the build.

AC6. Given a ticket with "[asks]" in its intent and "Spec first" unchecked (as in the screenshot run), when the user clicks "Approve and build", then a command request appears and no question is asked.

AC7. Given a ticket without "[asks]" (for example "add() subtracts."), when it runs through spec, plan and build, then no question and no command request appears, the same as today.

AC8. The full e2e suite (lab, screenshots) passes. The real-SDK e2e also passes when run with E2E_MODEL=1.

## Non-goals
- Covering questions in the plan phase.
- Asking questions again when a spec is sent back for changes, or combining "[asks]" with the "Request changes" path.
- Covering a denied, cancelled or unanswered question.
- Changing the product: the build's tool list, how questions or permission requests are shown, or how answers are sent back.
- Changing the real-SDK (E2E_MODEL=1) flow or the fake model.

## Open questions
None
