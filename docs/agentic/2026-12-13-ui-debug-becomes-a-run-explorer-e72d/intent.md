# Intent: UI: Debug becomes a run explorer

| | |
|---|---|
| Ticket | `t-mxlhdv6v-e72d` |
| Created | 2026-12-13 06:46:57 UTC |
| Branch | `agent/ui-debug-becomes-a-run-explorer-e72d` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

Part of #66 (read it first: the problems, the principles, the order).

The Debug tab can't answer the questions it exists for (where did the time go, why did it ask, what did each phase cost, which skills and agents ran); its runs and tool calls are separate tables tied only by clock time; long commands print in full, twice; and it rebuilds on every new item, collapsing open rows during a live run. Overlaps #60 (its summary is this tab's top).

## Proposed outcome

- **Top, three cards**: *Where the time went* (total; a bar and rows for agent working, waiting for you, waiting for CI, from the status log); *Cost by phase* (with the model); *Asked you N times* (grouped by reason, e.g. "Sandboxed Bash the SDK flagged").
- **Filters** (segmented): All, Asks, Errors, Bash, Skills & agents, each with its count.
- **Runs as an expandable list**: run name with a short outcome ("asked you 2×", "passed", "0 blocking", the skill it used), model, calls, time, cost. Expanded:
  - a **context box**: instructions loaded (CLAUDE.md files with size, the lab's prompt and hints), skills (used vs available but not used), tools with call counts (and those not used), MCP servers, session (new or resumed, turns, tokens);
  - its **tool calls**: time, tool, the call on one line (long commands and heredocs collapse to their first line plus "… N lines"; expand for the rest), how it was allowed. Asks and errors are highlighted rows with the reason (the SDK's flag, the error); Skill and Agent calls are highlighted too, an Agent row showing its description, calls, time and cost, expandable to its own calls.
- **Live**: new calls are added in place; open rows stay open.
- **Backend**: stamp each tool call with its run; record which instruction files were loaded and their size; keep subagent messages (the SDK's `parent_tool_use_id`) under their Agent call (check first what is recorded today).
- **Removed**: the one-sentence summary, the flat tool-call table, the separate Commands run list.

## Affected users and systems

`public/js/features/debug.js`, `public/css/features/debug.css`, `src/features/debug/recorder.ts`, the runner's message handling, the context feature.

## Constraints

- Tokens per skill aren't reported by the SDK: leave them out.

From GitHub issue yonatankarp/SDLCopilot#69: UI: Debug becomes a run explorer
https://github.com/yonatankarp/SDLCopilot/issues/69
