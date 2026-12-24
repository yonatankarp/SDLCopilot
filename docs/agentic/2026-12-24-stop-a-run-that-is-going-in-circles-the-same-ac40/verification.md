# Verification: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:05:42 UTC | item 1 | build | passed | 0 | 6.9s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts test/features/debug/debug.test.ts`

End of the output:

```
✔ Bash waits for approval, then the run completes and is stored (8.990417ms)
✔ the run moves on at its result, without waiting for an agent that never exits, and closes it (2.187083ms)
✔ AskUserQuestion answers are keyed by the question text (2.204084ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.796875ms)
✔ mark done closes a ticket waiting for your decision as done; a running ticket can't be marked done (24.042875ms)
✔ a run that throws is marked failed with the error (4.431875ms)
✔ an error result followed by the SDK's throw shows one error, not two (4.766916ms)
✔ resume passes the stored session id (2.0675ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.195958ms)
✔ a resumed session's run cost is its own, not the session's running total (4.492583ms)
✔ view adds the owning feature's summary (0.832416ms)
✔ view uses coreSummary for core statuses (0.737292ms)
✔ summary is null when the owner has none or it throws (0.886708ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.41075ms)
✔ function schema resolved per run (2.386708ms)
✔ build runs use the build budget, other phases the run budget (24.52575ms)
✔ no cap: the full budget and no cost_cap (12.381375ms)
✔ a run under the cap gets what's left (12.219917ms)
✔ hitting the cut-down budget stops at the cap, not failed (13.713958ms)
✔ the full budget running out still fails (14.546375ms)
✔ a lab-started run over the cap is held (1.976833ms)
✔ continueHeld runs it once with the full budget (13.215334ms)
✔ after a restart, Continue runs the held run the cap card saved (26.029583ms)
✔ a reply drops the held run (22.041959ms)
✔ cancel at the cap (1.959041ms)
✔ a ticket at the cap doesn't hold a slot (13.971583ms)
✔ after a byYou run, a lab follow-up is held again (20.997ms)
✔ checks still run while the review is held (15.785833ms)
✔ the plan's weekly window: the last run's 7-day rate_limit_event; other windows leave it (1.779542ms)
✔ maxTurns and budgets are read per run (24.042125ms)
✔ a phase's own turn limit caps MAX_TURNS, never raises it; each run gets another tier's model as its fallback (34.789917ms)
✔ lowering maxParallel stops no running ticket and starts none until under the limit (48.271ms)
✔ models follow the env for new tickets only (36.565625ms)
✔ a request carries the agent's words before the call as its reason, whether they reach the loop before or after it asks (15.2335ms)
✔ proof: the agent's session doesn't inherit the server's secrets (GH_TOKEN, cloud keys) (1.692625ms)
✔ agentEnv: secrets out, Claude Code's own sign-in and the cloud it names in (0.156458ms)
✔ proof: a cancel that lands while the run is closing cancels it, instead of the spec going on to review (44.238ms)
✔ proof: a cancelled run's spend still counts toward the ticket's cost (9.266875ms)
✔ proof: a resumed run whose result reports $0 doesn't lower the ticket's cost (2.190167ms)
✔ a feature's stop ends the run at Decision needed with its card and keeps its cost (11.409875ms)
✔ a stopped run whose query still ends in success runs nothing after it (12.034375ms)
✔ a stop without interrupt aborts the query and still ends at Decision needed (10.967833ms)
✔ a cancel before or during a stop wins (22.260625ms)
✔ stop is accepted once (11.998083ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (10.271459ms)
✔ subagent calls keep their parent (3.046292ms)
✔ a run records the instruction files it loaded (1.856416ms)
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5761.307708
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macOS run here covers the same steps
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's windows-install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04; needs Playwright's Chromium and apt packages
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to manage the nightly issue
