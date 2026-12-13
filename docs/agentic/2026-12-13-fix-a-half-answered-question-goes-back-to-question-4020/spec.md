# Spec: Fix: A half-answered question goes back to question 1 when the Now screen redraws

| | |
|---|---|
| Ticket | `t-mxlwtpeg-4020` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
When you answer the agent on the Now screen (a question with several parts, send-back feedback, a reply, the check command), any item or delta event redraws the screen and wipes what you've entered. A multi-question card jumps back to "1 of N" with its choices cleared. You lose work mid-answer, and the e2e test "the agent's requests: approve a command, answer a question, and the build goes on" fails about 2 runs in 3.

## Requirements
R1. When the Now screen redraws while a question card is still pending, it shows the same question you were on (e.g. it stays on "2 of 2", not "1 of 2"). The Back button and the Next / "Send answer(s)" button match that step.

R2. A redraw keeps every choice you've made on a pending question card, on every question in it and not only the one showing: checked radio buttons, ticked checkboxes, and any text typed in "Other".

R3. A redraw keeps what you've typed or changed in any other form on the Now screen that waits for you: the spec/plan feedback box (used to approve with a note or to request changes), the plan's check command (including an edited or cleared one), and the reply/follow-up box.

R4. If a field had focus before a redraw, it still has focus afterwards, with the cursor or selection in the same place, so typing isn't interrupted. A redraw doesn't move focus anywhere else (for example to a card's first input).

R5. Each card that waits for you keeps its own entries. With more than one pending card on screen, a redraw doesn't mix up their entries.

R6. Entries are kept as long as the card is still waiting for you. Once it's resolved (answered, declined, approved, sent back, or no longer pending for any other reason, including from elsewhere), it shows its resolved form and its unsent entries are thrown away. If a new card later waits for you, it starts empty.

R7. Entries are kept across tab switches within the open ticket (e.g. leaving the conversation for another tab and coming back). They're thrown away when you open another ticket or close the ticket view. Coming back to the ticket then starts a pending question at question 1 with nothing entered.

R8. Submitting still sends exactly what is shown at that moment, including entries kept across redraws. Sending works as before: e.g. multi-select answers are comma-separated and "Other" overrides the choice.

R9. Today's redraw behaviour otherwise stays the same: new items and streamed text still appear as events arrive, the pending card stays last, and the existing scroll behaviour (bring something new into view, follow the bottom when you're near it) is unchanged.

R10. The e2e test stays as it is, with no waits added to it. It must pass reliably because the redraw no longer resets the form, not because events are timed differently.

## Acceptance criteria
AC1. Given a pending question card with 2 questions, when you pick "+" for question 1 (it moves to "2 of 2") and then an item or delta event arrives, then the card still shows "2 of 2" with its options (e.g. the `math.js` checkbox), and Back is visible.

AC2. Given the same card on "2 of 2", when you tick `math.js`, type "foo" in question 2's "Other", let several events arrive, and then send, then the answers sent are question 1 → "+" and question 2 → "foo".

AC3. Given a pending question on "2 of 2", when you go Back to "1 of 2" after events have arrived, then "+" is still selected.

AC4. Given a pending spec or plan with feedback typed and (for a plan) the check command edited, when events arrive, then both the feedback text and the edited command are unchanged. Approving or requesting changes sends those values.

AC5. Given the cursor in the middle of the feedback box (or "Other", or the reply box) and partway through typing, when an event arrives, then focus and cursor position are unchanged, and the next key you press goes in at that position.

AC6. Given a half-answered pending question, when you switch to another tab of the same ticket and back, then the question, step, and choices are unchanged.

AC7. Given a half-answered pending question, when you open another ticket and come back (or close and reopen the view), then the card shows "1 of 2" with nothing selected.

AC8. Given a half-answered pending question, when it becomes resolved (e.g. declined, or answered elsewhere), then the card shows its resolved form. A later new pending question starts empty at question 1.

AC9. Running `for i in 1 2 3; do npx playwright test -g "the agent's requests: approve" 2>&1 | grep -E "passed|failed"; done` (repeated, e.g. 10 runs) passes every time, with `lab.spec.ts` unchanged.

## Non-goals
- Keeping unsent entries across a page reload, or after leaving the ticket and coming back (see R7).
- Changing what events are sent, or how often the screen redraws.
- Changing the layout of question, approval, spec, or plan cards, or what they send.
- Changing or adding waits to the e2e test.

## Open questions
None
