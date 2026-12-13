# Spec: UI: Debug becomes a run explorer

| | |
|---|---|
| Ticket | `t-mxlhdv6v-e72d` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
When a ticket's run is slow, expensive or keeps asking for permission, the user opens the Debug tab to find out why. Today it can't tell them where the time went, why the agent asked, what each phase cost, or which skills and agents ran. Runs and tool calls sit in separate tables linked only by clock time, long commands print in full twice, and during a live run every new item rebuilds the tab and closes any rows the user had open. This spec covers part of #66 and overlaps #60, whose summary becomes the top of this tab.

## Requirements

**Top of the tab: three cards**

R1. A **"Where the time went"** card shows the ticket's total time and splits it into rows, with a proportional bar. The rows come from the status log:
- *Agent working*: the agent statuses in the Running column (running, reviewing, plan_checking).
- *Lab working*: Running-column statuses where the lab runs commands without an agent (checking, shipping).
- *Waiting for you*: any Needs-you status (answer needed, approve spec/plan, any failure that waits for you).
- *Waiting for CI*: In-review statuses (PR open).
- *Queued*: shown only when it isn't zero.

Time spent in a Done or Stopped status doesn't count. A status from a feature that isn't one of those listed goes in the row for its board column. The current status counts up to "now" and keeps updating while the ticket is live. The step-by-step status timeline (status, when it started, how long it lasted) stays available as an expandable detail in this card.

R2. A **"Cost by phase"** card has one row per phase that ran. Each row shows the phase, the model or models it used (tier, effort and model name), its total cost, and how many runs it took. A total is shown at the bottom. A phase whose runs are still going shows its cost so far and is marked as running.

R3. An **"Asked you N times"** card counts every time the user was asked, and groups the asks by reason. The reasons include:
- a permission ask, grouped by the reason the SDK or lab gave (for example "Sandboxed Bash the SDK flagged");
- the agent asking a question.

An ask with no recorded reason goes under "No reason recorded". When N is 0, the card says so ("Never asked you").

**Filters**

R4. A segmented control offers **All, Asks, Errors, Bash, Skills & agents**, each labelled with its count across the whole ticket:
- *Asks*: calls the user was asked about.
- *Errors*: tool calls whose result was an error, plus runs that ended in an error.
- *Bash*: the agent's Bash calls plus the lab's check commands.
- *Skills & agents*: Skill and Agent calls.

R5. With a filter other than All, only runs that contain at least one match are listed, and inside them only the matching calls. Runs with matches are expanded automatically. When nothing matches, the tab says so ("No errors in this ticket"). All is the default.

**Runs list**

R6. Runs appear in the order they started, as a list of expandable rows. Each collapsed row shows:
- the run name;
- a short outcome;
- the model (tier, effort, model);
- the number of tool calls;
- the duration;
- the cost.

A run still in progress shows "running" and the values so far.

R7. The short outcome says, in a few words, what the run is notable for. In priority order:
1. The error, if the run failed.
2. The phase's own verdict where it has one (for example "passed" or "failed" for checks, "0 blocking" or "2 blocking" for review).
3. "asked you N×" when N > 0.
4. The skill or skills it used.

At most two of these are shown. Otherwise the outcome is "done".

R8. Each pass of the lab's checks appears in the runs list as its own entry. Its outcome is "passed" or "failed", it has no model or cost, and expanding it lists each command with its exit code and duration.

R9. An expanded agent run shows a **context box** with:
- **Instructions loaded**: each CLAUDE.md file the run loaded, with its location and size, plus the lab's own prompt and any hints given to the run, each with its size.
- **Skills**: the ones used (with call counts), and the ones that were available but not used.
- **Tools**: the ones used, with call counts, and the ones that were available but not used.
- **MCP servers** available to the run.
- **Session**: new or resumed, the session id, turns, and tokens (input, output, cache read, cache write).

No per-skill token figures are shown (the SDK doesn't report them).

R10. Below the context box, the expanded run lists its **tool calls** in order. Each row shows:
- the time;
- the tool;
- the call on a single line;
- how the call was allowed;
- how long it took.

Expanding a call shows its full input and its result, once each. A call with no result yet shows "no result yet".

R11. A long call collapses to its first line:
- A multi-line command (including heredocs) shows its first line followed by "… N lines", where N is the number of lines hidden.
- A single line that's too long is cut off with an ellipsis.

The full text appears only when the row is expanded, and appears once.

R12. Some rows are highlighted:
- **Asks**: the row shows the reason for the ask.
- **Errors**: the row shows the error text.
- **Skill calls**: the row shows the skill's name.
- **Agent calls**: the row shows the subagent's description, its number of calls, its duration and its cost. If the SDK doesn't report a cost for it, its tokens are shown instead, or nothing if those aren't reported either. The row expands to the subagent's own tool calls, shown with the same rules (nesting works at any depth).

**Live behavior**

R13. While a run is live:
- New calls, results, runs and status changes are added in place.
- Rows the user has expanded stay expanded.
- The selected filter stays selected.
- The scroll position doesn't jump.
- Cards and counts update to match.

**What's recorded**

R14. Every tool call and tool result recorded from now on is stamped with the run it belongs to.

R15. Each run records which instruction files it loaded, with their location and size, and the size of the lab's prompt and hints.

R16. Messages from a subagent are recorded under the Agent call that started them, at any depth. Today they aren't linked to it.

R17. Older tickets keep working:
- A tool call with no run stamp goes under the run whose time span contains it.
- Calls that fall inside no run go in an "Unattributed calls" group at the end of the list.
- Information that wasn't recorded at the time (instruction files, subagent links) shows as "not recorded" instead of being left out silently.
- A ticket with no runs recorded at all still shows its time card and any unattributed calls.

**Removed**

R18. These are gone from the tab:
- the one-sentence summary;
- the flat tool-call table;
- the separate "Commands run" list;
- the separate "Skills used" list.

The cards, runs list, context box and filters cover what they showed.

## Acceptance criteria

AC1. **Given** a ticket's status log reads: running 10 min, answer needed 3 min, running 5 min, checking 2 min, PR open 20 min, merged. **When** the Debug tab opens. **Then** "Where the time went" shows a total of 40 min, with agent working 15 min, lab working 2 min, waiting for you 3 min and waiting for CI 20 min. There is no Queued row, and time after merged isn't counted.

AC2. **Given** a ticket whose spec phase cost $0.40 in one run and whose implement phase cost $1.10 over two runs on a different model. **Then** "Cost by phase" shows two rows, each with its model, cost and run count, and a total of $1.50.

AC3. **Given** two Bash calls the SDK flagged as sandboxed Bash and one agent question. **Then** the card reads "Asked you 3 times", grouped as "Sandboxed Bash the SDK flagged — 2" and "The agent asked a question — 1". The Asks filter shows the count 3.

AC4. **Given** a ticket with 4 errored tool calls spread over 2 of its 5 runs. **When** the user selects Errors. **Then** only those 2 runs are listed, expanded, showing only the 4 errored calls, each highlighted with its error text.

AC5. **Given** the Skills & agents filter in a ticket with no Skill or Agent calls. **Then** its count is 0, and selecting it shows a "No skills or agents in this ticket" message.

AC6. **Given** a Bash call whose command is a 40-line heredoc starting `cat > file <<'EOF'`. **Then** its row shows `cat > file <<'EOF' … 39 lines`. Expanding it shows the full command once and the result once.

AC7. **Given** a review run that finished with no blocking findings after asking the user twice. **Then** its collapsed row's outcome reads "0 blocking · asked you 2×". The row also shows the model, call count, duration and cost.

AC8. **Given** a checks pass that ran 3 commands, one of which exited 1. **Then** the runs list has an entry for it with outcome "failed". Expanding it lists the 3 commands with their exit codes. All 3 are counted under the Bash filter.

AC9. **Given** an expanded implement run that loaded two CLAUDE.md files, used the Read and Bash tools and one skill, and had other tools and skills available. **Then** its context box lists both files with location and size, plus the lab prompt and hints with their sizes. It shows Read and Bash with call counts, separates the unused tools and the used vs unused skills, and lists the MCP servers and the session (new or resumed, turns, tokens).

AC10. **Given** an Agent call whose subagent made 6 tool calls. **Then** the Agent row is highlighted and shows its description, "6 calls", its duration, and its cost or tokens. Expanding it lists those 6 calls, and none of them appear as calls of the parent run.

AC11. **Given** a live run, with the user having expanded one run and one tool call and selected the Bash filter. **When** new tool calls and results arrive. **Then** they appear in place, and the expanded run and call stay open. The Bash filter stays selected, the page doesn't jump, and the counts and cards update.

AC12. **Given** a ticket recorded before this change, with unstamped tool calls. **Then** each call appears under the run whose time span contains it. Calls outside any run appear under "Unattributed calls", and the context box shows "not recorded" for instruction files.

AC13. **Given** any ticket. **Then** the tab no longer shows the one-sentence summary, the flat tool-call table, the "Commands run" list or the "Skills used" list.

## Non-goals
- Tokens or cost per skill (the SDK doesn't report them).
- Changing what the conversation view shows, or how tools are allowed or asked about.
- Re-deriving instruction files or subagent links for tickets recorded before this change.
- Exporting or sharing debug data, and comparing runs across tickets.
- The rest of #66, apart from the part of #60 covered by the top cards.

## Open questions
None.
