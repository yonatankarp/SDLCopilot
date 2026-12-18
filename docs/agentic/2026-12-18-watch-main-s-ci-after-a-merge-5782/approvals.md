# Approvals: Watch main's CI after a merge

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-18 10:52:54 UTC | AskUserQuestion | `When main's CI fails on a merge commit the lab merged, what should the lab create? (Constraint: it never reverts on its own.) / Which merges should be watched? / How long should the lab watch the merge commit's CI, and what if no checks ever run on main? / If main's CI was already failing before thi` | answered ({"When main's CI fails on a merge commit the lab merged, what should the lab create? (Constraint: it never reverts on its own.)":"Lab ticket only (Recommended)","Which merges should be watched?":"Lab's own merges only (Recommended)","How long should the lab watch the merge commit's CI, and what if n) |
| 2026-12-18 10:59:37 UTC | AskUserQuestion | `You suggested 'blocked until main is stable'. Which do you mean? / What should the default give-up time be for the new watch-limit setting?` | answered ({"You suggested 'blocked until main is stable'. Which do you mean?":"Pause lab merges (Recommended)","What should the default give-up time be for the new watch-limit setting?":"2 hours (Recommended)"}) |
