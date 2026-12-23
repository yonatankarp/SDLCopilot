# Audit trails

This folder is the lab's per-ticket audit trail for this repository. Each ticket SDLCopilot built here has a folder, `<date>-<title>-<id>/`, with what the lab wrote for it: `intent.md`, `spec.md`, `plan.md`, `approvals.md`, `verification.md` (the checks), `review.md`, `security.md` and `report.md`, as far as the ticket got.

The lab writes these files and commits them on the ticket's branch at each milestone, so they merge with its change. Nobody edits them by hand, and old trails are kept as they were: their links are not checked. More in [The audit trail](../guide/audit-trail.md).

A repo can also keep its own intent forms in `docs/agentic/templates/` ([Intent forms](../guide/intent-forms.md)). Those are written by people, not the lab.
