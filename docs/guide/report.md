# Report

## What it does

Shows where a ticket's time and money went: time in each status, agent working time against time waiting for you or CI, how often it needed you (tool asks and gates), and runs and cost per phase. Each ticket's audit trail has it as `report.md`; the Report screen totals it across tickets.

## When it happens

`report.md` is re-rendered and committed at every milestone, with the other audit files. The Report screen is computed when you open or refresh it.

## What you see and do

Choose **Report** in the side menu. Filter by repository and by creation date (from/to, inclusive). The headline numbers come first (tickets, cost, time, time waiting for you, asks, runs), then charts: where the time went, cost per phase, cost by the day tickets were created, and asks by reason. Then comes **Tiers per phase**: for each phase and tier, the runs, first-pass rate, average fix rounds, cost and cost per run, so you can choose the `TIER_*` defaults from data. Fix rounds are check, review, security and CI fixes for the build, and revisions for the spec and plan; PR comments, conflicts and your own follow-ups don't count. An escalated round counts under the tier it ran on. Older tickets show "unknown". Below that is the ticket table, with a small bar showing how each ticket's time was split. Each row is a ticket; click it to open it. Tickets still in progress count up to the moment you loaded the screen. Tickets that started before the lab recorded everything are marked "partial data". The numbers are the Debug tab's, so they agree.

## Settings

None.
