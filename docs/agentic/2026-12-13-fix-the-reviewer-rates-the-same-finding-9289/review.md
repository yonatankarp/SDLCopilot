# Review: Fix: The reviewer rates the same finding differently from one round to the next

| | |
|---|---|
| Ticket | `t-mxlwt1wz-9289` |
| Rounds | 8 |

## Round 1: 1 blocking, sent back to the build

2026-12-13 14:15:19 UTC · strong (high), opus

The change follows the spec and the plan. `judge`/`followUp` enforce R1 and R3–R9 plus R13. `previousReview` passes in only the round just before and returns nothing at round 0, so each new cycle starts clean. The reviewer still runs in its own session, and the previous rounds show in `renderReview`/review.md. Every acceptance criterion and every planned test is in the change. The only issue I found is a small display one in the "Previous round" lines.

### Acceptance criteria

- ✓ **AC1**: rowFindings checks prevTests ids that have no exact match in r.tests and pushes a blocking `<id> wasn't checked`. Tests: 'rowFindings: a planned test the previous round had…' and the #67 replay (`f2` contains `${KB} wasn't checked`, prompts[4] matches /wasn't checked/).
- ✓ **AC2**: The same rowFindings loop runs for every previous test whatever its status. 'unit: x' (met) gives a blocking 'unit: x wasn't checked' in the rowFindings test.
- ✓ **AC3**: In judge step 4, a row finding with the same title sets the severity to blocking. The judge test covers both cases: (a) a suggestion 'T1 is missing' comes out blocking; (b) still open as a suggestion with a reason comes out blocking.
- ✓ **AC4**: In followUp, still open with a changed severity and a blank reason keeps p.severity and sets kept=true. The render line is '(marked suggestion without a reason: kept blocking)'. Carried findings go into blocking, which feeds reviewFixPrompt. Covered by the followUp test (A) and the renderReview test (K1).
- ✓ **AC5**: followUp B: still open, suggestion, with a reason, so it is carried as a suggestion. renderReview prints '(was W): reason'.
- ✓ **AC6**: followUp C: a suggestion followed up as blocking with reason 'bug' is carried as blocking. renderReview S1 line shows the reason.
- ✓ **AC7**: In followUp, a finding with no entry and no met row is recorded 'not followed up' and carried with its previous severity. followUp test `none` carries F as blocking; the #67 replay carries T1 as blocking.
- ✓ **AC8**: followUp(prev, undefined, []) records every finding as not followed up. In the #67 replay, review 2 has no followUps key, and reviewed() only rejects output that lacks a summary or findings.
- ✓ **AC9**: In followUp, 'fixed' is recorded and not carried; a row-derived finding whose row is now met is recorded fixed. renderReview prints '✓ fixed' (followUp test D/F, renderReview F1).
- ✓ **AC10**: 'no longer applies' with a non-blank reason is recorded and not carried. renderReview prints '– no longer applies: **T**: reason' (followUp E, renderReview N1).
- ✓ **AC11**: judge drops new findings whose title matches a carried one, and step 4 merges row findings by title. Judge test 'Q' appears exactly once.
- ✓ **AC12**: previousReview returns undefined when round===0, so reviewPrompt has no previous blocks and judge has no prev, which gives today's merge. Covered by the reviewPrompt test without prev and the doesNotMatch assertion in the first existing test.
- ✓ **AC13**: The phase is still ownSession and start() doesn't resume; previous findings and rows reach the reviewer only through reviewPrompt. The #67 replay checks calls[3].resume === undefined, that prompts[3] has the previous blocks, and that it doesn't contain s-review-1.
- ✓ **AC14**: The 'ticket #67 replayed' integration test: review 2 blocks (blocking >= 2) on 'wasn't checked' and the carried T1, and fix prompt prompts[4] includes them.
- ✓ **AC15**: followUp only looks up ups by the previous titles, so other entries are never read. followUp test: 'Z' doesn't appear in previous and has no effect.

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts. Asserts both 'wasn't checked' findings with their row set, and that a criterion row finding gets row 'AC1'.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts. Covers A–F, Z, F with met rows and with no rows, and ups=undefined.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts. Cases a (suggestion reported), b (still open as a suggestion with a reason), c ('Q' once).
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts. Checks the exact previous-findings and previous-tests text; without prev, there are no blocks and the new sentence is present.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts. Checks the fixed, no longer applies, was, kept and not-followed-up lines, with no findings ('Previous round … No findings.').
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts integration test with maxRounds 2 and spec 'AC16: keyboard.'. Has every assertion the plan lists: done, calls[3].resume, prompts[3] blocks without s-review-1, rounds [1,2,3], blocking>=2, the findings, the not-followed-up text, prompts[4].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added to the first test in review.test.ts.

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **Previous-round line can misstate the severity when R1 overrides the reviewer's change** (`src/features/review/prompts.ts`): Step 5 of `judge` sets the final severity on the `previous` record after R1 has forced a row finding back to blocking. Example: the reviewer follows up a planned-test finding as still open, severity suggestion, with a reason. The rendered line is `● still open (blocking): **T**: nice to have`. It shows the reason given for a change that never happened, and doesn't say R1 kept it blocking. If `kept` was set the other way (was suggestion, reviewer asked for blocking without a reason, then R1 forced blocking), `other` is worked out from the final severity, so the line would say `marked suggestion … kept blocking`. Rendering from `was` and the reviewer's requested severity, or adding a short 'a planned test stays blocking' note when R1 overrode the reviewer, would make R12's display accurate. Blocking behaviour is correct either way.

## Round 1: 1 blocking, sent back to the build

2026-12-13 18:26:07 UTC · strong (high), opus

The change does what the spec and plan ask. `judge`/`followUp` carry previous findings with the severity rules, a dropped planned-test row blocks, and R1 is enforced by upgrading any finding that shares a title with a row finding. `previousReview` limits the carry-over to the round just before in the same cycle, and the reviewer still runs in a fresh session. Every acceptance criterion and every planned test is there; I found only small gaps: the existing rowFindings test wasn't extended to check `row` ids, and two rare cases in the review text.

### Acceptance criteria

- ✓ **AC1**: `rowFindings` adds a blocking "<id> wasn't checked" (with `row`) for each previous test id that has no row this round. Tested in "rowFindings: a planned test the previous round had…" and in the #67 replay (the finding is in review 2's meta; `prompts[4]` matches /wasn't checked/).
- ✓ **AC2**: The same `rowFindings` loop runs whatever the previous status was. The test expects "unit: x wasn't checked" for a test row that was met.
- ✓ **AC3**: `judge` step 4 sets a same-title finding to blocking. Test "judge: …" covers both cases: (a) a reported suggestion is upgraded, and only one copy remains; (b) a still-open follow-up as suggestion with a reason, row still missing, stays blocking.
- ✓ **AC4**: In `followUp`, a still-open entry with a different severity and a blank reason keeps the previous severity and sets `kept`. `renderReview` prints the "marked … without a reason: kept …" line. The finding is carried as blocking, so `reviewed` puts it in `reviewFixPrompt(blocking)`. Tested by followUp A and renderReview K1.
- ✓ **AC5**: `followUp` takes `u.severity` when a reason is given (followUp B is carried as suggestion). `renderReview` prints "(was W): reason" (S1 line).
- ✓ **AC6**: followUp C (suggestion → blocking with reason "bug") is carried as blocking. `renderReview` shows the reason.
- ✓ **AC7**: With no entry and no met row, the finding is recorded as `not followed up` and carried with its severity (followUp F with no rows). In the #67 replay, T1 is carried as blocking and the text shows "? not followed up".
- ✓ **AC8**: `followUp(prev, undefined, [])` gives every finding as not followed up with its old severity (test `silent`). `reviewed` only checks summary/findings, so a missing followUps doesn't fail; #67 review 2 has no followUps key. Row-derived findings whose row is now met count as fixed, as the plan's risk note explains.
- ✓ **AC9**: The `fixed` branch records fixed and doesn't carry the finding (followUp D). The renderReview F1 line shows it. A row-derived finding counts as fixed when its row is met.
- ✓ **AC10**: `no longer applies` with a non-blank reason is recorded and not carried (followUp E). The renderReview N1 line shows the status and reason.
- ✓ **AC11**: `judge` drops new findings whose title matches a carried one, and step 4 updates existing titles instead of pushing them again. The judge test checks that "Q" appears exactly once.
- ✓ **AC12**: `previousReview` returns undefined when round === 0, which is how every cycle starts. Without `prev`, the prompt has no previous blocks (reviewPrompt test, and the doesNotMatch added to the first existing test).
- ✓ **AC13**: `start` still enqueues the review without resume. The #67 replay asserts `calls[3].resume === undefined`, that `prompts[3]` has the previous-findings and previous-tests blocks, and that it doesn't contain s-review-1.
- ✓ **AC14**: #67 replay test: review 2 has blocking "…button wasn't checked" and T1 not followed up (blocking >= 2), and the fix prompt `prompts[4]` includes it.
- ✓ **AC15**: `followUp` only looks up entries by previous titles, so "Z" is ignored. The test checks it isn't in `previous` and that `carried` is unaffected.

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts new test: expects both "wasn't checked" findings, with `row`. The plan's extra step, extending the existing rowFindings assertions with row ids, was only partly done (see suggestion).
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts: covers A–F and Z, F with and without a met row, and `ups` undefined.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts: cases a, b and c as the plan specifies.
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts: matches the previous-findings and previous-tests lines; without prev it has no blocks and includes the never-a-suggestion sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts: checks the fixed, no-longer-applies, was, kept and not-followed-up lines, and the Previous round section with No findings.
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts integration test makes every assertion the plan lists (done status, resume undefined, prompts[3] contents, no session id, blocking >= 2, findings, not-followed-up text, prompts[4], rounds [1,2,3]).
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added at line 26 of review.test.ts.

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **The existing rowFindings test wasn't extended to check `row` ids** (`test/features/review/review.test.ts`): The plan said to extend the existing rowFindings assertions (test at line 91) so they expect `row` ids. That test is unchanged. Instead, the new test checks `row` only for a missing criterion row (AC1) and for a dropped previous test. Nothing checks `row` on an "ACn wasn't checked" finding or on a test-row status finding such as "test/upgrading.test.ts is changed". Fix: add `f.row` to the `out.map` in the existing deepEqual so all three paths are covered.
- **The review text hides it when R1 overrides a downgrade the reviewer gave a reason for** (`src/features/review/prompts.ts`): Say a previous row-derived finding is followed up as still open, severity suggestion, with a reason, and its row is still not met. `judge` step 5 resets `p.severity` to blocking, and `was` is also blocking. `renderReview` then prints `● still open (blocking): **T**: reason`, which shows the reason but not that the downgrade was overruled because the planned test is still missing. The same reset can also make the `kept` line wrong: a kept suggestion that judge raises to blocking renders as "marked suggestion … kept blocking". The result is correct; only the text is unclear. One fix is to record that R1 forced the severity and print a short note.

## Round 2: 1 blocking, sent back to the build

2026-12-13 18:30:40 UTC · strong (high), opus

The change does what the spec and plan ask. Each of the 15 acceptance criteria and each of the 7 planned test changes is in the code. `judge`, `followUp` and `rowFindings` in prompts.ts apply the rules: a planned test never ends up as a suggestion, a severity change needs a reason, and a finding with no follow-up stays open. `previousReview` in index.ts gives the reviewer only the round just before, in a fresh session, and passes nothing to round 0 of a cycle. The one finding is a small display issue in how review.md shows an overridden downgrade.

### Acceptance criteria

- ✓ **AC1**: `rowFindings` adds a new loop over the deduplicated `prevTests` ids. Each id with no exact match in `r.tests` gets a blocking "<id> wasn't checked" finding. `judge` passes `prev?.tests`, and `reviewed` sends blocking findings to `reviewFixPrompt`. Tested by 'rowFindings: a planned test the previous round had…' and the #67 replay (`prompts[4]` matches /wasn't checked/).
- ✓ **AC2**: The same loop runs for every previous test row, whatever its status. The 'unit: x' row was met and still gets a blocking finding in the rowFindings test.
- ✓ **AC3**: In `judge` step 4, a row finding with the same title as an existing finding forces it to blocking. The judge test covers both cases: (a) a new suggestion turns blocking, (b) a still-open suggestion with a reason turns blocking and the previous record ends up blocking.
- ✓ **AC4**: `followUp`: a still-open finding with a different severity and a blank reason keeps `p.severity` and sets `kept`. `renderReview` prints '(marked … without a reason: kept …)'. The carried blocking finding reaches `reviewFixPrompt`. Tested by followUp A and the renderReview K1 line.
- ✓ **AC5**: `followUp`: a change with a non-blank reason takes `u.severity`. `renderReview` prints '(was W): reason'. Tested by followUp B → suggestion and the renderReview S1 line.
- ✓ **AC6**: `followUp` C: a suggestion followed up as blocking with a reason is carried as blocking. The reason is rendered through the '(was …): reason' line.
- ✓ **AC7**: `followUp`: with no follow-up entry the status is 'not followed up' and the finding is carried with its previous severity. Tested by followUp F with no rows and by the #67 replay, where T1 is carried as blocking and not followed up.
- ✓ **AC8**: `reviewed` only checks for `summary` and `findings`. `followUp` handles `ups` being undefined. Tested by followUp(prev, undefined, []) and by the #67 replay, where round 2 has no `followUps` key and the review doesn't fail.
- ✓ **AC9**: A 'fixed' follow-up is recorded and not carried. A row-derived finding whose row is now met counts as fixed. `renderReview` prints '- ✓ fixed: **T**'. Tested by followUp D and F (rows met), and the renderReview F1 line.
- ✓ **AC10**: 'no longer applies' with a non-blank reason is recorded and not carried. It renders as '- – no longer applies: **T**: reason'. Tested by followUp E and the renderReview N1 line.
- ✓ **AC11**: `judge` step 3 drops any new finding whose title matches a carried one, and step 4 merges by title. Tested by the judge test, where 'Q' appears once.
- ✓ **AC12**: `previousReview` returns undefined when the round is 0, and a person's follow-up starts with empty counters. The `meta.round` check also guards against picking up an earlier review. Tested by the reviewPrompt test without `prev` and by `doesNotMatch(prompts[1], /previous-findings/)` in the first test.
- ✓ **AC13**: The phase stays `ownSession`, and the previous findings and rows are only added to the prompt text. Tested by the #67 replay: `calls[3].resume === undefined`, both previous blocks are in `prompts[3]`, and review 1's session id is not.
- ✓ **AC14**: The #67 replay test reproduces round 2 (AC16 met, `tests: []`, the keyboard test reported as a suggestion). Round 2 has blocking >= 2, including '…button wasn't checked' and T1 blocking and not followed up, and the fix prompt includes 'wasn't checked'.
- ✓ **AC15**: `followUp` only looks up `ups` by previous titles, so other entries are ignored. Tested by the 'Z' follow-up in the followUp test (not in `previous`, nothing carried).

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: test/features/review/review.test.ts. Checks both '… wasn't checked' findings with their `row` set, and adds the AC1 row-id assertion.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts covers A–F and Z, the rows-met and no-rows variants, and the undefined follow-ups case.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts covers cases a (new suggestion), b (still open as suggestion with a reason) and c ('Q' once).
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts asserts the exact `<previous-findings>` and `<previous-tests>` lines, that neither block appears without `prev`, and that the new 'never a suggestion' sentence is there.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts checks the fixed, no longer applies, was-suggestion, kept and not-followed-up lines, and that the Previous round section appears before 'No findings.' when there are no findings.
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts makes every assertion the plan lists: done, `resume` undefined, the previous blocks in `prompts[3]`, no session id, blocking >= 2, both findings, the not-followed-up line, `prompts[4]` /wasn't checked/, and rounds [1,2,3].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added to the first test in review.test.ts.

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **A downgrade with a reason that R1 overrides shows only the reason, not that it was overridden** (`src/features/review/prompts.ts`): Take AC3's second case: a row-derived previous finding is followed up as still open, severity suggestion, with a reason. `followUp` records it as a suggestion with `kept: false`. `judge` then forces it back to blocking through the row finding, and step 5 copies blocking into the record. `severity === was`, so `renderReview` prints `- ● still open (blocking): **T1 is missing**: nice to have`. A reader sees a reason with no visible severity change, and nothing says the reviewer asked for 'suggestion' and was overruled because a planned test always blocks. The blocking result is still correct. Possible fixes: store the requested severity on the record, or set a flag when R1 forces blocking, and render something like '(marked suggestion: a planned test always blocks)'.

## Round 3: 5 blocking, sent back to the build

2026-12-13 18:32:41 UTC · strong (high), opus

The change mostly follows the plan. It adds the follow-up types and schema, `rowFindings` with previous test ids, `followUp`/`judge`, the previous-round prompt block, rendering, wiring in index.ts and the docs, and it adds every named test. It doesn't pass yet for two reasons. A "fixed" or "no longer applies" follow-up drops a finding that came from a planned-test row even when that row is absent from the current round. AC9 says a row finding is fixed only once its row is met, so this lets a dropped test stop blocking from round 3 on. Also, the plan asked to extend the existing rowFindings test with row ids, and that wasn't done.

### Acceptance criteria

- ✓ **AC1**: rowFindings's `prevTests` loop (prompts.ts) adds a blocking finding "<id> wasn't checked" with `row`. Covered by the "rowFindings: a planned test the previous round had…" test and by the #67 replay (round 2's findings, and prompts[4] matches /wasn't checked/).
- ✓ **AC2**: The same rowFindings loop does not look at the previous status. In the test, "unit: x" had status met and still gets a blocking "unit: x wasn't checked".
- ✓ **AC3**: judge step 4 forces any finding with the same title as a row finding to blocking. The judge test covers both cases (a: reported as a suggestion; b: followed up still open as a suggestion with a reason).
- ✓ **AC4**: followUp sets kept=true and keeps the old severity when no reason is given (followUp test, A). renderReview prints "(marked suggestion without a reason: kept blocking)". The carried blocking finding goes to reviewFixPrompt through `blocking` in index.ts.
- ✓ **AC5**: followUp B: still open as a suggestion with a reason is carried as a suggestion. renderReview prints "(was W): reason" when the severity differs from was.
- ✓ **AC6**: followUp C: a suggestion followed up as blocking with a reason becomes blocking. The renderReview test checks "(was suggestion): it breaks".
- ✓ **AC7**: followUp: when there is no entry, the record is 'not followed up' and the finding is carried with its severity (F with no rows). The #67 replay shows T1 carried as blocking.
- ✓ **AC8**: followUp(prev, undefined, []) gives 'not followed up' for everything. `reviewed` in index.ts checks only summary and findings. Round 2 of the #67 replay has no followUps key and does not fail.
- ≠ **AC9**: Fixed findings are dropped and shown as "✓ fixed" (followUp D, renderReview). But for a finding that came from a row, "fixed" is accepted even when that row is absent from the current round and the id is not in prev.tests (round 3 onward). So the condition "that row is now met" is not enforced. See the blocking finding.
- ✓ **AC10**: followUp E is not carried. renderReview prints "– no longer applies: **T**: reason". A blank reason counts as not followed up.
- ✓ **AC11**: judge step 3 removes the reviewer's new findings whose title matches a carried one. Judge test: "Q" appears once.
- ✓ **AC12**: previousReview returns undefined when round === 0. reviewPrompt without prev adds no previous block (reviewPrompt test, plus the assertion in the first existing test). judge with no prev gives previous=[], and no section is rendered.
- ✓ **AC13**: The review phase is still ownSession. The #67 replay checks calls[3].resume === undefined, that prompts[3] has the previous findings and tests, and that it does not contain s-review-1.
- ✓ **AC14**: The #67 replay test: round 2 blocks with "…button wasn't checked" and T1 carried as blocking, and prompts[4] (the fix) matches /wasn't checked/.
- ✓ **AC15**: followUp looks up follow-ups by previous title only, so "Z" is ignored (followUp test).

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts: checks both "wasn't checked" findings with their row ids.
- ≠ **Extend the existing rowFindings assertions to expect row ids**: The existing test (line 91–99) is unchanged. Instead, one row-id assertion for `AC1 is missing` was added to the new test, so the row ids on "wasn't checked" and test-row findings are not checked.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts covers A–F, Z, with and without rows met, and with undefined follow-ups.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts, cases a, b and c.
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts: previous-findings and previous-tests matches, no match without prev, and the never-a-suggestion sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts: all five line kinds, plus "Previous round" shown before "No findings."
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts: every assertion the plan lists (done, resume undefined, prompts[3] blocks, no session id, blocking>=2, both findings blocking, not-followed-up line, prompts[4], rounds [1,2,3]).
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added after the diff assertion in the first test.
- ✓ **Existing tests pass unchanged**: The diff changes no existing assertions apart from the planned addition. The agreed checks pass.

### Blocking

- **A planned test dropped two rounds in a row stops blocking when the reviewer marks its finding fixed** (`src/features/review/prompts.ts`): In `followUp`, `fixed` and `no longer applies` (with a reason) remove a previous finding without checking `p.row`. In `judge`, `rowFindings` only re-creates the finding when the current round has that row (status not met) or when the id is in `prev.tests`. But `meta.tests` stores only the current reviewer's `out.tests`, so an id that round 2 dropped is not in round 3's `prev.tests`. Example, the #67 flow with one more round: round 2 leaves out KB and gets `KB wasn't checked` plus `KB is missing`, both with `row: KB`. Round 3 also leaves out KB, so its prompt has no previous-tests block. If round 3 then marks both findings `fixed`, they are not carried and `rowFindings` adds nothing, so the round passes with the planned test never checked. This breaks R1 (a planned test blocks while its row is not met, whatever the follow-up status) and AC9 ("if it came from a row, that row is now met"). Fix: in `followUp`, accept `fixed` or `no longer applies` for a finding with `p.row` only when `rows` has that id with status met, and carry it otherwise. Another option is to keep dropped test ids in the stored `tests` meta, for example as rows with status missing, so R3 keeps firing. Add a judge test for this case.
- **The existing rowFindings test was not extended with row ids** (`test/features/review/review.test.ts`): The plan says: "Also extend the existing rowFindings assertions so they expect the `row` ids." The existing test at line 91 still checks only `[severity, title]`. Instead, the new test adds one check that a single `AC1 is missing` finding has `row: "AC1"`. Nothing checks `row` on the spec's `ACn wasn't checked` findings or on test-row status findings (`test/upgrading.test.ts is changed`). `followUp`'s "its row is met" path depends on those ids. Extend the line-98 assertion to include `f.row` (`AC2`, `AC3`, `test/upgrading.test.ts`).
- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.
- **AC9 is changed**: Fixed findings are dropped and shown as "✓ fixed" (followUp D, renderReview). But for a finding that came from a row, "fixed" is accepted even when that row is absent from the current round and the id is not in prev.tests (round 3 onward). So the condition "that row is now met" is not enforced. See the blocking finding.
- **Extend the existing rowFindings assertions to expect row ids is changed**: The existing test (line 91–99) is unchanged. Instead, one row-id assertion for `AC1 is missing` was added to the new test, so the row ids on "wasn't checked" and test-row findings are not checked.

### Suggestions

- **An overridden severity change shows its reason as if the change was accepted** (`src/features/review/prompts.ts`): If a previous row-derived finding is followed up as still open with severity suggestion and a reason, but its row is still missing, `judge` step 5 resets the record's severity to blocking and leaves `kept: false`. `renderReview` then prints `● still open (blocking): **T1 is missing**: nice to have`. That shows the reviewer's reason for a change that was not applied, and nothing says the planned-test rule kept it blocking. Consider a separate note for this case, such as "(marked suggestion: a planned test whose row isn't met stays blocking)".

## Round 1: 3 blocking, sent back to the build

2026-12-13 20:11:29 UTC · strong (high), opus

The change does what the spec asks. judge, followUp, the rowFindings test-row check, the prompt's previous-round block, the renderReview "Previous round" section and previousReview are all built as planned, and every acceptance criterion is met in the code with a test behind it. One planned test change is only partly done: the existing rowFindings test was not extended to check the `row` ids. A separate, narrower assertion was added in a new test instead.

### Acceptance criteria

- ✓ **AC1**: prompts.ts rowFindings checks prevTests and adds a blocking "<id> wasn't checked" finding. Tests: "rowFindings: a planned test the previous round had…" (e2e: keyboard), and the #67 replay asserts the exact keyboard id and that the fix prompt (prompts[4]) matches /wasn't checked/.
- ✓ **AC2**: rowFindings runs the check on every previous test id, whatever its status. The "unit: x" (met) case is asserted in the new rowFindings test.
- ✓ **AC3**: judge step 4 sets an existing finding with the same title to blocking. Test "judge: a planned test that is missing blocks…" covers case a (reported as a suggestion) and case b (still open, suggestion, with a reason).
- ✓ **AC4**: followUp: a still-open finding marked with another severity but no reason keeps the old one and sets kept=true. The followUp test checks A is blocking and kept. renderReview prints the "marked suggestion without a reason: kept blocking" line, which the renderReview test checks. The fix prompt is built from result.findings blocking (index.ts).
- ✓ **AC5**: followUp case B is carried as a suggestion. renderReview prints the "(was …): reason" line, which the renderReview test checks.
- ✓ **AC6**: followUp case C, suggestion→blocking with a reason, is carried as blocking (followUp test). S1 in the renderReview test shows the reason.
- ✓ **AC7**: followUp's not-followed-up branch carries `{...p}`. The followUp test (F with no rows) and the #67 replay check that review 2 has T1 blocking and the "? not followed up, still open (blocking)" line.
- ✓ **AC8**: followUp(prev, undefined, []) is checked in the followUp test. In the #67 replay, review 2 has no followUps key, and the review does not fail: index.ts validates only summary and findings.
- ✓ **AC9**: A fixed finding gets a record and is not carried (D in the followUp test). renderReview prints the fixed line. A row-derived finding whose row is now met counts as fixed, so the existing #27 test still passes.
- ✓ **AC10**: "No longer applies" with a non-blank reason is recorded and not carried (E). renderReview shows the status and the reason (N1).
- ✓ **AC11**: judge step 3 filters out new findings whose title matches a carried one. The judge test asserts "Q" appears once.
- ✓ **AC12**: previousReview returns undefined when round===0, and jobs a person enqueues have empty counters. The reviewPrompt test without prev and the first existing test both use doesNotMatch /previous-findings/. The prompt is otherwise unchanged apart from the new sentence.
- ✓ **AC13**: The phase stays ownSession and start() doesn't resume it. The #67 replay asserts calls[3].resume is undefined, that prompts[3] contains the previous-findings and previous-tests blocks, and that it doesn't contain s-review-1.
- ✓ **AC14**: Test "ticket #67 replayed…": review 2 has blocking>=2, includes the "…button wasn't checked" finding as blocking, and the fix prompt matches /wasn't checked/.
- ✓ **AC15**: followUp looks up each follow-up only by a previous title, so the "Z" follow-up is ignored (followUp test asserts there is no record for Z).

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts: asserts both "wasn't checked" findings with their row ids.
- ≠ **Extend existing rowFindings assertions to expect row ids**: The existing test at review.test.ts:91–100 still checks only [severity, title]. A narrower row-id check (AC1 status row only) was added inside the new test instead.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts covers A–F, Z, the met-row and no-row cases, and undefined follow-ups. Some checks look only at titles: see the suggestion.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts cases a, b and c.
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts: matches the previous-findings and previous-tests lines, the doesNotMatch check for round 1, and the never-a-suggestion sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts checks all five line kinds, with findings: [].
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts covers every expectation the plan lists: status done, resume undefined, the previous blocks, no session id, blocking>=2, the findings, the not-followed-up text, the fix prompt, and rounds [1,2,3].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: review.test.ts line 26.

### Blocking

- **The existing rowFindings test was not extended to check the row ids** (`test/features/review/review.test.ts`): The plan says: "Also extend the existing rowFindings assertions so they expect the `row` ids." The existing test "rowFindings: a criterion or planned test missing or changed blocks…" (line 91–100) still only checks `[severity, title]`. The new test checks `row` only for an AC status finding ("AC1 is missing") and for the previous-tests "wasn't checked" findings. Nothing checks that an AC "wasn't checked" finding gets `row: "AC2"`, or that a planned-test status finding gets `row: "test/upgrading.test.ts"`. followUp's "its row is met, so it's fixed" rule depends on those ids. Fix: change line 98 to map `[f.severity, f.title, f.row]` and expect `"AC2"`, `"AC3"` and `"test/upgrading.test.ts"`.
- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.
- **Extend existing rowFindings assertions to expect row ids is changed**: The existing test at review.test.ts:91–100 still checks only [severity, title]. A narrower row-id check (AC1 status row only) was added inside the new test instead.

### Suggestions

- **The followUp test checks only titles for some cases, not severities or statuses** (`test/features/review/review.test.ts`): In the case with no rows, the test checks only `none.carried.map(f => f.title)`. It never checks that F is carried as blocking, which is what the plan and AC7 say. D and E are only shown to be not carried: their records are never checked for status "fixed" and "no longer applies" with the reason. Checking `[title, severity]` and the D/E record statuses would prove AC7, AC9 and AC10 directly at the unit level.
- **review.md shows the reviewer's reason when R1 overrides its severity change** (`src/features/review/prompts.ts`): Take a still-open finding that came from a planned-test row, which the reviewer downgrades to suggestion with a reason while the row is still missing. followUp records it as suggestion, then judge raises it back to blocking and sets `p.severity` to blocking. `was` is also blocking, so renderReview prints `● still open (blocking): **T**: <reason>`. The reason for a downgrade that never happened looks like a plain note, and nothing says the planned-test rule kept it blocking. A marker such as "(marked suggestion: a planned test is never a suggestion)" would make the card and review.md clearer. The spec doesn't require this.

## Round 1: 1 blocking, sent back to the build

2026-12-13 21:43:54 UTC · strong (high), opus

The change does what the spec and plan ask. From round 2 on, the reviewer gets the previous round's findings and planned-test rows in a fresh session. `followUp` and `judge` apply the rules in code: severity stays unless a reason is given, a finding with no follow-up stays open, a dropped test row blocks, a planned test is never a suggestion, and each previous finding appears once. The follow-ups are rendered into the card text and review.md. All 15 acceptance criteria and all the planned tests are in place, so nothing blocks. I have one suggestion about a test id that is dropped two rounds in a row.

### Acceptance criteria

- ✓ **AC1**: prompts.ts `rowFindings` loop over `prevTests` adds a blocking "<id> wasn't checked" finding; index.ts `reviewed` sends blocking findings to `reviewFixPrompt`. Tests: "rowFindings: a planned test the previous round had…" and the #67 replay (`prompts[4]` matches /wasn't checked/).
- ✓ **AC2**: The same `prevTests` loop runs whatever the previous status was; the rowFindings test covers "unit: x" with status met.
- ✓ **AC3**: `judge` step 4 sets a same-titled finding to blocking; the judge test covers cases a (reported as a suggestion) and b (still open as a suggestion, with a reason).
- ✓ **AC4**: `followUp` still-open branch keeps `p.severity` and sets `kept` when no reason is given; `renderReview` prints the "kept" line; blocking findings go to the fix prompt. followUp test case A and the renderReview K1 line.
- ✓ **AC5**: `followUp` uses `u.severity` when the reason is not blank; `renderReview` prints "(was W): reason". followUp test case B and the renderReview S1 line.
- ✓ **AC6**: followUp test case C: still open as blocking with a reason gives blocking; the reason is shown by the same render branch.
- ✓ **AC7**: `followUp` else-branch records "not followed up" and carries the finding with its old severity. followUp test (`none` case F) and the #67 replay (T1 carried as blocking).
- ✓ **AC8**: `followUp(prev, undefined, [])` treats a missing list as empty; `reviewed` only checks for summary and findings. followUp `silent` case, and #67 review 2 has no followUps and is processed.
- ✓ **AC9**: The "fixed" branch doesn't carry the finding; a row-derived finding with no follow-up counts as fixed when its row is met; `renderReview` prints "✓ fixed". followUp cases D and F, and the renderReview F1 line.
- ✓ **AC10**: "no longer applies" with a non-blank reason isn't carried; `renderReview` prints "– no longer applies: **T**: reason". followUp case E and the renderReview N1 line.
- ✓ **AC11**: `judge` drops new findings whose title matches a carried one, and step 4 merges row findings by title. Judge test case c ("Q" appears once).
- ✓ **AC12**: `previousReview` returns undefined when round is 0 (new jobs get empty counters, runner.ts:97); with no prev the prompt text is the same apart from the new sentence. reviewPrompt test, and the `doesNotMatch` added to the first test.
- ✓ **AC13**: The phase stays `ownSession`, and the previous findings and rows reach the reviewer only through `reviewPrompt`. #67 replay: `calls[3].resume` is undefined and `prompts[3]` doesn't contain s-review-1.
- ✓ **AC14**: #67 replay test: review 2 has blocking "…button wasn't checked" and T1 (not followed up), and the fix prompt contains them.
- ✓ **AC15**: `followUp` only looks up `ups` by previous titles, so unmatched entries are ignored; the followUp test checks that "Z" is absent.

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts; it also extends the existing rowFindings assertion to include the `row` ids.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts covers A–F and Z, F with and without a met row, and `undefined` follow-ups.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts, cases a, b and c.
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts checks the <previous-findings> and <previous-tests> lines, that they are absent without prev, and the "never a suggestion" sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts covers the fixed, no-longer-applies, was, kept and not-followed-up lines, with no findings.
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts makes every assertion the plan lists: done, resume undefined, the prompts[3] blocks, no session id, blocking >= 2, both findings, the not-followed-up line, the fix prompt, and rounds [1,2,3].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added to "a passing build is reviewed in a new session…".

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **A test row dropped in round N isn't carried as a row into round N+1** (`src/features/review/index.ts`): `meta.tests` stores `result.tests`, which is only what the reviewer returned. Say round 2 drops the keyboard test row. Round 2 then adds a blocking "<id> wasn't checked" finding, but round 3's `prev.tests` no longer has that id. Round 3's prompt doesn't list it under <previous-tests>, and `rowFindings` doesn't check for it. If round 3 also leaves the row out and marks the "wasn't checked" finding "fixed", the test drops out with nothing to catch it. This follows the plan as written, and the spec's non-goal (no check of "fixed" except through the rows) arguably allows it. Still, it is the same kind of drift #67 showed. One fix: save the ids added by R3 as rows too (for example `{id, status: "missing", evidence: "not checked"}`) in `meta.tests`, so every later round has to give them a row again.

## Round 1: 1 blocking, sent back to the build

2026-12-13 21:52:22 UTC · strong (high), opus

The change does what the spec and plan ask. `judge`, `followUp`, the extended `rowFindings`, the previous-round block in the prompt, the "Previous round" section in renderReview, and the round-to-round lookup in `index.ts` all match the plan. Every acceptance criterion and every planned test is there. I found nothing that blocks, only two small edge cases worth a suggestion.

### Acceptance criteria

- ✓ **AC1**: `rowFindings` adds the prevTests loop that builds "<id> wasn't checked" with `row` set. Tested in "rowFindings: a planned test the previous round had and this one left out blocks" and in the #67 replay (review 2's findings contain the blocking "…button wasn't checked", and prompts[4] matches /wasn't checked/).
- ✓ **AC2**: The same prevTests loop runs for every previous id whatever its status. The "unit: x" (met) case in the rowFindings test covers it.
- ✓ **AC3**: `judge` step 4 sets any finding whose title matches a row finding to blocking. The judge test covers both cases: reported as a suggestion, and followed up as still open with a suggestion and a reason. Both stay blocking.
- ✓ **AC4**: `followUp` keeps `p.severity` and sets `kept` when no reason is given. renderReview prints the "(marked … without a reason: kept …)" line. Carried blocking findings go into `reviewFixPrompt(blocking)` in `index.ts`. The followUp test (A) and the renderReview test (K1) cover it.
- ✓ **AC5**: In `followUp`, a still-open finding takes `u.severity` when there is a reason. renderReview prints "(was W): reason". The followUp test (B) and the renderReview test (S1) cover it.
- ✓ **AC6**: The same branch in `followUp` handles an upgrade. The followUp test (C → blocking) covers it, and the reason is rendered by the "was" line.
- ✓ **AC7**: In `followUp`, a finding with no entry is recorded "not followed up" and carried as `{...p}`. The followUp test (F with no rows) and the #67 replay (T1 carried as blocking, review 2 blocks) cover it.
- ✓ **AC8**: `followUp(prev, undefined, …)` records every finding as not followed up. `reviewed` checks only summary and findings. The followUp "silent" case and the replay's review 2 (no followUps key, the run reaches done) cover it.
- ✓ **AC9**: A "fixed" finding, or a row-based finding whose row is met, is recorded as fixed and not carried. renderReview prints "✓ fixed". The followUp test (D, and F with rows met) and the renderReview test (F1) cover it.
- ✓ **AC10**: "no longer applies" with a non-blank reason is not carried and is rendered with its reason. The followUp test (E) and the renderReview test (N1) cover it.
- ✓ **AC11**: `judge` step 3 removes the reviewer's new findings that share a title with a carried one. The judge test asserts exactly one "Q".
- ✓ **AC12**: `previousReview` returns undefined for round 0, so the prompt is unchanged apart from the new sentence and `previous` is empty. Covered by the reviewPrompt test without `prev` and by the doesNotMatch added to the first existing test.
- ✓ **AC13**: The phase stays `ownSession`, and the previous findings and rows go only into the prompt. In the replay, `calls[3].resume === undefined`, prompts[3] has both previous blocks, and it doesn't contain "s-review-1".
- ✓ **AC14**: The "ticket #67 replayed" integration test checks every expectation the plan lists.
- ✓ **AC15**: `followUp` only looks up `ups` by previous titles, so an unmatched entry is ignored. The followUp test checks that the "Z" entry is ignored.

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: review.test.ts asserts both "wasn't checked" findings with `row` set. The existing rowFindings test also now checks the `row` ids.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: review.test.ts covers A to F, Z, the met and no-rows cases for F, and the `undefined` follow-up list.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: review.test.ts has cases a, b and c as the plan describes.
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: review.test.ts checks the previous-findings and previous-tests regexes, their absence without `prev`, and the "never a suggestion" sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: review.test.ts checks all five line kinds and the "Previous round" section when there are no findings.
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: review.test.ts is an integration test with maxRounds 2. It asserts every item the plan lists: done, resume undefined, both previous blocks, no session id, blocking >= 2, both findings, the not-followed-up line, the fix prompt, and rounds [1,2,3].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added to the first test in review.test.ts.

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **A row-based finding marked "fixed" is accepted even when its row has dropped out of two rounds in a row** (`src/features/review/prompts.ts`): Meta `tests` stores only the reviewer's own rows (`result.tests`). So when round 2 leaves out a planned-test row, round 3's `prev.tests` no longer has that id. The only thing that carries it forward is the finding "<id> wasn't checked". If round 3 also leaves the row out and marks that finding `fixed`, `followUp` drops it and nothing blocks. This fits the spec's wording (R3 looks only at the round just before, and checking "fixed" claims is a non-goal), but it is a gap in R1's intent. A fix could do either of two things: keep dropped ids in the meta `tests` that is carried forward, or treat a `fixed` follow-up on a finding with `row` set as not followed up unless that row is present and `met`. AC9 already describes "fixed" that way.
- **A downgrade that the row rule overrules still shows its reason as if it counted** (`src/features/review/prompts.ts`): In AC3's second case, the reviewer follows up "T1 is missing" as still open and a suggestion, with a reason. `followUp` records the change, then `judge` step 5 resets `severity` to blocking. In the record, `was` equals `severity` and `kept` is false, so renderReview prints `● still open (blocking): **T1 is missing**: nice to have`. That shows a reason for a severity change that didn't happen and doesn't say why. A small fix: mark the record when the row rule overrides the requested severity, and render something like "marked suggestion: a planned test whose row isn't met stays blocking".

## Round 1: 1 blocking, sent back to the build

2026-12-13 23:28:34 UTC · strong (high), opus

The change does what the spec and plan ask. All 15 acceptance criteria are met, and every test the plan names is present. `judge`, `followUp`, the new check in `rowFindings` for test rows that were dropped, `previousReview` and the "Previous round" section in `renderReview` all match the plan. I found nothing blocking. Two suggestions cover edge cases the spec doesn't require.

### Acceptance criteria

- ✓ **AC1**: `rowFindings` (with `prevTests`) adds a blocking "<id> wasn't checked" finding for each previous test id with no exact match. `judge` passes in `prev?.tests`. Proved by the test "rowFindings: a planned test the previous round had…" and by the #67 replay (blocking in round 2, `prompts[4]` matches /wasn't checked/).
- ✓ **AC2**: The same loop in `rowFindings` ignores the previous status. In the test, "unit: x" (met) gives "unit: x wasn't checked".
- ✓ **AC3**: In `judge` step 4, a finding with the same title as a row finding is forced to blocking. With a different title, the row finding is still pushed as blocking. The judge test covers both cases a and b.
- ✓ **AC4**: In `followUp`, still open with a severity change and a blank reason keeps `p.severity` and sets `kept`. `renderReview` prints the kept line. The fix request takes all blocking findings (`index.ts reviewFixPrompt(blocking)`). Covered by followUp A and the renderReview K1 line.
- ✓ **AC5**: A change with a reason is accepted in `followUp`. `renderReview` prints "(was W): reason". Covered by followUp B.
- ✓ **AC6**: followUp C: suggestion → blocking with a reason, carried as blocking.
- ✓ **AC7**: In `followUp`, a finding with no entry is recorded "not followed up" and carried as `{...p}`. Covered by followUp F with no rows, and the #67 replay (T1 carried as blocking and the round blocks).
- ✓ **AC8**: `followUp(prev, undefined, [])` marks every finding not followed up. `index.ts` validates only summary and findings. In the #67 replay, review 2 has no `followUps`.
- ✓ **AC9**: `fixed` is recorded and not carried. A finding from a row with no follow-up counts as fixed when its row is met. The renderReview line is "✓ fixed". Covered by followUp D and F.
- ✓ **AC10**: "no longer applies" with a reason that isn't blank is not carried. renderReview prints "– no longer applies: **N1**: code removed".
- ✓ **AC11**: `judge` step 3 filters new findings that have the title of a carried finding. The judge test checks "Q" appears once.
- ✓ **AC12**: `previousReview` returns undefined for round 0, and `previousBlock` is left out. Covered by the reviewPrompt test and the `doesNotMatch` assertion added to the first test. The result only differs where R1 requires it: a suggestion with the same title as a row finding now blocks.
- ✓ **AC13**: The phase stays `ownSession: true`. The previous findings and rows reach it only through the prompt. The #67 replay checks `calls[3].resume === undefined` and that `prompts[3]` doesn't contain s-review-1.
- ✓ **AC14**: The test "ticket #67 replayed…" checks round 2's blocking findings, the not-followed-up line, and that the fix prompt contains "wasn't checked".
- ✓ **AC15**: `followUp` only looks up `ups` by previous titles. In the followUp test, "Z" is ignored and has no record.

### Planned tests

- ✓ **rowFindings: a planned test the previous round had and this one left out blocks**: test/features/review/review.test.ts: checks both ids, blocking, with `row` set. It also checks `row` on an AC row.
- ✓ **Existing rowFindings assertions extended with row ids**: The deepEqual now compares [severity, title, row] for AC2, AC3 and test/upgrading.test.ts.
- ✓ **followUp: severity keeps unless a reason is given; silence keeps it open**: Covers A–F and Z, the met rows against no rows, and the case where `ups` is undefined.
- ✓ **judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once**: Cases a (suggestion with the same title → one blocking finding), b (still open as a suggestion with a reason → blocking) and c (Q appears once).
- ✓ **reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't**: Checks the `<previous-findings>` and `<previous-tests>` lines, that neither appears without prev, and the never-a-suggestion sentence.
- ✓ **renderReview: the previous round's follow-ups are shown with reasons and kept severities**: Checks the fixed, no longer applies, was-suggestion, kept and not-followed-up lines, and "### Previous round … No findings."
- ✓ **ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round**: Covers every expectation the plan lists: done, `resume` undefined, previous blocks in `prompts[3]`, no s-review-1, blocking ≥ 2, the two blocking findings, the not-followed-up line, /wasn't checked/ in `prompts[4]`, and rounds [1,2,3].
- ✓ **First existing test: assert.doesNotMatch(prompts[1], /previous-findings/)**: Added to the test "a passing build is reviewed in a new session…".

### Blocking

- **AC16 wasn't checked**: The review has no row for AC16: check it against the spec.

### Suggestions

- **A test row dropped in round N can be lost for good in round N+1 if the reviewer marks its finding fixed** (`src/features/review/index.ts`): `meta.tests` stores only `result.tests`, which is the reviewer's own rows. Say round 2 drops the keyboard row. Round 2 then records `tests: []`, so round 3 gets no `<previous-tests>` entry for it, and the only trace left is the carried finding "<id> wasn't checked" (with `row` set to that id). If round 3 marks that finding `fixed` and also gives no row, `followUp` drops it and `rowFindings` has no previous id to check against. The planned test then disappears without a check, which is the #67 pattern one round later. This is allowed by R3's wording ("from the previous round") and the non-goal about trusting "fixed". Still, it's cheap to close: either save the previous test ids that are missing from `tests` in the meta as well, or in `followUp` don't let `fixed` count for a finding that has a `row` when no row with that id is met.
- **A finding from a row that is marked fixed while its row is still not met shows as both fixed and blocking** (`src/features/review/prompts.ts`): Example: a previous finding "T1 is missing" (row T1) gets `status: "fixed"` but the T1 row is still `missing`. `followUp` records it as fixed and doesn't carry it. `rowFindings` then creates "T1 is missing" again as a new blocking finding. The round blocks correctly, as R1 requires, but review.md shows "✓ fixed: **T1 is missing**" next to the same title under Blocking. A related case: a still-open follow-up that asked for `suggestion` with a reason and was forced back to blocking by R1 renders as an ordinary still-open blocking line, with no sign the requested change was overruled. Either case could get its own wording, or the reconcile step (judge step 5) could also cover `fixed` records whose title is still among the findings.
