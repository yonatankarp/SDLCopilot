# Plan: UI: Debug becomes a run explorer

| | |
|---|---|
| Ticket | `t-mxlhdv6v-e72d` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Turn the Debug tab into a run explorer, as the approved spec describes. The top has three cards (time, cost by phase, asks), then segmented filters, then an expandable list of runs and check passes. Each run has a context box and nested tool calls, including subagent calls. Rows stay open across live updates. On the server, each tool call/result is stamped with its run, the instructions each run loaded are recorded with their sizes, and the subagent parent link (`parent_tool_use_id`) is recorded. What's recorded today: no run stamp on calls, no file sizes, and `parent_tool_use_id` is ignored, so subagent calls end up flat in the parent run.

## Changes

### 1. `src/core/sdk.ts`: record subagent parent and Agent stats
- In `toItems`, for `assistant` `tool_use` items add `parentToolUseId: (msg as any).parent_tool_use_id ?? null` to `meta`. For `user` `tool_result` items, add the same field.
- For `tool_result` items, also add `agent` to `meta` when `(msg as any).tool_use_result` is an object that has any of `totalDurationMs`, `totalTokens` or `totalToolUseCount`. Its value is `{ durationMs, tokens, toolCalls }`, copied from those fields (each `undefined` if absent). Leave it off otherwise.
- Nothing else changes. The conversation view already ignores `tool`/`tool_result` items.

### 2. `src/core/feature.ts`: types
- `SessionAdds`: add `files?: { path: string; chars: number }[]` (the instruction files that `instructions` came from).
- `Run`: add `loaded?: Loaded`.
- New exported type `Loaded = { files: { path: string; chars: number }[]; promptChars: number; added: { feature: string; chars: number }[] }`. `added` holds each feature's `instructions` text length; `promptChars` is the length of the lab's prompt (`job.prompt`).

### 3. `src/core/runner.ts`
- Where `adds` is built (line ~178), map to `{ feature: f.name, add }` so each add keeps its feature name.
- Before `query(...)`, set `r.loaded = { files: adds.flatMap(a => a.files ?? []), promptChars: job.prompt.length, added: adds.filter(a => a.instructions).map(a => ({ feature, chars: a.instructions!.length })) }`.
- Keep `instructions`, `skills` and the rest working as they do today.

### 4. `src/features/context/instructions.ts` and `index.ts`
- `readInstructions` also returns `sizes: Record<string, number>`: each file's full body length in characters, before any cut.
- `context.session` returns `files: info.files.map(p => ({ path: p, chars: info.sizes[p] }))` along with `instructions`. With no instructions, return no `files`.

### 5. `src/features/debug/recorder.ts`
- `meta` adds `startedAt: Date.now()` at creation.
- On `init`, also store `loaded: run.loaded ?? null`.
- On `result`, also store `endedAt: Date.now()` and `errors: msg.errors ?? []` (for a non-success result).
- `label(item)`: for `tool` and `tool_result` items, set `item.meta.runId = runId`. Keep setting `decision` on `tool_result` as today.

### 6. New `public/js/features/debug/model.js`: pure functions, no DOM
It lives in a `debug/` subfolder because the architecture test treats `features/debug-model.js` as a different feature. Exports:
- `LAB_WORKING = new Set(["checking", "shipping"])`.
- `timeSplit(timeline, statuses, now)` returns `{ total, rows: [{ key, label, ms }] }`. The keys and labels are:
  - `agent` "Agent working"
  - `lab` "Lab working"
  - `you` "Waiting for you"
  - `ci` "Waiting for CI"
  - `queued` "Queued"

  Each status segment lasts until the next status, or until `now` for the last one. Column `Running` counts as `lab` if the status is in `LAB_WORKING`, and `agent` otherwise. `Needs you` counts as `you`, `In review` as `ci` and `Queued` as `queued`. `Done` and `Stopped` aren't counted, and neither is an unknown status. Rows are returned in that order. The `queued` row is dropped when it's 0, the others are kept even at 0, and `total` is the sum.
- `runWindows(runs)`: sorts run items by `start = meta.startedAt ?? (ts - (meta.durationMs ?? 0))`. Each window is `[start, end)`, where `end` is the next run's start, or `Infinity` for the last.
- `buildTree(items)` returns `{ runs: RunNode[], checkPasses: CheckPass[], unattributed: CallNode[], all: CallNode[] }`:
  - `CallNode = { id: toolUseId|item.id, tool, text, input, ts, result?, decision, ask: AskInfo|null, error: string|null, agent: {description, calls, ms, tokens}|null, children: CallNode[] }`.
  - Calls are `tool` items joined to their `tool_result` by `toolUseId`, plus `request` items with `meta.tool === "AskUserQuestion"`. Those become a node with tool `AskUserQuestion`, `ask = { reason: "The agent asked a question" }` and `decision = state`.
  - A node with `meta.parentToolUseId` matching another node's id becomes that node's child. The children are nested under the parent's node only, at any depth.
  - A top-level node goes to the run whose `meta.runId` it carries. Without one, it goes to the run whose window contains its `ts` (window ends at the run's `endedAt` if set, else the next start). Otherwise it goes to `unattributed`.
  - An `Agent` or `Task` node gets `agent = { description: input.description ?? "", calls: count of descendant nodes, ms: result.meta.agent?.durationMs ?? (result.ts - ts), tokens: result.meta.agent?.tokens ?? null }`.
- `askOf(decision)`: maps a decision to an ask. A decision with no ask returns null.
  - `"sandboxed (the SDK's check: X)"` becomes `{ reason: "Sandboxed Bash the SDK flagged", detail: X }`.
  - `"asked you"` or `"asked you: denied"` becomes `{ reason: "Not covered by the lab's rules" }`.
  - A missing decision becomes null.
  - `"allowed by rule"` and `"not asked (the SDK allows it)"` become null.
  - Any other decision (a feature's own reason) becomes `{ reason: decision without the ": denied" suffix }`.
  - A tool node with a result whose decision is empty but which is an ask gets `{ reason: "No reason recorded" }`. This only happens for old data.
- `error` is the result text's first line, when `result.meta.isError`.
- `RunNode = { id, kind: "run", start, meta, calls, outcome, verdict }`. `verdict` comes from the first `review` item in the run's window (`"N blocking"` from `meta.blocking`) or the first `plancheck` item (`passed`/`failed` from `meta.passed`).
- `outcome(run)` returns a string. If `meta.subtype` is set and isn't `"success"`, it returns the subtype plus `errors[0]` if there is one, and nothing else. Otherwise it collects, in order:
  1. the verdict;
  2. `"asked you N×"` (N = asks among the run's nodes, all depths, when > 0);
  3. the Skill names used, joined by ", ".

  It keeps the first two that are present, joined by " · ". If none are present, it returns `"done"` for a finished run and `"running"` when `meta.turns == null`.
- `CheckPass = { id, kind: "checks", start, checks: item[], passed }`: consecutive `check` items with no run start between them form one pass. `passed` is true when every check in it passed.
- `costByPhase(runs)` returns `[{ phase, models: [unique "tier (effort), model"], cost, runs, running }]` in first-run order, plus a `total`.
- `askGroups(nodes)` returns `[{ reason, count }]`, sorted by count descending.
- `matches(filter, node)` covers the filters:
  - `asks` matches `node.ask`;
  - `errors` matches `node.error`;
  - `bash` matches `tool === "Bash"`;
  - `skills` matches Skill/Agent/Task.

  `filterCounts(tree)` counts every node at all depths. Its `bash` count adds the check items, and its `errors` count adds runs whose `subtype` isn't success.
- `oneLine(text, max = 160)`: for a multi-line text it returns `first + " … " + (lines - 1) + " lines"`. Otherwise it cuts the text at `max` with "…".
- `contextOf(run)`: computes the context box's lists from `meta.tools` and `meta.skills` plus the run's calls:
  - used tools with counts, and unused tools;
  - used skills with counts, and unused skills;
  - MCP servers, session, turns and tokens;
  - `loaded`, or `null`, which renders as "not recorded".

### 7. `public/js/features/debug.js`: rewrite the rendering
- Module state:
  - `open = new Set()`, the keys of expanded rows: `run:<id>`, `ctx:<id>`, `call:<id>`, `timeline`, `checks:<id>`;
  - `filter = "all"`;
  - `lastSig`.
- `renderDebug()`:
  - Compute `sig = items.length + ":" + max item ts + ":" + timeline.length + ":" + filter`. If it equals `lastSig`, return. This skips the rebuilds caused by streaming deltas.
  - Save `scrollTop` of the nearest scrolling ancestor of `$("debug")`, rebuild, then restore it.
  - Each expandable element is a `<details>` that gets `open` when its key is in `open`, and a `toggle` listener that adds or removes the key.
- Layout:
  1. Cards row: time card, cost card, asks card.
     - Time card: total, a stacked bar of `div`s with widths in %, and rows. It also has a `<details>` "Timeline", the old Status/At/For table.
     - Cost card: rows of phase, models, cost and run count, plus "running" where it applies, and a Total row.
     - Asks card: "Asked you N times" with the groups, or "Never asked you".
  2. Segmented control: buttons with `role="radiogroup"`, labelled `All N`, `Asks N`, `Errors N`, `Bash N` and `Skills & agents N`. Clicking one sets `filter`, clears `lastSig` and re-renders.
  3. List: runs and check passes in start order, then the "Unattributed calls" group (if it has any calls).
     - With a filter: drop entries that have no match. A run matches when at least one of its calls does; for Errors, a run that ended in an error matches too. Show only matching calls, and render matching entries open.
     - If nothing is left, show the empty message, for example "No errors in this ticket", "No asks in this ticket", "No Bash commands in this ticket", "No skills or agents in this ticket".
  4. Run row: the summary shows name, outcome, model, "N calls", duration and cost (or "running"). When the row is expanded, it shows:
     - Context box (`ctx:` details, closed by default), with "Instructions loaded":
       - each file as path and size in characters (as "1.2k chars");
       - "Lab prompt", with its size;
       - one row per added instruction, labelled by its feature name, with its size.
     - Then Skills, Tools, MCP servers and Session.
     - Then a calls table with columns At, Tool, Call (`oneLine`), How it was allowed, Took.
       - Each call row is a `<details>` that shows the full input as JSON and the result text once each, or "no result yet".
       - Row classes: `ask`, which shows `reason` and `detail` under the call; `err`, which shows the error; `skill`, which shows the skill name; `agent`, which shows the description, "N calls", time, and tokens if there are any.
       - Agent rows render their `children` as a nested table, recursively.
  5. Check pass row: "Checks", "passed"/"failed", no model or cost. When expanded, it lists each command with `exit N` and its duration.
- Live timer: `setInterval(1000)`. If `$("debug").offsetParent` exists and the last status is counted, re-render only the time card's contents.
- Remove the summary sentence, the flat tool-call table, "Commands run" and "Skills used".

### 8. `public/css/features/debug.css`
Add styles using the existing colour tokens, and no emoji (`ui-style.test.ts`):
- `.cards` (a 3-column grid that collapses to 1 column on narrow screens), `.card`, `.bar` and `.bar > span` (a colour per key);
- `.segmented`;
- `.runs details`;
- highlighted rows: `tr.ask` (attention tone), `tr.err` (danger tone), and `tr.skill`/`tr.agent` (accent tone);
- `.ctx` and `.muted`.

Keep the existing `.err`/`.chips` styles.

### 9. Tests
- `test/features/debug/debug.test.ts`: extend the existing test.
  - It asserts that the `tool` and `tool_result` items carry the same `meta.runId` as the `run` item's id, that `meta.startedAt` and `meta.endedAt` are numbers, and that `meta.loaded.promptChars === 1` (prompt "p").
  - New test "subagent calls keep their parent": the script yields an Agent `tool_use` (`tu-a`), then an assistant message with `parent_tool_use_id: "tu-a"` holding a Read (`tu-b`), then its result, then the Agent result with `tool_use_result: { totalDurationMs: 900, totalTokens: 1234, totalToolUseCount: 1 }`. It asserts that the Read item has `meta.parentToolUseId === "tu-a"`, and that the Agent's result has `meta.agent` equal to `{ durationMs: 900, tokens: 1234, toolCalls: 1 }`.
  - New test "a run records the instruction files it loaded": `makeLab({ store, query, more: [() => ({ name: "fake", session: () => ({ instructions: "abc", files: [{ path: "CLAUDE.md", chars: 3 }] }) })] })`, with a ticket created via `createTicket`. It enqueues the ticket and asserts that the run item's `meta.loaded` is `{ files: [{ path: "CLAUDE.md", chars: 3 }], promptChars, added: [{ feature: "fake", chars: 3 }] }`.
- `test/features/context/context.test.ts`: add "readInstructions reports each file's size", checking that `sizes` equals each body's length, an imported file included.
- New `test/features/debug/model.test.ts`, which imports `../../../public/js/features/debug/model.js`. One test per case:
  - `timeSplit: AC1 split`: the timeline is running 10m, needs_input 3m, running 5m, checking 2m, pr_open 20m, merged. The statuses table comes from `createLab`'s statuses or an inline `{status: {column}}` map. Expect a total of 40m: agent 15m, lab 2m, you 3m, ci 20m, and no queued row.
  - `timeSplit: queued row shown when > 0, current status counts to now`.
  - `costByPhase: AC2`: one spec run at $0.40 and two implement runs on another model. Expect two rows with models and counts, and a total of 1.5.
  - `askGroups: AC3`: two sandboxed decisions and one AskUserQuestion request give `[{Sandboxed Bash the SDK flagged, 2}, {The agent asked a question, 1}]`, and `filterCounts().asks === 3`.
  - `filters: AC4`: 5 runs, 4 errored calls in 2 of them. Expect the errors count to be 4, only 2 runs to match, and those 2 to contain the 4 calls.
  - `filters: AC5`: with no Skill or Agent calls, `skills` count is 0.
  - `oneLine: AC6`: a 40-line heredoc gives `"cat > file <<'EOF' … 39 lines"`, and a long single line is cut with "…".
  - `outcome: AC7`: a review item with `blocking: 0` and 2 asks gives `"0 blocking · asked you 2×"`. A failed run gives its subtype. A run with a Skill gives the skill name. A run with nothing notable gives "done".
  - `checkPasses: AC8`: 3 check items, one with exit 1, give one pass with `passed === false`, and the bash count includes the 3 checks.
  - `contextOf: AC9`: the context lists used tools with counts, unused tools, used and unused skills, files with sizes, and `loaded: null` for old runs.
  - `buildTree: AC10`: the Agent node has 6 children, `agent.calls === 6`, and the parent run's top-level calls exclude them.
  - `buildTree: AC12`: unstamped calls are attributed by time window, and a call before the first run lands in `unattributed`.

## Verification
- `npm run check && npm test` must pass, including the architecture and UI-style tests.
- How each acceptance criterion is proved:
  - **AC1**: `timeSplit: AC1 split`.
  - **AC2**: `costByPhase: AC2`.
  - **AC3**: `askGroups: AC3`.
  - **AC4**: `filters: AC4`.
  - **AC5**: `filters: AC5`. The empty message is checked manually.
  - **AC6**: `oneLine: AC6`. The full text shown once on expansion is checked manually.
  - **AC7**: `outcome: AC7`.
  - **AC8**: `checkPasses: AC8`.
  - **AC9**: `contextOf: AC9`, plus the debug tests for the loaded instructions and context sizes.
  - **AC10**: the "subagent calls keep their parent" test plus `buildTree: AC10`.
  - **AC11**: manual. Run `npm run dev`, start a ticket, open Debug, expand a run and a call, choose Bash, and watch new calls arrive. Rows must stay open, the filter must stay selected, the page must not jump, and the time card must tick.
  - **AC12**: `buildTree: AC12`, plus opening an old ticket by hand (its context box shows "not recorded").
  - **AC13**: manual check that the summary, the flat table, Commands run and Skills used are gone. Grep `debug.js` for "Commands run" and "Skills used" to confirm they're absent.

## Risks and open questions
- **Asks vs. sandbox:** in today's code, a "Sandboxed Bash the SDK flagged" call is auto-allowed, not actually asked. The spec (AC3) counts it as an ask, so the plan counts any call that reached the lab's permission check with a flag. The reviewer should confirm this wording is acceptable.
- **Agent stats:** the SDK's `tool_use_result` for Agent calls isn't typed, so the field names (`totalDurationMs`, `totalTokens`, `totalToolUseCount`) are read defensively. Duration falls back to result time minus call time. Subagent cost is never reported, so tokens are shown or nothing is.
- **Re-rendering:** the "in place" requirement is met by rebuilding the tab while keeping expanded rows, the filter and the scroll position, rather than by DOM diffing. This is simpler, and enough for the spec's behavior.
- **Subagent text:** subagent assistant text items still appear in the conversation as they do today, since the conversation view is out of scope.

## Plan check: handed to you

Not as is. `npm run check` would fail because a TS test imports a plain .js module with no type declarations. On top of that, the time-window fallback for older tickets is wrong given how run items are stored, and the AC6 one-line display may shorten the wrong text. The rest of the design matches the code and the spec.

- ✓ **AC1**: Step 6 timeSplit maps statuses by board column (Running split by LAB_WORKING, Needs you, In review, Queued; Done and Stopped not counted); the 'timeSplit: AC1 split' test checks 40m total, 15/2/3/20 and no queued row.
- ✓ **AC2**: Step 6 costByPhase; the 'costByPhase: AC2' test checks two rows with models and run counts and a total of 1.5.
- ✓ **AC3**: Step 6 askOf/askGroups/filterCounts (sandboxed decisions plus AskUserQuestion request items); the 'askGroups: AC3' test checks the groups and asks === 3.
- ✓ **AC4**: Step 6 matches/filterCounts and step 7 list filtering; the 'filters: AC4' test checks 4 errors in only 2 matching runs. The highlight with error text is rendering only.
- ✓ **AC5**: The 'filters: AC5' test checks the skills count is 0; the 'No skills or agents in this ticket' message is only checked by hand.
- ✓ **AC6**: The 'oneLine: AC6' test checks the heredoc string directly. The plan doesn't say oneLine runs on input.command rather than item.text (see problems). 'Full text once' is checked by hand.
- ✓ **AC7**: Step 6 outcome() (verdict, then asks, then skills, at most two); the 'outcome: AC7' test checks '0 blocking · asked you 2×'.
- ✓ **AC8**: Step 6 CheckPass grouping plus bash count including checks; the 'checkPasses: AC8' test checks passed === false and the bash count.
- ✓ **AC9**: Steps 2-5 record loaded files, prompt and added sizes; step 6 contextOf. Tests: 'a run records the instruction files it loaded', 'readInstructions reports each file's size' and 'contextOf: AC9'.
- ✓ **AC10**: Step 1 records parentToolUseId and Agent stats, step 6 nests children; the 'subagent calls keep their parent' and 'buildTree: AC10' tests check 6 children excluded from the parent's calls.
- ✗ **AC11**: Only a manual npm run dev procedure is named. The open-row set, kept filter, scroll restore and the signature-based skip have no automated test, so the check command can't catch a regression.
- ✗ **AC12**: The 'buildTree: AC12' test exists but uses made-up items. The plan's fallback run start (ts - durationMs) is wrong for real stored data, where a run item's ts is already its start, so old calls would be put under the wrong run. The 'not recorded' context box is checked by hand only.
- ✓ **AC13**: Step 7 removes the summary, flat table, Commands run and Skills used; checked by grepping debug.js plus a manual look. Weak, but a check that would fail without the change.

### Problems

- `npm run check` (tsc) would fail: test/features/debug/model.test.ts imports ../../../public/js/features/debug/model.js. tsconfig.json has strict on, no allowJs, and only includes src/test/evals, so tsc reports TS7016 (no declaration file, implicit any). The plan adds no model.d.ts and doesn't change tsconfig, so the check command breaks.
- The runWindows fallback start `meta.startedAt ?? (ts - meta.durationMs)` is wrong for older tickets. store.saveItem's upsert (ON CONFLICT DO UPDATE SET text, meta) keeps the item's original ts, so a stored run item's ts is already its start (the init save). Subtracting durationMs moves every old run's window earlier, so the end of a run's calls lands in the next run. This breaks R17/AC12 attribution, and the made-up-data test won't catch it.
- AC6/R11: the plan doesn't say oneLine runs on the call's full input. CallNode.text is the stored item text from describe(), which starts with 'Bash: ' and is cut at 200 characters. Shortening it gives 'Bash: cat > file …' with the wrong hidden-line count for a 40-line heredoc. The row should shorten input.command (or the full input), and the oneLine unit test wouldn't notice.
- R4/R5 Errors: a run counts as ended in an error only when meta.subtype isn't 'success'. Runs that stop with no result message (runner adds 'Agent stopped without a result.' or the thrown error as an error item, and no subtype is recorded) aren't counted or listed under Errors, though the spec counts any run that ended in an error.
- AC11 has no automated check. Its behaviour (open-row set kept across rebuilds, filter kept, scroll restored, cards and counts updated) is only checked by hand, so the build's check command can't verify it.
