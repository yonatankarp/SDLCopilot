# Spec: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-mxzvf3ad-2096` |
| State | approved |
| Versions | 2 |

## Spec

## Problem
Approving the spec is meant to be the last point where you are asked anything. Today the planner can still stop the ticket with a question, which puts it back in "Needs you" and makes you wait. The build already decides on its own: it lists its choices under "Decided without you", and those go into the pull request (step 09a). The planner should work the same way, with a per-ticket way to let it ask again. Adding that setting next to "Spec first" and "Auto-approve" must not make the new-ticket dialog harder to understand: today they are two bare checkboxes, explained only in tooltips.

## Requirements
R1. Each ticket has a setting, "Planner decides", that is on by default. It controls whether the plan phase may ask you questions.

R2. The setting is on for every new ticket unless someone turns it off on purpose:
- The new-ticket dialog has it on by default.
- A ticket started from a GitHub issue, or from an API request that leaves out the field, has it on.
- A ticket made from a split part takes its parent ticket's value.
- A ticket created before this change counts as on.

R3. The setting is fixed when the ticket is created and cannot be changed later, the same as Auto-approve.

R4. The new-ticket dialog groups its per-ticket settings into one section, so the three settings read as one set and are not confusing:
- The section has a short heading ("How this ticket runs") and a one-line note on what it covers (what stops for you, and what the agent decides).
- It sits above the dialog's footer.
- It holds, in this order: Spec first, Planner decides, Auto-approve.
- Each setting is one block: its name, a visible one-line meaning (not only a tooltip), then its on/off control.
- The meanings are roughly:
  - Spec first: you agree on what and why before the plan.
  - Planner decides: the planner doesn't ask, and lists its choices in the plan.
  - Auto-approve: nothing stops for you; the spec and plan are approved for you and the agent never asks.
- "Create ticket" stays the one main action, in the footer.
- Spec first and Auto-approve keep their current defaults (on and off) and their current effect.

R5. While Auto-approve is on in the dialog, "Planner decides" shows as on and cannot be changed, with the note "Auto-approve: nobody is asked". When Auto-approve is turned off again, "Planner decides" goes back to the value it had before. A ticket created with Auto-approve on has "Planner decides" on.

R6. An open ticket's header shows a "Planner asks" pill when its "Planner decides" setting is off. It shows nothing for the setting when it is on. The existing "Auto-approve" pill is unchanged.

R7. When the setting is on, no plan-phase run of the ticket can ask a question. This covers the first plan, the plan written after the spec is approved, revisions after you or the plan check send the plan back, and your messages during the plan phase. It holds whether or not the ticket has a spec ("Spec first" off).

R8. When the setting is on, the planner is told that nobody will answer questions. Where something is unclear or has real options, it takes the choice most consistent with the request, the spec and the code. It ends the plan with a "Decided without you" section that lists each choice in one line, or says "none".

R9. When the setting is off, the plan phase works as it does today: it may ask with AskUserQuestion, a question parks the ticket in "Needs you", and the plan does not need a "Decided without you" section.

R10. The spec phase still asks questions whatever this setting says. On an Auto-approve ticket, nothing changes: neither phase asks there, as today, even if "Planner decides" is off (possible only through the API).

R11. The plan check reads the plan's "Decided without you" items and judges each one. A decision counts as a problem in the check's verdict if it:
- contradicts the approved spec, or
- contradicts the note you approved the spec with, or
- settles something about what to build (behaviour, scope, a requirement) that the spec should have settled, rather than how to build it.

The plan then goes the way any plan with a problem goes today: revised on Auto-approve, otherwise handed to you.

R12. When the plan comes to you for approval, its "Decided without you" section is part of the plan you read. plan.md in the audit trail shows it too.

R13. The pull request body has one "Decided without you" section with up to two labelled groups:
- "Plan": the items from the approved (latest) plan only, never from earlier versions.
- "Build": the build's items, collected as today.

A group with nothing in it (no items, or only "none") is left out. If both groups are empty, the section is left out.

R14. Text that says the plan phase can still ask you questions is updated to match the new behaviour, for example the "Still waiting for you" list in the step 09 design note.

## Acceptance criteria
AC1. Given the new-ticket dialog is open:
- It shows a "How this ticket runs" section with a one-line note.
- The section lists Spec first (on), Planner decides (on) and Auto-approve (off), in that order.
- Each has its name, a visible one-line meaning and its control.
- "Create ticket" is in the footer as the main action, and the three settings are no longer in the footer row.

AC2. Given the dialog with "Planner decides" turned off, when the ticket is created, then the ticket has the setting off. Given a ticket created through the API with no field for the setting, or from a GitHub issue, then it has the setting on. Given a split of a parent ticket that has it off, then the tickets made from the other parts have it off too.

AC3. Given the dialog with "Planner decides" off, when you turn Auto-approve on, then "Planner decides" shows on, cannot be changed, and has the note "Auto-approve: nobody is asked". When you turn Auto-approve off again, then "Planner decides" is off again and can be changed. A ticket created while Auto-approve is on has "Planner decides" on.

AC4. Given an open ticket with the setting off, then its header shows a "Planner asks" pill. Given one with the setting on, then the header has no pill for it. An Auto-approve ticket still shows its "Auto-approve" pill.

AC5. Given a ticket with the setting on, then none of these plan-phase runs has AskUserQuestion among its tools:
- the plan after spec approval;
- the first plan of a ticket with "Spec first" off;
- a plan revision after you send the plan back;
- a plan revision after the plan check sends it back.

The first two runs' prompts tell the planner to decide and to end with a "Decided without you" section.

AC6. The spec and plan runs get these tools:

| Ticket | Plan run | Spec run |
|---|---|---|
| Setting off, not Auto-approve | AskUserQuestion, and the prompt still invites questions | AskUserQuestion |
| Setting on, not Auto-approve | no AskUserQuestion | AskUserQuestion |
| Auto-approve, setting off | no AskUserQuestion | no AskUserQuestion |

AC7. Given a plan whose "Decided without you" item contradicts the approved spec, when the plan check returns that item as a problem, then the plan is not approved. It goes to you (or is revised on Auto-approve), the same as any other problem. The plan check's prompt names the plan's "Decided without you" items and the three kinds of problem in R11.

AC8. Given a plan with a "Decided without you" section that waits for your approval, then the plan card and plan.md both show that section.

AC9. Given an approved plan with the item "Kept the old route as an alias" and a build summary with the item "Used a 30 s timeout", then the PR body's "Decided without you" section has a "Plan" group with the first item and a "Build" group with the second, in that order.

AC10. Given these cases, the PR body comes out as follows:
- The plan's section says "none" and the build has items: only the "Build" group appears.
- Neither has items: there is no "Decided without you" section.
- An earlier, sent-back plan version had decisions the approved plan doesn't: they are not in the PR body.

AC11. The step 09 design note no longer says that the plan phase still has AskUserQuestion. It describes the per-ticket setting, its default, and how the dialog groups the settings.

## Non-goals
- Changing how the spec phase asks questions, or what Spec first and Auto-approve do.
- Changing how the build writes its "Decided without you" section, or how those items are collected.
- Changing the setting on a ticket that already exists.
- A global (server-wide) default for the setting. It is per ticket only, and defaults to on.
- Redesigning the rest of the new-ticket dialog (repository, form, title, the "More" fold).

## Open questions
None

## Earlier versions

### Version 1: changes requested, 2026-12-23 08:31:48 UTC

Feedback: when adding it consider also changing the ticket ui existing settings o not make it confusing for the user

<details><summary>Spec text</summary>

## Problem
Approving the spec is meant to be the last point where you are asked anything. Today the planner can still stop the ticket with a question, which puts it back in "Needs you" and makes you wait. The build already decides on its own: it lists its choices under "Decided without you", and those go into the pull request (step 09a). The planner should work the same way, with a per-ticket way to let it ask again.

## Requirements
R1. Each ticket has a setting, "Planner decides", that is on by default. It controls whether the plan phase may ask you questions.

R2. The setting is on for every new ticket unless someone turns it off on purpose:
- The new-ticket dialog shows it as a checkbox, ticked by default. Its tooltip says the planner will decide instead of asking, and will list its choices in the plan.
- A ticket started from a GitHub issue, or from an API request that leaves out the field, has it on.
- A ticket made from a split part takes its parent ticket's value.
- A ticket created before this change counts as on.

R3. The setting is fixed when the ticket is created and cannot be changed later, the same as Auto-approve.

R4. When the setting is on, no plan-phase run of the ticket can ask a question. This covers the first plan, the plan written after the spec is approved, revisions after you or the plan check send the plan back, and your messages during the plan phase. It holds whether or not the ticket has a spec ("Spec first" unticked).

R5. When the setting is on, the planner is told that nobody will answer questions. Where something is unclear or has real options, it takes the choice most consistent with the request, the spec and the code. It ends the plan with a "Decided without you" section that lists each choice in one line, or says "none".

R6. When the setting is off, the plan phase works as it does today: it may ask with AskUserQuestion, a question parks the ticket in "Needs you", and the plan does not need a "Decided without you" section.

R7. The spec phase still asks questions whatever this setting says. On an Auto-approve ticket, nothing changes: neither phase asks there, as today, even if "Planner decides" is off.

R8. The plan check reads the plan's "Decided without you" items and judges each one. A decision counts as a problem in the check's verdict if it:
- contradicts the approved spec, or
- contradicts the note you approved the spec with, or
- settles something about what to build (behaviour, scope, a requirement) that the spec should have settled, rather than how to build it.

The plan then goes the way any plan with a problem goes today: revised on Auto-approve, otherwise handed to you.

R9. When the plan comes to you for approval, its "Decided without you" section is part of the plan you read. plan.md in the audit trail shows it too.

R10. The pull request body has one "Decided without you" section with up to two labelled groups:
- "Plan": the items from the approved (latest) plan only, never from earlier versions.
- "Build": the build's items, collected as today.

A group with nothing in it (no items, or only "none") is left out. If both groups are empty, the section is left out.

R11. Text that says the plan phase can still ask you questions is updated to match the new behaviour, for example the "Still waiting for you" list in the step 09 design note.

## Acceptance criteria
AC1. Given the new-ticket dialog is open, then the "Planner decides" checkbox is ticked by default. Given a ticket created with the box unticked, then that ticket has the setting off.

AC2. Given a ticket created through the API with no field for the setting, or from a GitHub issue, then it has the setting on. Given a split of a parent ticket that has it off, then the tickets made from the other parts have it off too.

AC3. Given a ticket with the setting on and "Spec first" ticked, when the plan run after spec approval starts, then AskUserQuestion is not among its tools, and its prompt tells it to decide and end with a "Decided without you" section.

AC4. Given a ticket with the setting on, then AskUserQuestion is not among the tools in any of these plan-phase runs:
- the first plan of a ticket with "Spec first" unticked;
- a plan revision after you send the plan back;
- a plan revision after the plan check sends it back.

AC5. Given a ticket with the setting off and not on Auto-approve, when a plan-phase run starts, then AskUserQuestion is among its tools and its prompt still invites questions, as today.

AC6. Given a ticket with the setting on, or a ticket with the setting off, when its spec run starts (not Auto-approve), then AskUserQuestion is among the spec run's tools in both cases.

AC7. Given an Auto-approve ticket with the setting off, then neither its spec run nor its plan run has AskUserQuestion.

AC8. Given a plan whose "Decided without you" item contradicts the approved spec, when the plan check returns that item as a problem, then the plan is not approved. It goes to you (or is revised on Auto-approve), the same as any other problem. The plan check's prompt names the plan's "Decided without you" items and the three kinds of problem in R8.

AC9. Given a plan with a "Decided without you" section that waits for your approval, then the plan card and plan.md both show that section.

AC10. Given an approved plan with the item "Kept the old route as an alias" and a build summary with the item "Used a 30 s timeout", then the PR body's "Decided without you" section has a "Plan" group with the first item and a "Build" group with the second, in that order.

AC11. Given these cases, the PR body comes out as follows:
- The plan's section says "none" and the build has items: only the "Build" group appears.
- Neither has items: there is no "Decided without you" section.
- An earlier, sent-back plan version had decisions the approved plan doesn't: they are not in the PR body.

AC12. The step 09 design note no longer says that the plan phase still has AskUserQuestion. It describes the per-ticket setting and its default.

## Non-goals
- Changing how the spec phase asks questions, or Auto-approve's behaviour.
- Changing how the build writes its "Decided without you" section, or how those items are collected.
- Changing the setting on a ticket that already exists.
- A global (server-wide) default for the setting. It is per ticket only, and defaults to on.
- Showing a pill or badge for the setting in the ticket header.

## Open questions
None

</details>

