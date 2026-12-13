# Spec: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time

| | |
|---|---|
| Ticket | `t-mxlwtc04-7693` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
In the new-ticket dialog, picking an issue loads it in the background. Anything you do before it arrives, such as switching form, changing the repo, creating the ticket or picking another issue, can be undone when it lands: it re-links the issue and refills the dialog. The result is tickets linked to the wrong issue (or to an issue you deliberately left), plus a flaky e2e test on `main` ("unlinking an issue keeps the text, and a new form unlinks it", failing about half the time since PR #72).

## Requirements
R1. An issue pick takes effect only if it is still current when the issue arrives. That means the link (chip shown, issue number sent with the ticket) and the prefill (form, fields, title). A pick stops being current as soon as any of the following happens before the issue arrives:
  - a. you choose a form in the form picker (any form, including Blank and the one already selected),
  - b. you change the repo,
  - c. the dialog is reset (for example after a ticket is created),
  - d. you pick another issue.

R2. When a pick that is no longer current arrives, it is discarded entirely. The dialog is not linked to that issue. The form selection, the field values, the title and the link/chip display stay exactly as the user left them.

R3. When several issues are picked one after another, only the last pick can link and prefill. This holds whatever order the responses arrive in.

R4. If a pick that is no longer current fails to load (network or server error), nothing is reported to the user and the dialog is not changed.

R5. If the current pick fails to load, today's behavior stays: the issue is unlinked and the error is reported.

R6. Closing the dialog while an issue is loading does not cancel the pick. This matches the existing rule that what you entered stays when you close the dialog.

R7. Behavior with no pending pick stays as it is today. Picking an issue that loads normally links and prefills it. "Unlink the issue" removes the link and keeps the text. Choosing a form unlinks. Changing the repo unlinks and reloads the issue list.

R8. A ticket is created with an issue only if that issue is linked, meaning its chip is visible in the dialog at the moment of creation.

R9. The fix lives in the dialog's behavior. The existing e2e test is not made to pass by adding waits or sleeps to it.

## Acceptance criteria
AC1. The e2e test "unlinking an issue keeps the text, and a new form unlinks it" passes 30 runs in a row on `main` (e.g. `for i in $(seq 1 30); do npx playwright test -g "unlinking an issue"; done`). Its steps are unchanged, and no waits are added.

AC2. Given the issue response for #5 is held back, when the user picks #5, clicks "Feature", and the response is then released, the following holds. The "Start from an issue" link is visible and no issue chip is shown. The Feature form is selected and its fields hold whatever the user typed (not the issue's prefill), and the title is unchanged. Creating the ticket sends no `issue`.

AC3. Given the issue response for #5 is held back, when the user changes the repo and the response is then released, no issue is linked and the dialog is not prefilled from #5. Creating the ticket sends no `issue`.

AC4. Given the issue response for #5 is held back, when the user creates a ticket (the dialog resets) and the response is then released, the fresh dialog shows no chip, is not prefilled, and its next ticket sends no `issue`.

AC5. Given two issues A then B are picked and A's response arrives after B's, the chip shows B, the dialog is prefilled from B, and the created ticket sends B's number.

AC6. Given the issue response for #5 is held back and then fails, after the user has already clicked "Feature", no error is reported and the dialog is unchanged.

AC7. Given the issue response for #5 fails while it is still the current pick, the issue is unlinked and the error is reported, as today.

AC8. Given an issue is picked and the dialog is closed before the issue loads, when the dialog is reopened after it loads, the issue is linked and prefilled.

AC9. Every other existing e2e test for the new-ticket dialog and issues still passes.

AC10. A new regression test covers AC2 deterministically by controlling when the issue response arrives, not by sleeping.

## Non-goals
- Showing a loading indicator while an issue loads, or disabling controls during the load.
- Races in loading the issue list or the intent forms when the repo changes, beyond making sure a stale issue pick never links or prefills.
- Changing what a successful pick prefills, or how the server matches an issue to a form.

## Open questions
None
