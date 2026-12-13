# Review: UI: Debug becomes a run explorer

| | |
|---|---|
| Ticket | `t-mxlhdv6v-e72d` |
| Rounds | 2 |

## Round 1: 1 blocking, sent back to the build

2026-12-13 07:21:56 UTC · strong (high), opus

The change does what the spec and plan ask. It records the run stamp, start and end times, loaded instructions, the subagent parent and Agent stats. It adds a pure model module with the tests the plan named, and rebuilds the Debug tab as cards, filters and expandable runs, keeping expanded rows and the scroll position across updates. Every acceptance criterion and every planned test is in the change. One part of R17 isn't done: old Agent calls should say "not recorded" for their subagent calls, and instead they show "0 calls". There are also a few smaller UI departures.

### Acceptance criteria

- ✓ **AC1**: model.js timeSplit (Running splits into agent or lab via LAB_WORKING; Needs you, In review and Queued map to their rows; Done, Stopped and unknown columns are skipped; queued is dropped at 0); debug.js timeCard; test "timeSplit: AC1 split"
- ✓ **AC2**: model.js costByPhase (a row per phase with unique model labels, cost, run count and running flag, plus the total); debug.js costCard; test "costByPhase: AC2"
- ✓ **AC3**: model.js askOf maps the sandboxed decision to "Sandboxed Bash the SDK flagged"; AskUserQuestion request nodes get "The agent asked a question"; askGroups and filterCounts.asks; asksCard heading "Asked you N times"; test "askGroups: AC3"
- ✓ **AC4**: entryMatches, filterCalls and matches("errors"); the error is the result's first line; runRow forces matching runs open; callRow uses class err with the error as its note; test "filters: AC4"
- ✓ **AC5**: filterCounts.skills counts Skill, Agent and Task calls; EMPTY.skills is "No skills or agents in this ticket" and renders when no entry matches; test "filters: AC5"
- ✓ **AC6**: model.js oneLine gives "first … N lines" or cuts a long line with an ellipsis; callBody shows input.command and the result once each; test "oneLine: AC6"
- ✓ **AC7**: model.js outcome: the error first, then the verdict from review.blocking or plancheck.passed, then "asked you N×", then skills, keeping at most two; runRow shows the model, call count, duration and cost; test "outcome: AC7"
- ✓ **AC8**: buildTree groups check passes, with passed = every check passed; checksRow shows "passed"/"failed" and each command with its exit code and duration; filterCounts.bash adds the checks; test "checkPasses: AC8"
- ✓ **AC9**: runner.ts sets r.loaded; context/index.ts returns files with sizes; instructions.ts returns sizes; recorder stores loaded; model.js contextOf; debug.js ctxBox lists files, the lab prompt, "Added by <feature>", used and unused skills and tools, MCP servers and the session; tests "contextOf: AC9", "a run records the instruction files it loaded" and "readInstructions reports each file's size"
- ✓ **AC10**: sdk.ts records parentToolUseId and meta.agent; buildTree nests children at any depth and computes the agent stats; callRow uses class agent with the description, "N calls", the time and the tokens, and renders children recursively; tests "subagent calls keep their parent" and "buildTree: AC10"
- ✓ **AC11**: debug.js keeps the open Set and the details() toggle tracking; filter is module state; sig skips no-op rebuilds; scrollTop is saved and restored; a 1s interval rebuilds the time card. Checking it is manual, as the plan says.
- ✓ **AC12**: buildTree falls back to the time window ([start, endedAt or next start)), then to unattributed; debug.js renders the "Unattributed calls" group; ctxBox shows "not recorded" when loaded is null; test "buildTree: AC12". Old Agent calls don't show "not recorded" for their subagent calls (see the blocking finding), which R17 asks for but AC12 doesn't name.
- ✓ **AC13**: debug.js renderDebug no longer builds the summary sentence, the flat tool-call table, "Commands run" or "Skills used".

### Planned tests

- ✓ **debug.test.ts: runId/startedAt/endedAt/loaded.promptChars assertions**: test/features/debug/debug.test.ts, the extended first test
- ✓ **debug.test.ts: subagent calls keep their parent**: Checks the Read item's parentToolUseId "tu-a" and the Agent result's meta.agent {900, 1234, 1}
- ✓ **debug.test.ts: a run records the instruction files it loaded**: makeLab with a fake feature; asserts meta.loaded is deep-equal to the expected files, promptChars and added
- ✓ **context.test.ts: readInstructions reports each file's size**: Asserts sizes for CLAUDE.md and the imported docs/a.md
- ✓ **model.test.ts: timeSplit: AC1 split**: test/features/debug/model.test.ts
- ✓ **model.test.ts: timeSplit: queued row shown when > 0, current status counts to now**: test/features/debug/model.test.ts
- ✓ **model.test.ts: costByPhase: AC2**: test/features/debug/model.test.ts
- ✓ **model.test.ts: askGroups: AC3**: test/features/debug/model.test.ts
- ✓ **model.test.ts: filters: AC4**: test/features/debug/model.test.ts
- ✓ **model.test.ts: filters: AC5**: test/features/debug/model.test.ts
- ✓ **model.test.ts: oneLine: AC6**: test/features/debug/model.test.ts
- ✓ **model.test.ts: outcome: AC7**: Covers the review verdict with asks, a failed run, a skill and done
- ✓ **model.test.ts: checkPasses: AC8**: test/features/debug/model.test.ts
- ✓ **model.test.ts: contextOf: AC9**: test/features/debug/model.test.ts
- ✓ **model.test.ts: buildTree: AC10**: test/features/debug/model.test.ts
- ✓ **model.test.ts: buildTree: AC12**: test/features/debug/model.test.ts

### Blocking

- **Old Agent calls show "0 calls" instead of "not recorded" (R17)** (`public/js/features/debug.js`): R17 says information that wasn't recorded at the time, naming subagent links, "shows as 'not recorded' instead of being left out silently". In a ticket from before this change, an Agent or Task call has no linked children. callRow then shows "0 calls" in its note, and the subagent's calls sit flat in the parent run, so the row is wrong rather than marked as unrecorded. Old and new data can be told apart: new tool items always have a `parentToolUseId` key, set to null for top-level calls, and old ones don't have the key. Fix: in nodesOf/buildTree, flag Agent nodes whose item has no `parentToolUseId` key (for example `agent.recorded = false`), and have callRow show "subagent calls not recorded" instead of "0 calls". Add a case for it to the AC12 test.

### Suggestions

- **With a filter on, every matching call row also opens automatically** (`public/js/features/debug.js`): runRow and the Unattributed group pass `force` to callList, so with Asks, Errors or Bash selected, each matching call's details opens with its full input and result. R5 and the plan only ask for matching runs to open. With the Bash filter in a busy ticket, the page fills with full outputs. Also, a forced row the user closes opens again on the next live rebuild, because `force` takes priority over the `open` set. Only force the run-level rows, and let call rows follow `open`.
- **A run's call count and Tools list include its subagents' calls** (`public/js/features/debug/model.js`): runRow shows `flat(run.calls).length` calls, and contextOf counts tools over `flat(run.calls)`. Both include calls made inside Agent subtrees. The list correctly nests those calls under the Agent row, which AC10 asks for, but the counts still attribute them to the parent run. Consider counting only the run's top-level calls, or showing the subagent calls separately.
- **The render signature misses changes that keep the same timestamp** (`public/js/features/debug.js`): sig is built from the item count, the latest ts, the timeline length, the filter and the runs' turns. A request item that is upserted with the same id (for example an AskUserQuestion going from pending to answered) may change neither the count nor the latest ts, so the tab can keep showing "pending" until something else arrives. Adding each request's `meta.state` to the signature would cover it.

## Round 2: passed

2026-12-13 07:29:05 UTC · strong (high), opus

The change does what the spec and plan ask for. On the server, each tool call and result now carries its run id, each run records the instruction files it loaded with their sizes, and subagent calls are linked to the Agent call that started them. In the tab, `model.js` and the rewritten `debug.js` build the three cards, the filters, the runs list, the context box and the nested subagent calls, and they handle older tickets. Every test the plan names is there and checks what the plan says. I found no blocking problems, only a few edge cases where the tab would read better.

### Acceptance criteria

- ✓ **AC1**: model.js timeSplit sorts each status into a row by its board column (checking/shipping count as Lab working); Done and Stopped are skipped; the Queued row is dropped when it's 0. Test 'timeSplit: AC1 split'. timeCard renders it, and setInterval keeps it ticking.
- ✓ **AC2**: model.js costByPhase gives one row per phase with models, cost, run count and a running flag, plus the total; costCard renders it. Test 'costByPhase: AC2'.
- ✓ **AC3**: askOf turns the runner's `sandboxed (the SDK's check: …)` decision into the 'Sandboxed Bash the SDK flagged' reason, and AskUserQuestion requests become 'The agent asked a question'. askGroups and asksCard show the card ('Never asked you' when 0), and filterCounts().asks counts them. Test 'askGroups: AC3'.
- ✓ **AC4**: entryMatches and filterCalls in model.js keep only runs with a match and only the matching calls; debug.js forces those runs open, and callRow shows the error text with the `err` class. Test 'filters: AC4'.
- ✓ **AC5**: filterCounts().skills counts Skill/Agent/Task calls; the EMPTY.skills message is shown when nothing is left. Test 'filters: AC5'.
- ✓ **AC6**: oneLine gives 'first … N lines'; callBody shows input.command (or the JSON input) once and the result once. Test 'oneLine: AC6'.
- ✓ **AC7**: outcome() order: error, verdict (from review.meta.blocking or plancheck.passed), asks, skills, at most two. runRow shows the model, call count, duration and cost. Test 'outcome: AC7'.
- ✓ **AC8**: buildTree groups checks into passes split by run starts; checksRow shows passed/failed and each command with its exit code and duration; filterCounts.bash adds the checks. Test 'checkPasses: AC8'.
- ✓ **AC9**: runner.ts sets r.loaded (files, promptChars, added); the recorder stores it on init; contextOf builds the used/unused tools and skills, MCP servers and session; ctxBox renders them. Tests 'contextOf: AC9' and 'a run records the instruction files it loaded'.
- ✓ **AC10**: sdk.ts records parentToolUseId and the Agent stats (meta.agent); buildTree nests child calls under the parent call's node; callRow's agent note shows the description, 'N calls', time and tokens; the children render as a nested list. Tests 'subagent calls keep their parent' and 'buildTree: AC10'.
- ✓ **AC11**: debug.js keeps the `open` set, the `filter` and `lastSig` across rebuilds, saves and restores the scroller's scrollTop, and rebuilds the cards and counts. The plan has this criterion checked by hand.
- ✓ **AC12**: buildTree places a call by its runId, otherwise by the run's [start, endedAt or next start) window, otherwise in `unattributed` (the 'Unattributed calls' group). ctxBox shows 'not recorded' when loaded is null, and Agent calls without the link show 'subagent calls not recorded'. Test 'buildTree: AC12'.
- ✓ **AC13**: renderDebug no longer has the Summary sentence, the flat table, 'Commands run' or 'Skills used'.

### Planned tests

- ✓ **debug.test.ts: existing test extended (runId, startedAt/endedAt, loaded.promptChars)**: Asserts all four tool/tool_result items carry the run's id, that startedAt and endedAt are numbers, and that promptChars === 1.
- ✓ **debug.test.ts: subagent calls keep their parent**: Asserts tu-b has parentToolUseId 'tu-a', and that the Agent result's meta.agent is {durationMs: 900, tokens: 1234, toolCalls: 1}.
- ✓ **debug.test.ts: a run records the instruction files it loaded**: Uses makeLab with a fake feature and createTicket; deep-equals meta.loaded.
- ✓ **context.test.ts: readInstructions reports each file's size**: Checks sizes for CLAUDE.md and the imported docs/a.md.
- ✓ **model.test.ts: timeSplit: AC1 split**: Total 40m and rows agent/lab/you/ci, with no queued row.
- ✓ **model.test.ts: timeSplit: queued row shown when > 0, current status counts to now**: Present.
- ✓ **model.test.ts: costByPhase: AC2**: Two rows with models and run counts; total 1.5.
- ✓ **model.test.ts: askGroups: AC3**: Groups match, and filterCounts().asks === 3.
- ✓ **model.test.ts: filters: AC4**: Errors count 4, 2 runs match, 4 matching calls.
- ✓ **model.test.ts: filters: AC5**: skills count is 0.
- ✓ **model.test.ts: oneLine: AC6**: The heredoc case, a cut long line, and a short line.
- ✓ **model.test.ts: outcome: AC7**: Checks the review/asks, failed, skill and done outcomes.
- ✓ **model.test.ts: checkPasses: AC8**: One pass, passed === false, bash count 3.
- ✓ **model.test.ts: contextOf: AC9**: Used and unused tools and skills, loaded files, and null for an old run.
- ✓ **model.test.ts: buildTree: AC10**: 6 children, agent.calls 6, the parent run has only the Agent call.
- ✓ **model.test.ts: buildTree: AC12**: Calls placed by time window, the early call ends up unattributed, and old Agent calls are marked as not recorded.

### Suggestions

- **A run that ends without a result (cancelled, or crashed) shows as "running" forever** (`public/js/features/debug/model.js`): The recorder only fills in `turns`/`subtype`/`endedAt` when a `result` message arrives. When a run is cancelled or throws, none of these are set, so `isRunning` stays true. Its row shows a duration that keeps growing (`Date.now() - run.start`), the Cost card marks its phase "running", and the Errors filter doesn't count it. Old builds had the same gap, but the new tab makes it more visible. A fix: also count the run as ended when a later run starts or the ticket reaches a resting status, or record `endedAt` and an error from the runner's `settled` path.
- **Choosing a filter opens every call row too, and they can't be closed** (`public/js/features/debug.js`): `force` goes to `callRow`/`callList` as well as to the run rows. With a filter on, every matching call (and every Agent above one) shows its full input and result. The spec only asks for the runs to open. Because `force` wins on every rebuild, a row the user closes opens again on the next live update. Passing `force` only to the run and check-pass rows would keep the list short and let the user close rows.
- **A question that's still waiting isn't counted as an ask until it's answered** (`public/js/features/debug/model.js`): Permission asks are found from the `decision` on the tool's result. A call that is still waiting has no result yet, so `ask` is null. While the ticket sits in Needs you, the Asks card and the Asks filter leave out the current ask. Pending `request` items (any tool, `state: "pending"`) could be counted until their result arrives.
