# Verification: A ticket waits for the issues GitHub says block it

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-27 17:21:42 UTC | item 1 | build | passed | 0 | 5.7s |
| 2 | 2026-12-27 17:22:42 UTC | item 2 | build | passed | 0 | 3.9s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts test/features/checks/checks.test.ts`

End of the output:

```
✔ no agreed command: the build finishes without checks (4.350375ms)
✔ failing checks go back to the agent, which fixes them in the same session (27.003417ms)
✔ only the last fix round escalates to the plan model (27.830209ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (41.628083ms)
✔ a timed-out check counts as failed (14.839083ms)
✔ cancelling while checks run stops them and cancels the ticket (3.359375ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (301.784083ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (369.878542ms)
✔ treeOf: works without an index and always cleans up (127.323958ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (206.551084ms)
✔ a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d) (235.822833ms)
✔ the base merge runs once per chain: still failing on the same files after it, the rounds stop (220.62375ms)
✔ a base merge that conflicts stops the rounds and says the lab undid it (179.45625ms)
warning: You appear to have cloned an empty repository.
✔ mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict (655.425625ms)
✔ updateFromBase fetches the base from origin and merges it; a fetch failure or conflict throws (1252.412875ms)
✔ a fix round that changes a file gets another round (181.86ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (9.923667ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (219.17025ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (7.285875ms)
✔ a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again (306.34075ms)
✔ retry is refused unless the checks failed (0.990458ms)
✔ cancelling a retry ends the ticket as cancelled (36.561209ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.336292ms)
✔ blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused (0.241917ms)
✔ a check the sandbox's proxy refused stops for you: no fix run, and the error names the host (4.62425ms)
✔ a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c), by its output or its exit code 127 in any language (8.3665ms)
✔ ciInstructions and ciCheckInstructions: the lab's OS and network, as set now (0.204125ms)
✔ renderCiOnly: no CI config, none, and listed steps (0.1035ms)
✔ parseCiOnly: tolerates junk (0.093417ms)
✔ verification.md lists CI-only steps after the check runs (0.344125ms)
✔ verification.md exists with only the CI-only list when no check ran (0.0465ms)
✔ verification.md is absent with no checks and no CI-only steps (0.030375ms)
✔ verification.md uses the approved plan's CI-only list, not a pending revision's (0.043375ms)
✔ the request: the issue's body, and only the comments of people with write access (0.9325ms)
✔ proof: a literal </issue> in the issue's text can't end the quote early (0.093417ms)
✔ getIssue reads what gh returns, with each comment's role (0.398416ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (5.137958ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.596917ms)
✔ the lab's built-in forms have no example placeholders (0.215334ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.141958ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (1.572917ms)
✔ a restart: a running ticket's issue says stopped, not building (27.289416ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.455625ms)
✔ a restart: every status it cuts off is stopped on the issue (24.280458ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.180375ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.419625ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (106.06025ms)
✔ a restart tells no other feature: no status hook, no milestone (22.462083ms)
✔ auto-start settings: off and 5 minutes by default; bad values stop the server (0.6325ms)
✔ auto-start in flight: until the PR opens, it ends, or it stops; Needs you still counts (2.531875ms)
✔ auto-start off: no issues are read on a timer (26.546042ms)
✔ a waiting ticket whose issue was closed as completed ends Done on GitHub, with auto-start off too (6.435042ms)
✔ auto-start on: polls at start and every ISSUE_POLL_MIN minutes (106.281584ms)
✔ a ready issue by a member starts like a dialog pick (172.217ms)
✔ only owners, members and collaborators (186.121208ms)
✔ closed, unlabelled or blocked issues wait (451.727083ms)
✔ one ticket per issue unless it was cancelled (546.918208ms)
✔ at most MAX_PARALLEL auto tickets in flight (203.639625ms)
✔ hand-started tickets don't count (95.525708ms)
✔ oldest first across repos (202.047875ms)
✔ a repo not on GitHub is skipped (34.761583ms)
✔ a repo whose issues can't be read is retried (137.275042ms)
✔ a failed start leaves nothing and is retried (135.526917ms)
✔ a label that can't be removed is logged and doesn't restart the issue (140.985416ms)
✔ after a restart no issue starts twice (144.391834ms)
✔ Split on a ticket from an issue: a new issue per other part, linked back; the issue lists them; the ticket narrows to its part (27.068375ms)
✔ a split whose second issue fails stays waiting; Split again makes only the missing one (2.674291ms)
✔ the picker lists only open blockers (15.907833ms)
ℹ tests 68
ℹ suites 0
ℹ pass 68
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4717.191083
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts`

End of the output:

```
✔ the request: the issue's body, and only the comments of people with write access (1.225041ms)
✔ proof: a literal </issue> in the issue's text can't end the quote early (0.295042ms)
✔ getIssue reads what gh returns, with each comment's role (0.941125ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (11.803208ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (1.360959ms)
✔ the lab's built-in forms have no example placeholders (0.728666ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.385625ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (4.522334ms)
✔ a restart: a running ticket's issue says stopped, not building (25.887041ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (24.237625ms)
✔ a restart: every status it cuts off is stopped on the issue (26.192917ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.567667ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.930958ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.551167ms)
✔ a restart tells no other feature: no status hook, no milestone (23.387708ms)
✔ auto-start settings: off and 5 minutes by default; bad values stop the server (0.344542ms)
✔ auto-start in flight: until the PR opens, it ends, or it stops; Needs you still counts (1.418333ms)
✔ auto-start off: no issues are read on a timer (22.596625ms)
✔ a waiting ticket whose issue was closed as completed ends Done on GitHub, with auto-start off too (6.533709ms)
✔ auto-start on: polls at start and every ISSUE_POLL_MIN minutes (117.833458ms)
✔ a ready issue by a member starts like a dialog pick (217.001708ms)
✔ only owners, members and collaborators (243.461375ms)
✔ closed, unlabelled or blocked issues wait (472.780875ms)
✔ one ticket per issue unless it was cancelled (530.708417ms)
✔ at most MAX_PARALLEL auto tickets in flight (179.872791ms)
✔ hand-started tickets don't count (78.1875ms)
✔ oldest first across repos (167.011666ms)
✔ a repo not on GitHub is skipped (33.812916ms)
✔ a repo whose issues can't be read is retried (126.188708ms)
✔ a failed start leaves nothing and is retried (131.679541ms)
✔ a label that can't be removed is logged and doesn't restart the issue (130.402667ms)
✔ after a restart no issue starts twice (127.929916ms)
✔ Split on a ticket from an issue: a new issue per other part, linked back; the issue lists them; the ticket narrows to its part (26.079042ms)
✔ a split whose second issue fails stays waiting; Split again makes only the missing one (2.637083ms)
✔ the picker lists only open blockers (12.97175ms)
ℹ tests 35
ℹ suites 0
ℹ pass 35
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3253.513459
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox windows-install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch's lockfile from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs the Playwright Chromium download from the Playwright CDN and Linux sandbox packages
- `node ci/eval-reminder.ts` (evals.yml / evals; pull request): other, reads the pull request's event context, which only exists in GitHub Actions
- `dependabot auto-merge` (dependabot.yml; pull request): needs secrets, uses secrets.CI_PAT
