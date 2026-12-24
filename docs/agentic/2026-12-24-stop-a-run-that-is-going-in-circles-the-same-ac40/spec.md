# Spec: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| | |
|---|---|
| Ticket | `t-my1fib20-ac40` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
During a run, only the turn limit and the dollar budget can stop the agent. A run that keeps running the same failing command, or keeps editing a file back and forth, spends budget until the cap. It then stops with "budget exceeded", so the person reviewing the ticket never learns what actually went wrong. The lab's other loop guards (finding ids, "a fix that fixed none", review rounds) only act between runs, never inside one.

## Requirements
R1. While an agent run is in progress (any phase, including fix runs and subagents' tool calls inside that run), the lab watches for two loop patterns. Counts start at zero for every new run. They are not carried over from earlier runs of the same ticket.

R2. **Repeated failing command.** A Bash call that fails counts toward a loop when it has the same command text, the same exit code and the same output as an earlier failed call in the run. Counts are kept per (command, exit code, output) across the whole run, even with other calls in between. Successful calls never count.

R3. To compare output, the lab ignores noise that changes from one run to the next: durations (for example "3.2s", "120ms", "Duration 4s"), clock times and timestamps. Everything else must match, including counts such as "3 failed" vs "2 failed". Output that changes in that way means progress, and it is a different failure.

R4. **Back-and-forth edit.** An Edit or Write to a file counts as an undo when it puts back text that an earlier edit to the same file in this run replaced:
- an Edit whose old and new text are an earlier Edit's new and old text, swapped, on the same file;
- a Write whose content equals an earlier Write's content for the same file, after a different content was written in between.

Undos are counted per change: the same pair of texts on the same file, in either direction. Example with a threshold of 3: edit A→B, then B→A (undo 1), A→B (undo 2), B→A (undo 3) trips the breaker.

R5. **Threshold.** A new setting, `LOOP_LIMIT`, sets the threshold. The default is 3. A failing command trips when its identical failure has happened `LOOP_LIMIT` times. An edit loop trips when the same change has been undone `LOOP_LIMIT` times. `0` turns the loop breaker off. Otherwise the value must be a whole number of 2 or more.

R6. `LOOP_LIMIT` is declared by the feature that owns the loop breaker. It appears on the Settings screen with its meaning and default. A bad value is rejected on save and stops the server at startup, with a message naming the setting. It is a live setting: a saved change applies from the next run that starts, with no restart, and no text anywhere says a restart is needed.

R7. **On a trip**, the lab stops the run at once:
- The cost spent so far is still added to the ticket.
- The ticket moves to **Decision needed**. It does not end as Failed, Cancelled or "budget exceeded".
- Nothing that normally follows a successful run happens: no after-build steps, no document or findings, no next phase.
- The ticket stays resting: a reply sends it back to work as replies to Decision needed do today, and Cancel closes it.

R8. On a trip, the ticket's conversation shows a message card in plain words that names what looped and how many times. Examples: "Stopped: ran `npm test` 3 times with the same failure (exit code 1). Reply to send it back to work with new directions, or cancel." and "Stopped: undid the same change to `src/app.ts` 3 times. Reply to send it back to work, or cancel." A long command is shortened in the card, but its start stays readable.

R9. Auto-approve tickets trip the same way and also stop at Decision needed (R7). The lab does not let them continue.

R10. The Debug tab shows the trip on the run's record:
- the kind of loop (failing command or back-and-forth edit);
- the command and exit code, or the file;
- the count and the threshold in effect.

The tool calls that counted toward the trip can be identified there.

R11. A trip happens at most once per run. After the first trip, nothing more is counted or reported for that run. If the user cancels the run before or during the stop, it ends as Cancelled, not as a trip.

R12. A run that loops without reaching the threshold behaves exactly as today.

## Acceptance criteria
AC1. Given `LOOP_LIMIT` is 3, when a run's Bash calls `npm test` fail 3 times with exit code 1 and the same output, then the run stops after the third failure, the ticket is at Decision needed, and its conversation shows a card that names `npm test` and the count 3.

AC2. Given `LOOP_LIMIT` is 3, when `npm test` fails 3 times with exit code 1 and output that differs only in durations or timestamps (for example "Duration 3.2s" vs "Duration 4.1s"), then the run trips as in AC1.

AC3. Given `LOOP_LIMIT` is 3, when `npm test` fails 3 or more times and the output changes in substance each time (for example "3 failed", then "2 failed", then "1 failed"), then the run is not stopped and ends as it would today.

AC4. Given `LOOP_LIMIT` is 3, when the same command fails 3 times with the same output but with different exit codes, or the same output is followed by a success, then no trip happens because of those calls.

AC5. Given `LOOP_LIMIT` is 3, when a run edits a file A→B, B→A, A→B, B→A, then the run stops on the fourth edit (the third undo), the ticket is at Decision needed, and the card names the file and the count 3. Given the same file is instead edited A→B, B→C, C→D, then no trip happens.

AC6. Given `LOOP_LIMIT` is 3, when a run Writes content X, then Y, then X, then Y, then X to the same file, then it trips on the fifth Write (the third time it puts back earlier content).

AC7. Given a trip, then:
- the ticket's cost includes what the run spent up to the stop;
- the ticket is not Failed or Cancelled;
- no after-build step, document, findings or next phase runs;
- a reply starts a new run whose counts start from zero.

AC8. Given an auto-approve ticket whose run repeats a failing command up to the threshold, then it stops at Decision needed, the same as in AC1.

AC9. Given a trip, then the run's Debug record shows:
- the loop kind;
- the command and exit code, or the file;
- the count and the threshold.

AC10. Given `LOOP_LIMIT` is `0`, when a run repeats a failing command or undoes an edit any number of times, then no trip happens.

AC11. Given the Settings screen:
- saving `LOOP_LIMIT` as `1`, `-2`, `2.5` or `abc` is rejected with a message naming `LOOP_LIMIT`;
- saving `0`, `2` or `5` is accepted;
- after saving `2` with no restart, the next run trips on the second identical failure;
- starting the server with a bad value fails with the same message.

AC12. Tests cover the failing-command cases (AC1–AC4) and the back-and-forth-edit cases (AC5, AC6). They are added to the existing test files for the runner and the owning feature, not to new copies of their setup.

## Non-goals
- Detecting loops across runs or rounds. The existing between-round guards handle those.
- Detecting edits made through Bash (for example `sed -i` or a heredoc), or loops in tools other than Bash, Edit and Write. Repeated identical successful calls are also not detected.
- Warning the agent or letting it continue after a trip. A trip always stops the run.
- Changing what `MAX_TURNS`, the dollar budgets or the cost cap do.
- Separate thresholds for the two loop kinds.

## Open questions
None
