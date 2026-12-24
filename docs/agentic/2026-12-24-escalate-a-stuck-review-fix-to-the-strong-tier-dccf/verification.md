# Verification: Escalate a stuck review fix to the strong tier before stopping

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:04:52 UTC | item 1 | build | passed | 0 | 2.1s |
| 2 | 2026-12-24 11:05:36 UTC | item 2 | build | failed | 1 | 1.1s |
| 3 | 2026-12-24 11:05:47 UTC | item 2 | after fix 1 | passed | 0 | 1.0s |
| 4 | 2026-12-24 11:05:55 UTC | item 3 | build | passed | 0 | 0.6s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts`

End of the output:

```
✔ Bash waits for approval, then the run completes and is stored (8.560667ms)
✔ the run moves on at its result, without waiting for an agent that never exits, and closes it (1.965ms)
✔ AskUserQuestion answers are keyed by the question text (2.373667ms)
✔ cancel settles a pending request and marks the ticket cancelled (3.468583ms)
✔ mark done closes a ticket waiting for your decision as done; a running ticket can't be marked done (23.430667ms)
✔ a run that throws is marked failed with the error (1.755ms)
✔ an error result followed by the SDK's throw shows one error, not two (1.783333ms)
✔ resume passes the stored session id (1.865625ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.181875ms)
✔ a resumed session's run cost is its own, not the session's running total (2.376459ms)
✔ view adds the owning feature's summary (0.718083ms)
✔ view uses coreSummary for core statuses (0.68275ms)
✔ summary is null when the owner has none or it throws (0.857375ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.398209ms)
✔ function schema resolved per run (2.898167ms)
✔ a job's own model wins over the phase's: it runs on it and its result says so (2.1785ms)
✔ build runs use the build budget, other phases the run budget (25.832458ms)
✔ no cap: the full budget and no cost_cap (12.561375ms)
✔ a run under the cap gets what's left (12.15075ms)
✔ hitting the cut-down budget stops at the cap, not failed (13.253625ms)
✔ the full budget running out still fails (11.649792ms)
✔ a lab-started run over the cap is held (1.836625ms)
✔ continueHeld runs it once with the full budget (12.685375ms)
✔ after a restart, Continue runs the held run the cap card saved (12.700958ms)
✔ a reply drops the held run (13.533416ms)
✔ cancel at the cap (1.305667ms)
✔ a ticket at the cap doesn't hold a slot (12.22825ms)
✔ after a byYou run, a lab follow-up is held again (11.853208ms)
✔ checks still run while the review is held (11.278958ms)
✔ the plan's weekly window: the last run's 7-day rate_limit_event; other windows leave it (1.738166ms)
✔ maxTurns and budgets are read per run (23.56075ms)
✔ a phase's own turn limit caps MAX_TURNS, never raises it; each run gets another tier's model as its fallback (33.533875ms)
✔ lowering maxParallel stops no running ticket and starts none until under the limit (46.200125ms)
✔ models follow the env for new tickets only (35.046792ms)
✔ a request carries the agent's words before the call as its reason, whether they reach the loop before or after it asks (14.123667ms)
✔ proof: the agent's session doesn't inherit the server's secrets (GH_TOKEN, cloud keys) (1.611416ms)
✔ agentEnv: secrets out, Claude Code's own sign-in and the cloud it names in (0.141833ms)
✔ proof: a cancel that lands while the run is closing cancels it, instead of the spec going on to review (42.910416ms)
✔ proof: a cancelled run's spend still counts toward the ticket's cost (7.722333ms)
✔ proof: a resumed run whose result reports $0 doesn't lower the ticket's cost (2.064542ms)
ℹ tests 40
ℹ suites 0
ℹ pass 40
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1075.77875
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/review/review.test.ts`

End of the output:

```
src/core/review-step.ts(34,63): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(40,127): error TS2345: Argument of type '{ escalated?: boolean; round: number; }' is not assignable to parameter of type 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(40,146): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(58,42): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(63,160): error TS2322: Type 'boolean' is not assignable to type 'number'.
```

## Run 3

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/review/review.test.ts`

End of the output:

```
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (11.407041ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (32.46275ms)
✔ a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22) (26.951667ms)
✔ a stuck review after a fix on a strong build stops for you, as today: no strong round (9.126917ms)
✔ a stuck review with less budget left than one build run stops for you and says it didn't try strong (8.997333ms)
✔ a stuck review at the round limit fails as today: no strong round (8.0855ms)
✔ after a strong round that made progress, the next fix runs on the build tier again (15.762ms)
✔ a new cycle (a follow-up after the review) follows up on the last review and reads what changed since it (10.9265ms)
✔ on an open PR, a run that changed no code since the last passing review isn't reviewed or pushed: it goes back to watching (fbd2) (11.228833ms)
✔ a build that changed nothing isn't reviewed and waits for you, on auto-approve too; a reviewer without a findings list stops the ticket for you (8.978375ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.128ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (3.068708ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (4.881958ms)
✔ visual text and blocking rule in prompt (0.080958ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.07725ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.143792ms)
✔ followUp: a follow-up matches its finding by id, whatever the title (0.032334ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.118125ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.093166ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (5.59475ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.210667ms)
✔ the reviewer's security flag is stored in meta.security (3.851208ms)
✔ the review's schema asks for security relevance with a reason (0.037958ms)
✔ every fix prompt has the run check a blocker again before listing it under Needs you (0.099375ms)
✔ ticket 7629: a decision you send after the spec reaches the next code review and the security review, and wins over the spec (4.917292ms)
✔ re-roll#294: the linked issue as GitHub has it now reaches the code and security reviews, and a failed read is said, not fatal (10.64825ms)
✔ proof: a previous finding the reviewer reports again in other words is one finding, and a fix that fixed nothing is stuck (0.141917ms)
✔ the reviewer's context comes from the features (reviewContext): the docs, the issue and the screens land in the prompt as before; the first feature to give a part wins (4.900666ms)
ℹ tests 28
ℹ suites 0
ℹ pass 28
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 347.708958
```

## Run 4

Command: `node --import ./test/tmp.ts --test test/docs/docs.test.ts`

End of the output:

```
✔ relative links in Markdown point at existing files (37.462416ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (107.072625ms)
✔ LICENSE is MIT and package metadata declares it (0.414541ms)
✔ README: sections in order, badges, screenshots, no developer content (0.851292ms)
✔ testing doc: four layers in order, what each catches and misses, #51 and links (0.214459ms)
✔ eval guide: task layout, adding a task, results and cost (0.190208ms)
✔ architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note (0.477458ms)
✔ the user guide covers every topic (20.635041ms)
✔ the configuration guide has a table row for every setting the code reads (230.707583ms)
✔ the budget defaults in the configuration guide and the Settings screen are the code's (0.459958ms)
✔ visual-check guide covers R25 (0.155917ms)
✔ the upgrade note covers the rename (0.071709ms)
✔ developer doc has layout, commands and screenshots (0.083292ms)
✔ demo segments: idle sped up to fit, too much normal time is an error (0.969416ms)
✔ the configuration guide states the priority order, the flag syntax and the restart-only settings (0.105ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 494.052583
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap sandbox; here checks run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, Fetches the base branch lockfile from github.com (git fetch origin) and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs the Playwright Chromium download (npx playwright install --with-deps), which the empty sandbox HOME doesn't have
- `gh issue list/create/comment/close (nightly report)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token)
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT; Dependabot PRs only
