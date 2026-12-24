# Review: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| | |
|---|---|
| Ticket | `t-my1fnuc8-e742` |
| Rounds | 4 |

## Round 1: 2 blocking, sent back to the build

2026-12-24 11:14:09 UTC · strong (high), opus

The feature code matches the spec and plan: the friction reader moved into the core, recording happens on Merged only and once per ticket, recall runs only in spec, plan and build sessions, ranking, the limit of 5, rendering, the live MEMORY setting and the docs are all in place. One test the plan names is weaker than planned. The AC4 test never sets up keyword-only matches, because every item in it also matches by path through the source ticket's changed files. So "path matches before keyword-only matches" is never tested, and the source references are not checked either.

### Acceptance criteria

- ✓ **AC1**: memory/index.ts session() finds the ticket's files with pathsIn over the latest plan; rank() matches the finding's own file; renderMemory shows the ticket id and the ref "review round 1 finding 1". Test "AC1" runs the full build and checks the systemPrompt and loaded.added.
- ✓ **AC2**: The SQL filters on `repo = ?`; rank needs a path overlap or at least 2 shared keywords. Test "AC2" runs C in /other and D on src/b.ts with 1 shared keyword, and checks there is no section and no memory in `added`.
- ✓ **AC3**: memory/record.ts adds the security findings (with round); frictionOf gives the ci and check signals; KIND_LABEL gives the labels. Test "AC3" checks each label together with its ref.
- ✓ **AC4**: match.ts rank() sorts path matches first, then own file, overlap, shared keywords and recency, then slices to MAX_RECALL = 5. The code is correct, but its test is weaker than planned (see finding).
- ✓ **AC5**: record() needs step==='finished' && workDone===true (only `merged` has both; issue_closed has no workDone; pr_closed has step 'ship') and skips tickets with view.retroSource. Test "AC5" covers cancelled, pr_closed, issue_closed, failed and a proposal ticket.
- ✓ **AC6**: MEMORY_PHASES = spec, plan, build. Ship's CI and comment fix runs are enqueued with fix/resume in the ticket's build phase. Test "AC6" calls session for each listed run and for review and security.
- ✓ **AC7**: keywords()/words() with STOP_WORDS; a keyword-only match needs at least 2 shared. Test "AC7" checks E (flaky + uploader) and F (flaky only).
- ✓ **AC8**: memoriesOf keeps the first item per key; memory_recorded plus INSERT OR IGNORE and UNIQUE(ticket_id, key). Test "AC8" checks one row with ref round 1, then merges again.
- ✓ **AC9**: app.ts reads MEMORY through a getter; MEMORY_SETTINGS.check rejects other values; app.test has the MEMORY 'maybe' case; test "AC9" checks the off/on toggle and recording with retro disabled.
- ✓ **AC10**: record.ts runs clip(redact(text)) with ITEM_CHARS = 1000. Test "AC10" checks [redacted], no ghp_, length ≤ 1000 and the ending '…'.
- ✓ **AC11**: session() catches errors and returns undefined; record() catches, rolls back and adds an error item with meta.memory, and never calls setStatus. Test "AC11" covers both.
- ✓ **AC12**: docs/guide/memory.md has every R13 section; configuration.md has the MEMORY row with `on`; instruction-proposals.md links memory.md; README lists the page. The docs.test changes check these.

### Planned tests

- ✓ **memory.test AC1**: test/features/memory/memory.test.ts "AC1: …"
- ✓ **memory.test AC2**: "AC2: another repo or unrelated files…"
- ✓ **memory.test AC3**: "AC3: a security finding, a CI fix run and a failed check…"
- ≠ **memory.test AC4**: "AC4: eight matches…": the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested; the source reference is not asserted.
- ✓ **memory.test AC5**: "AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing"
- ✓ **memory.test AC6**: "AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions…"
- ✓ **memory.test AC7**: "AC7: keywords: flaky + uploader match, flaky alone doesn't"
- ✓ **memory.test AC8**: "AC8: a finding carried into round 2…"
- ✓ **memory.test AC9**: "AC9: MEMORY off applies without a restart; RETRO off still records"
- ✓ **memory.test AC10**: "AC10: secrets are redacted and long text is cut…"
- ✓ **memory.test AC11**: "AC11: recall that throws… recording that throws…"
- ✓ **memory.test pathsIn, normPath and keywords**: "pathsIn, normPath and keywords" uses the Change 2 examples and checks stop words and short words.
- ✓ **memory.test rank**: "rank: own file before changed-files-only, more overlap first, then newer; same text…" expects [2,3,6,4,1]
- ✓ **test/core/app.test.ts MEMORY maybe case**: cases list has ["MEMORY", "maybe", /MEMORY must be on or off/]
- ✓ **test/core/config.test.ts MEMORY name**: "MEMORY" added to the names list
- ✓ **test/features/retro/retro.test.ts import**: imports frictionOf and redact from src/core/friction.ts
- ✓ **test/docs/docs.test.ts pages list + memory guide test**: "memory" added to the pages; new test "memory guide covers what is remembered and where it shows" with every planned string, the link and the config row

### Blocking

- **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested** (`test/features/memory/memory.test.ts`): The plan says the AC4 test uses "Six findings on `src/a.ts` and two follow-ups that match by keywords only". The test calls `s.merged("t-a", REPO, "Upload", ["src/a.ts"], …)`, so the snapshot stores `files: ["src/a.ts"]` on every item from t-a, the two follow-ups included. t-b's prompt also names `src/a.ts`. That makes all 8 items path matches: the follow-ups match through the changed files. The test passes only because the reviews' own-file match outranks them (rule R8.2). Rule R8.1 (path matches before keyword-only matches) is not checked here or in the `rank` unit test, which passes an empty keyword set. The test also only checks `from ticket t-a`, not that each line names its source reference ("review round 1 finding N"), which AC4 requires. Fix: keep the six reviews on a ticket whose changed files are `src/a.ts`, and put the two keyword-only follow-ups on a different merged ticket with unrelated changed files (for example `["src/z.ts"]`). Then assert there are exactly 5 "Review finding" lines and that each contains `(review round 1 finding `.
- **memory.test AC4 is changed**: "AC4: eight matches…": the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested; the source reference is not asserted.

### Suggestions

- **AC2's D case relies only on the plan naming src/b.ts** (`test/features/memory/memory.test.ts`): `run("t-d", …, "Change src/b.ts")` never sets `changed["t-d"]`, so D's branch changes nothing. Setting `changed["t-d"] = ["src/b.ts"]` before the run would test "touches only src/b.ts" through both sources of a ticket's files. The deletion of t-a's rows and the re-merge as t-a2 also look unnecessary.

## Round 2: 3 blocking, sent back to the build

2026-12-24 11:17:21 UTC · strong (high), opus

The memory feature itself matches the spec and plan: recording on Merged only, deduplication, redaction and clipping, recall in spec, plan and build sessions, ranking, the live MEMORY setting and the docs. It is still blocked because the AC4 test has not changed since the last round. Its two follow-ups come from t-a, whose changed files are ["src/a.ts"], so they match by path, not by keywords only. Ranking path matches before keyword-only matches (R8.1) is therefore still untested, and the per-item source reference is still not asserted.

### Acceptance criteria

- ✓ **AC1**: memory/index.ts session plus record; memory.test "AC1" runs a full build and checks the finding text, t-a, "review round 1" and loaded.added memory
- ✓ **AC2**: The exact repo filter in the SQL in session(), and rank's threshold of 2 shared keywords; memory.test "AC2" checks C (/other) and D (src/b.ts): no section and no memory in added
- ✓ **AC3**: record.ts adds security findings; frictionOf in core/friction.ts gives ci and check; KIND_LABEL; memory.test "AC3"
- ≠ **AC4**: The code (rank in match.ts) sorts path matches first and caps at MAX_RECALL=5. But the AC4 test has no keyword-only items, since t-a's changed files make the follow-ups path matches, and it does not assert each item's source reference (F1)
- ✓ **AC5**: record() needs step finished with workDone and no retroSource; memory.test "AC5"
- ✓ **AC6**: MEMORY_PHASES = spec, plan, build; memory.test "AC6" covers the spec, plan, revision, fix, CI and comments runs, and review and security get ""
- ✓ **AC7**: keywords/words/STOP_WORDS in match.ts; memory.test "AC7"
- ✓ **AC8**: memoriesOf keeps the first item per key; memory_recorded uses INSERT OR IGNORE, with UNIQUE(ticket_id,key); memory.test "AC8"
- ✓ **AC9**: The enabled getter in app.ts reads setting("MEMORY") at each use; MEMORY_SETTINGS check; memory.test "AC9" plus the app.test MEMORY maybe case
- ✓ **AC10**: clip(redact(text)) in record.ts; memory.test "AC10"
- ✓ **AC11**: try/catch in session() and record(), with an error item meta.memory; memory.test "AC11"
- ✓ **AC12**: docs/guide/memory.md, the configuration.md MEMORY row and the instruction-proposals.md link; docs.test memory guide test

### Planned tests

- ✓ **memory.test AC1**: test/features/memory/memory.test.ts "AC1: …"
- ✓ **memory.test AC2**: "AC2: another repo or unrelated files…"
- ✓ **memory.test AC3**: "AC3: a security finding, a CI fix run and a failed check…"
- ≠ **memory.test AC4**: "AC4: eight matches…" is unchanged: the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested, and the source reference is not asserted.
- ✓ **memory.test AC5**: "AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing"
- ✓ **memory.test AC6**: "AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions…"
- ✓ **memory.test AC7**: "AC7: keywords: flaky + uploader match, flaky alone doesn't"
- ✓ **memory.test AC8**: "AC8: a finding carried into round 2…"
- ✓ **memory.test AC9**: "AC9: MEMORY off applies without a restart; RETRO off still records"
- ✓ **memory.test AC10**: "AC10: secrets are redacted and long text is cut…"
- ✓ **memory.test AC11**: "AC11: recall that throws… recording that throws…"
- ✓ **memory.test pathsIn, normPath and keywords**: "pathsIn, normPath and keywords" uses the Change 2 examples and checks stop words and short words.
- ✓ **memory.test rank**: "rank: own file before changed-files-only, more overlap first, then newer; same text…" expects [2,3,6,4,1]
- ✓ **test/core/app.test.ts MEMORY maybe case**: cases list has ["MEMORY", "maybe", /MEMORY must be on or off/]
- ✓ **test/core/config.test.ts MEMORY name**: "MEMORY" added to the names list
- ✓ **test/features/retro/retro.test.ts import**: imports frictionOf and redact from src/core/friction.ts
- ✓ **test/docs/docs.test.ts pages list + memory guide test**: "memory" added to the pages; new test "memory guide covers what is remembered and where it shows" with every planned string, the link and the config row

### Previous round

- ● still open (blocking): **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested**
- ● still open (suggestion): **AC2's D case relies only on the plan naming src/b.ts**
- ● still open (blocking): **memory.test AC4 is changed**: This is the same issue as F1: the AC4 test is unchanged, so its row stays 'changed'.

### Blocking

- **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested** (`test/features/memory/memory.test.ts`): The plan says the AC4 test uses "Six findings on `src/a.ts` and two follow-ups that match by keywords only". The test calls `s.merged("t-a", REPO, "Upload", ["src/a.ts"], …)`, so the snapshot stores `files: ["src/a.ts"]` on every item from t-a, the two follow-ups included. t-b's prompt also names `src/a.ts`. That makes all 8 items path matches: the follow-ups match through the changed files. The test passes only because the reviews' own-file match outranks them (rule R8.2). Rule R8.1 (path matches before keyword-only matches) is not checked here or in the `rank` unit test, which passes an empty keyword set. The test also only checks `from ticket t-a`, not that each line names its source reference ("review round 1 finding N"), which AC4 requires. Fix: keep the six reviews on a ticket whose changed files are `src/a.ts`, and put the two keyword-only follow-ups on a different merged ticket with unrelated changed files (for example `["src/z.ts"]`). Then assert there are exactly 5 "Review finding" lines and that each contains `(review round 1 finding `.
- **memory.test AC4 is changed**: "AC4: eight matches…": the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested; the source reference is not asserted.
- **AC4 is changed**: The code (rank in match.ts) sorts path matches first and caps at MAX_RECALL=5. But the AC4 test has no keyword-only items, since t-a's changed files make the follow-ups path matches, and it does not assert each item's source reference (F1)

### Suggestions

- **AC2's D case relies only on the plan naming src/b.ts** (`test/features/memory/memory.test.ts`): `run("t-d", …, "Change src/b.ts")` never sets `changed["t-d"]`, so D's branch changes nothing. Setting `changed["t-d"] = ["src/b.ts"]` before the run would test "touches only src/b.ts" through both sources of a ticket's files. The deletion of t-a's rows and the re-merge as t-a2 also look unnecessary.

## Round 3: 3 blocking, sent back to the build

2026-12-24 11:20:11 UTC · strong (high), opus

Nothing changed since the last round. The AC4 test and the AC2 D case are word for word what the previous reviewer read. The feature code still does what the spec and plan ask: `rank` puts path matches first, caps recall at 5 and shows the source reference. But the planned AC4 test still has no keyword-only items and does not check the source reference, so F1, F3 and F4 still block.

### Acceptance criteria

- ✓ **AC1**: memory.test "AC1": a full build run whose plan names src/a.ts gets the finding text, t-a and 'review round 1' in its systemPrompt, and loaded.added includes memory
- ✓ **AC2**: memory.test "AC2": C in /other and D (plan names only src/b.ts) have no section and no memory entry in added (see F2 on D)
- ✓ **AC3**: memory.test "AC3": the security, CI and check items are each labelled with kind and reference; record.ts adds security findings
- ≠ **AC4**: Code: rank/MAX_RECALL in match.ts. The test has no keyword-only items (the follow-ups match by path through t-a's changed files) and does not assert each item's reference (F1/F4)
- ✓ **AC5**: memory.test "AC5": cancelled, pr_closed, issue_closed, failed and a retro_proposal ticket store 0 rows; record() checks step finished + workDone and retroSource
- ✓ **AC6**: memory.test "AC6": spec, plan, spec resume, build fix, fix CI and address comments get the item; review and security get ""; MEMORY_PHASES
- ✓ **AC7**: memory.test "AC7": E matches on flaky + uploader; F, with only 'flaky', gets ""
- ✓ **AC8**: memory.test "AC8": the carried finding is stored once as round 1; a second merge adds nothing (memory_recorded)
- ✓ **AC9**: memory.test "AC9" through the live getter, the app.test MEMORY=maybe case, and the retro disabled in setup
- ✓ **AC10**: memory.test "AC10": the ghp_ token is shown as [redacted]; long text is cut to ≤1000 characters ending in …
- ✓ **AC11**: memory.test "AC11": recall that throws still finishes the run with no section; recording that throws leaves the ticket merged with an error item marked meta.memory
- ✓ **AC12**: docs/guide/memory.md, the configuration.md row, the instruction-proposals.md link, and the docs.test memory test plus the pages list

### Planned tests

- ✓ **memory.test AC1**: test/features/memory/memory.test.ts "AC1: …"
- ✓ **memory.test AC2**: "AC2: another repo or unrelated files…"
- ✓ **memory.test AC3**: "AC3: a security finding, a CI fix run and a failed check…"
- ≠ **memory.test AC4**: "AC4: eight matches…" is unchanged: the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested, and the source reference is not asserted.
- ✓ **memory.test AC5**: "AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing"
- ✓ **memory.test AC6**: "AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions…"
- ✓ **memory.test AC7**: "AC7: keywords: flaky + uploader match, flaky alone doesn't"
- ✓ **memory.test AC8**: "AC8: a finding carried into round 2…"
- ✓ **memory.test AC9**: "AC9: MEMORY off applies without a restart; RETRO off still records"
- ✓ **memory.test AC10**: "AC10: secrets are redacted and long text is cut…"
- ✓ **memory.test AC11**: "AC11: recall that throws… recording that throws…"
- ✓ **memory.test pathsIn, normPath and keywords**: "pathsIn, normPath and keywords" uses the Change 2 examples and checks stop words and short words.
- ✓ **memory.test rank**: "rank: own file before changed-files-only, more overlap first, then newer; same text…" expects [2,3,6,4,1]
- ✓ **test/core/app.test.ts MEMORY maybe case**: cases list has ["MEMORY", "maybe", /MEMORY must be on or off/]
- ✓ **test/core/config.test.ts MEMORY name**: "MEMORY" added to the names list
- ✓ **test/features/retro/retro.test.ts import**: imports frictionOf and redact from src/core/friction.ts
- ✓ **test/docs/docs.test.ts pages list + memory guide test**: "memory" added to the pages; new test "memory guide covers what is remembered and where it shows" with every planned string, the link and the config row

### Previous round

- ● still open (blocking): **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested**
- ● still open (suggestion): **AC2's D case relies only on the plan naming src/b.ts**
- ● still open (blocking): **memory.test AC4 is changed**
- ● still open (blocking): **AC4 is changed**

### Blocking

- **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested** (`test/features/memory/memory.test.ts`): The plan says the AC4 test uses "Six findings on `src/a.ts` and two follow-ups that match by keywords only". The test calls `s.merged("t-a", REPO, "Upload", ["src/a.ts"], …)`, so the snapshot stores `files: ["src/a.ts"]` on every item from t-a, the two follow-ups included. t-b's prompt also names `src/a.ts`. That makes all 8 items path matches: the follow-ups match through the changed files. The test passes only because the reviews' own-file match outranks them (rule R8.2). Rule R8.1 (path matches before keyword-only matches) is not checked here or in the `rank` unit test, which passes an empty keyword set. The test also only checks `from ticket t-a`, not that each line names its source reference ("review round 1 finding N"), which AC4 requires. Fix: keep the six reviews on a ticket whose changed files are `src/a.ts`, and put the two keyword-only follow-ups on a different merged ticket with unrelated changed files (for example `["src/z.ts"]`). Then assert there are exactly 5 "Review finding" lines and that each contains `(review round 1 finding `.
- **memory.test AC4 is changed**: "AC4: eight matches…": the two follow-ups match by path (t-a's changed files are ["src/a.ts"]), not by keywords only, so path-before-keyword ranking is not tested; the source reference is not asserted.
- **AC4 is changed**: The code (rank in match.ts) sorts path matches first and caps at MAX_RECALL=5. But the AC4 test has no keyword-only items, since t-a's changed files make the follow-ups path matches, and it does not assert each item's source reference (F1)

### Suggestions

- **AC2's D case relies only on the plan naming src/b.ts** (`test/features/memory/memory.test.ts`): `run("t-d", …, "Change src/b.ts")` never sets `changed["t-d"]`, so D's branch changes nothing. Setting `changed["t-d"] = ["src/b.ts"]` before the run would test "touches only src/b.ts" through both sources of a ticket's files. The deletion of t-a's rows and the re-merge as t-a2 also look unnecessary.

## Round 1: passed

2026-12-24 11:59:44 UTC · strong (high), opus

The follow-up fixes the AC4 test. The six path-matching review findings stay on t-a (changed files src/a.ts). The two follow-ups move to t-k (changed files src/z.ts), so they match t-b only by keywords (flaky, uploader, retry). The test now asserts 5 t-a review lines, each with its "(review round 1 finding N)" reference, and that t-k does not appear. Every AC and planned test is met. Only the AC2 suggestion (F2) is still open.

### Acceptance criteria

- ✓ **AC1**: memory.test "AC1": a full build run's systemPrompt has the finding text, t-a and "review round 1", and loaded.added includes memory
- ✓ **AC2**: memory.test "AC2": C in /other and D (plan names src/b.ts, at most 1 shared keyword) get no section and no memory in added
- ✓ **AC3**: memory.test "AC3": Security finding/security round 1 finding 1, CI fix/CI failure on abc, Failed check/check (fix round 1)
- ✓ **AC4**: match.ts rank sorts path matches first and caps at MAX_RECALL=5. memory.test "AC4" now has 6 path matches on t-a and 2 keyword-only follow-ups on t-k (src/z.ts). It asserts 5 lines, each "Review finding from ticket t-a … (review round 1 finding N)", no t-k, and at most 5 in the fix session
- ✓ **AC5**: index.ts record checks step finished + workDone and retroSource. memory.test "AC5" covers cancelled, pr_closed, issue_closed, failed and the proposal ticket: 0 rows and an empty recall
- ✓ **AC6**: MEMORY_PHASES spec/plan/build. memory.test "AC6" covers spec, plan, spec resume, build fix, fix CI and address comments; review and security give ""
- ✓ **AC7**: memory.test "AC7": E matches on flaky + uploader; F (only flaky) gets ""
- ✓ **AC8**: record.ts dedupes by key at the first round; memory_recorded makes the merge idempotent. memory.test "AC8"
- ✓ **AC9**: enabled getter in app.ts; MEMORY_SETTINGS check; memory.test "AC9" and the app.test MEMORY maybe case
- ✓ **AC10**: record.ts clip(redact()). memory.test "AC10" checks [redacted], no ghp_, ≤1000 characters and the ending …
- ✓ **AC11**: session catch returns undefined; record catch adds an error item with meta.memory and never calls setStatus. memory.test "AC11"
- ✓ **AC12**: docs/guide/memory.md, README link, configuration.md MEMORY row, instruction-proposals.md link; docs.test memory guide test

### Planned tests

- ✓ **memory.test AC1**: test/features/memory/memory.test.ts "AC1: …"
- ✓ **memory.test AC2**: "AC2: another repo or unrelated files…"
- ✓ **memory.test AC3**: "AC3: a security finding, a CI fix run and a failed check…"
- ✓ **memory.test AC4**: "AC4: eight matches…" now puts the two keyword-only follow-ups on t-k (changed files src/z.ts). It asserts t-k rows are stored, 5 lines that are all t-a review findings, each with "(review round 1 finding N)", no t-k in the output, and at most 5 in the fix session
- ✓ **memory.test AC5**: "AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing"
- ✓ **memory.test AC6**: "AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions…"
- ✓ **memory.test AC7**: "AC7: keywords: flaky + uploader match, flaky alone doesn't"
- ✓ **memory.test AC8**: "AC8: a finding carried into round 2…"
- ✓ **memory.test AC9**: "AC9: MEMORY off applies without a restart; RETRO off still records"
- ✓ **memory.test AC10**: "AC10: secrets are redacted and long text is cut…"
- ✓ **memory.test AC11**: "AC11: recall that throws… recording that throws…"
- ✓ **memory.test pathsIn, normPath and keywords**: "pathsIn, normPath and keywords" uses the Change 2 examples and checks stop words and short words
- ✓ **memory.test rank**: "rank: own file before changed-files-only, more overlap first, then newer; same text…" expects [2,3,6,4,1]
- ✓ **test/core/app.test.ts MEMORY maybe case**: cases list has ["MEMORY", "maybe", /MEMORY must be on or off/]
- ✓ **test/core/config.test.ts MEMORY name**: "MEMORY" added to the names list
- ✓ **test/features/retro/retro.test.ts import**: imports frictionOf and redact from src/core/friction.ts
- ✓ **test/docs/docs.test.ts pages list + memory guide test**: "memory" added to the pages; new test "memory guide covers what is remembered and where it shows" with every planned string, the link and the config row

### Previous round

- ✓ fixed: **AC4 test has no keyword-only matches, so path-over-keyword ranking is untested**: The keyword-only follow-ups are now on t-k with changed files ["src/z.ts"], so they match only by keywords. The test asserts 5 t-a review lines, each with "(review round 1 finding N)", and that t-k is absent.
- ● still open (suggestion): **AC2's D case relies only on the plan naming src/b.ts**
- ✓ fixed: **memory.test AC4 is changed**: The AC4 test now has real keyword-only matches and asserts each line's source reference.
- ✓ fixed: **AC4 is changed**: The AC4 test now covers rank's path-before-keyword ordering and the source reference.

### Suggestions

- **AC2's D case relies only on the plan naming src/b.ts** (`test/features/memory/memory.test.ts`): `run("t-d", …, "Change src/b.ts")` never sets `changed["t-d"]`, so D's branch changes nothing. Setting `changed["t-d"] = ["src/b.ts"]` before the run would test "touches only src/b.ts" through both sources of a ticket's files. The deletion of t-a's rows and the re-merge as t-a2 also look unnecessary.
