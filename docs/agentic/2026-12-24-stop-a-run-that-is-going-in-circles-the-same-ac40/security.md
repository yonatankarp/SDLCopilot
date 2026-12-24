# Security review: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| | |
|---|---|
| Ticket | `t-my1fib20-ac40` |
| Rounds | 2 |

## Round 1: passed

2026-12-24 11:13:47 UTC · strong (high), opus

I found no security problems, so the change looks safe to ship. The new stop path only narrows what a run can do: it refuses permission requests that are still waiting, interrupts or aborts the query, and skips the steps that normally follow a successful run. Agent-controlled text (the command, the file path, the card text) reaches the page only as plain text, because el() appends strings as text nodes.

### Trigger

- src/features/loops/index.ts: + * Stops a run that goes in circles: the same failing Bash command, or the same edit undone, LOOP_LIMIT times.
- src/features/loops/watch.ts: +/** The exit code Claude Code's Bash puts first in a failed call's result ("Exit code 1"); null when it isn't there. */
- src/features/loops/watch.ts: +  const m = /^Exit code (\d+)/.exec(text);
- src/features/loops/watch.ts: +    if (call.tool === "Bash") {
- src/features/loops/watch.ts: +        if (tool === "Bash" || tool === "Edit" || tool === "Write") {
- test/features/loops/loops.test.ts: +  exit === 0 ? pair(id, "Bash", { command: cmd }, output, false, parent) : pair(id, "Bash", { command: cmd }, `Exit cod
- reviewer: It adds a new way to end an agent run (an interrupt, then an abort) and it settles pending permission requests, though only by denying them.

No findings.

## Round 1: passed

2026-12-24 15:37:04 UTC · strong (high), opus

From a security point of view this is safe to ship. The new `Run.stop` path only takes power away from the agent. It turns down any permission requests still waiting for the run, interrupts or aborts the query, and leaves the ticket at Decision needed. Nothing moves it on from there without the user, and a ship merge only follows a `done` status. The loop breaker only reads tool calls and their results to count them. Its regexes can't blow up on long output. The stop card and the Debug fields are added to the page as plain text, so a command or file path can't inject HTML.

### Trigger

- src/features/loops/index.ts: + * Stops a run that goes in circles: the same failing Bash command, or the same edit undone, LOOP_LIMIT times.
- src/features/loops/watch.ts: +/** The exit code Claude Code's Bash puts first in a failed call's result ("Exit code 1"); null when it isn't there. */
- src/features/loops/watch.ts: +  const m = /^Exit code (\d+)/.exec(text);
- src/features/loops/watch.ts: +    if (call.tool === "Bash") {
- src/features/loops/watch.ts: +        if (tool === "Bash" || tool === "Edit" || tool === "Write") {
- test/features/loops/loops.test.ts: +  exit === 0 ? pair(id, "Bash", { command: cmd }, output, false, parent) : pair(id, "Bash", { command: cmd }, `Exit cod
- reviewer: It changes how `src/core/runner.ts` aborts runs and expires pending permission requests, and the merge brings in ship merge gating that calls `gh pr checks`.

No findings.
