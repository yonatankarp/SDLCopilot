# Spec: UI: the new-ticket dialog asks only what it needs

| | |
|---|---|
| Ticket | `t-mxlhe0wd-4c56` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
When you open the new-ticket dialog, it shows an "add a repo from GitHub" field and button, an issue picker, and a "Models: spec strong, plan strong…" line before you have written anything. On top of that, the lab's built-in forms use example placeholders about adding and subtracting numbers, which have nothing to do with your ticket. The dialog should ask only for what a ticket needs: the repo, what you want, and Create. Every other option stays one step away. (Part of #66.)

## Requirements
R1. The dialog shows, from top to bottom: the repo menu, the form choice (the repo's forms plus Blank), the title, the chosen form's fields (or Blank's single free-text field), and a footer with the "Spec first" checkbox beside "Create ticket". Nothing else is on screen when the dialog opens, except the "Start from an issue" link (R5), the "More" disclosure (R9) and any notes about the repo or forms (R4, R13).

R2. The repo menu lists the available repositories (GitHub clones are marked as today) and ends with an entry "Add a repo…". The add-from-GitHub field and button are no longer always on screen.

R3. Choosing "Add a repo…" replaces the repo menu with a field (accepting owner/name or a github.com link) and two actions, Add and Cancel. The field gets focus. Choosing "Add a repo…" does not count as choosing a repo: the remembered repo, the loaded forms and the issue link don't change.
- Add clones the repo as today. While it runs, Add shows that it is working and can't be pressed again. When it succeeds, the menu comes back with the new repo selected and remembered, and that repo's forms are loaded.
- If it fails, the error is reported as today. The field stays open with what you typed so you can fix it.
- Cancel, or Esc while in the field, brings the menu back with the repo you had before. Esc there must not close the whole dialog.

R4. When there are no repositories, the menu says so and still offers "Add a repo…". The hint next to the repo points you to "Add a repo…" (or setting REPO_ROOTS) instead of an always-visible GitHub field. The other repo hints work as today: a repo the server refuses, and the note about forms that couldn't be read.

R5. For a repo whose origin is on GitHub, a link "Start from an issue" appears near the top of the dialog. Clicking it opens a picker that lists the repo's open issues as "#number title". It replaces today's always-visible issue select.
- The link is hidden for repos that aren't on GitHub, and while it isn't yet known whether the repo is on GitHub.
- If the repo has no open issues, the link is shown disabled and reads "No open issues".
- The picker can be used from the keyboard. Esc closes it without closing the dialog and without picking anything.

R6. Picking an issue closes the picker and fills in the dialog exactly as today: the title, the matched form and its answers, or Blank with the issue's text. The ticket is linked to that issue, as today. The link is replaced by a chip, "From #number title ✕".
- ✕ removes the link to the issue. The filled-in text stays so you can still edit it, and the "Start from an issue" link comes back.
- As today, choosing another form yourself, changing the repo, or creating the ticket also removes the issue link.

R7. If loading the issues or the chosen issue fails, the error is reported as today, and the dialog stays without an issue link.

R8. A ticket created while an issue is linked is linked to that issue, as today. A ticket created with no link has no issue.

R9. Model choices move inside a disclosure labeled "More". It is closed each time the dialog opens, and its label does not list the models. Opening it shows the same model controls as today. The models you chose there are sent with the ticket, as today.

R10. The repo filter in the board's header is unchanged. It does not get an "Add a repo…" entry.

R11. Placeholders:
- The dialog shows whatever placeholder the chosen form defines, so a repo's own forms are shown as written.
- The lab's built-in Feature and Bug forms get neutral placeholders that don't describe a specific example (nothing about add, subtract or add(2, 3)).
- Blank's free-text field and the title keep neutral placeholders.

R12. Everything the dialog can do today stays possible: choose a repo, add a repo from GitHub, start from a GitHub issue, choose a form or Blank, write a title, fill in fields, choose models, untick Spec first, create. What you typed is still kept when you close the dialog without creating. After a ticket is created, the dialog resets as today. In addition, the issue chip goes away, the link comes back, and "More" is closed.

R13. The note "N forms couldn't be read" is still shown with the form choice, as today.

## Acceptance criteria
AC1. Given a repo on GitHub with open issues, when the dialog opens, then you see, from top to bottom: the repo menu, the "Start from an issue" link, the form choice, the title, the form's fields, a closed "More", and Spec first (ticked) beside "Create ticket". You see no GitHub-add field, no issue select and no list of models.

AC2. When you open the repo menu, its last entry is "Add a repo…". When you choose it, a field with Add and Cancel replaces the menu and has focus. When you type "octo/demo" and press Add, and the clone succeeds, then the menu returns with "octo/demo (GitHub)" selected and its forms loaded. When you reopen the dialog later, that repo is still selected.

AC3. Given repo A is selected, when you choose "Add a repo…" and then press Cancel (or Esc), then the menu shows repo A again, A's forms are still shown, and the dialog is still open.

AC4. Given the clone fails (for example, an unknown repo), when you press Add, then the error is reported, and the field still contains what you typed, with Add usable again.

AC5. Given no repositories, when the dialog opens, then the menu says there are none, offers "Add a repo…", and the hint mentions "Add a repo…" or REPO_ROOTS.

AC6. Given a repo that isn't on GitHub, when it is selected, then there is no "Start from an issue" link. Given a GitHub repo with no open issues, then the link reads "No open issues" and is disabled.

AC7. Given a GitHub repo with issue #5 "Fix: add() subtracts", when you click "Start from an issue" and pick #5, then the picker closes, the title and fields are filled from the issue, and a chip "From #5 Fix: add() subtracts ✕" is shown. When you then create the ticket, it is linked to issue #5.

AC8. Given issue #5 is linked, when you press ✕ on the chip, then the chip goes away, the "Start from an issue" link returns, the filled-in text stays, and a ticket created now is not linked to any issue. The same happens when you choose another form yourself or change the repo instead of pressing ✕.

AC9. Given the issue picker is open, when you press Esc, then the picker closes, the dialog stays open, and no issue is linked.

AC10. When you open "More", then the model controls are shown as today. When you change the spec model there and create a ticket, then the ticket uses that model. When you reopen the dialog, "More" is closed and its label is just "More".

AC11. Given the lab's built-in Feature form is chosen, then no field's placeholder mentions adding, subtracting or add(2, 3). The same holds for the Bug form. Given a repo whose own form defines a placeholder, then that placeholder is shown as written.

AC12. Given you untick Spec first and create a ticket, then the ticket skips the spec, as today.

AC13. The end-to-end tests that create tickets, including starting from an issue, pass with the new dialog.

## Non-goals
- Changing how tickets, issues, forms or models behave on the server, or what is sent when a ticket is created.
- Changing the board's repo filter, or the ticket drawer, including how it links a ticket's issue.
- Rewording the lab repo's own GitHub issue templates (.github/ISSUE_TEMPLATE). Only the lab's built-in intent forms get neutral placeholders.
- Removing a repo, or adding a repo from anywhere other than GitHub.
- Searching or filtering in the issue picker beyond listing the open issues.

## Open questions
None
