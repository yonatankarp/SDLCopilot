# Plan: Fix: The reviewer rates the same finding differently from one round to the next

| | |
|---|---|
| Ticket | `t-mxlwt1wz-9289` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
A finding's severity follows rules that carry from one review round to the next. From round 2 on, the reviewer gets the previous round's findings and planned-test rows as input, in a fresh session. It follows up each previous finding. Code then enforces the spec's rules: a planned test that is missing, changed or dropped always blocks; a severity change needs a reason; a finding the reviewer says nothing about stays open.

## Changes

### 1. `src/features/review/prompts.ts`
**Types**
- `Finding`: add optional `row?: string`, the id of the criterion or test row the finding came from. Only `rowFindings` sets it. It is not in `REVIEW_SCHEMA`.
- New `export interface FollowUp { title: string; status: "fixed" | "still open" | "no longer applies"; severity: "blocking" | "suggestion"; reason: string }`. This is what the reviewer returns.
- New `export interface FollowedUp { title: string; status: "fixed" | "still open" | "no longer applies" | "not followed up"; was: Finding["severity"]; severity: Finding["severity"]; reason: string; kept: boolean }`. This is the record that gets rendered. `kept` is true when the reviewer asked for a different severity without a reason and the old one was kept.
- New `export interface Previous { findings: Finding[]; tests: Row[] }`.
- `ReviewOutput`: add `followUps?: FollowUp[]` and `previous?: FollowedUp[]`. `previous` is set by `judge`, not by the reviewer.

**`REVIEW_SCHEMA`**
- Add a required `followUps` array, with the description "One per finding of the previous round, title copied exactly; empty in round 1". Each item has the required fields `title` (string), `status` (enum `fixed`, `still open`, `no longer applies`), `severity` (enum `blocking`, `suggestion`) and `reason` (string, description "Why it no longer applies, or why its severity changed; empty otherwise"), and `additionalProperties: false`.

**`rowFindings(spec, r, prevTests?: Row[])`**
- Every finding it builds gets `row: <id>`.
- New: for each `prevTests` id (deduplicated) with no entry in `r.tests` whose `id` matches exactly, push `{ severity: "blocking", file: "", title: "<id> wasn't checked", detail: "The previous round had a row for this planned test and this review has none: check it against the plan.", row: id }`. This comes after the AC checks and before the status checks.

**New `followUp(prev: Finding[], ups: FollowUp[] | undefined, rows: Row[]): { carried: Finding[]; previous: FollowedUp[] }`**
- Deduplicate `prev` by title (the first one wins).
- For each previous finding `p`, take the first `ups` entry with `title === p.title`. Entries that match no previous title are ignored (R13).
  - `fixed`: record `{status: "fixed", was: p.severity, severity: p.severity, reason, kept: false}`. Not carried.
  - `no longer applies` with a non-blank reason: record with that status. Not carried.
  - `still open`: the severity is `u.severity` if it differs from `p.severity` and `u.reason.trim()` is non-empty. Otherwise it stays `p.severity`, and `kept` is set when `u.severity` differed. The finding is carried as `{...p, severity}`.
  - No entry, or `no longer applies` with a blank reason: if `p.row` is set and `rows` has a row with `id === p.row` and status `met`, record `fixed` with the reason "its row is met" (the row is the follow-up) and don't carry it. Otherwise record `not followed up`, `severity: p.severity`, and carry `{...p}`.

**New `judge(spec: string | undefined, out: ReviewOutput, prev?: Previous): ReviewOutput`**
1. `criteria = out.criteria ?? []`, `tests = out.tests ?? []`.
2. `{carried, previous} = followUp(prev?.findings ?? [], out.followUps, [...criteria, ...tests])`.
3. `findings = [...out.findings.filter(f => !carried.some(c => c.title === f.title)).map(f => ({...f})), ...carried]`. A previous finding appears once (R9).
4. For each `f` of `rowFindings(spec, {summary, findings: [], criteria, tests}, prev?.tests)`: if a finding with the same title exists, set its severity to `"blocking"` and `row ??= f.row`. Otherwise push `f`. This fixes today's bug, where a suggestion with the same title hid the blocking row finding (R1).
5. For each `previous` record whose status is `still open` or `not followed up`, set `severity` to that title's final severity in `findings`.
6. Return `{ summary: out.summary, criteria, tests, findings, previous }`.

**`reviewPrompt(h, diff, checkCommand, prev?: Previous)`**
- In the Blocking paragraph, after "lacks a test the plan named", add: "A test the plan names is never a suggestion: if it is missing or changed, it blocks."
- If `prev` is given, add a block after `${checks}`: "This is a later round. The previous round's reviewer, in a session you don't have, reported the findings below. For each one, add a followUp with its title copied exactly: fixed, still open, or no longer applies (say why). A finding that is still open keeps its severity: change it only with a reason. Don't report a previous finding again as a new one: new findings are for problems not listed here." Then `<previous-findings>` with one line per finding: `` `${i+1}. [${severity}] ${title}${file ? ` (${file})` : ""}\n   ${detail}` `` (or "None"), then `</previous-findings>`. If `prev.tests.length`: "Give each of these planned tests a row again, with the same id word for word:" then `<previous-tests>` with lines `` `- ${id}: ${status}, ${evidence}` `` and `</previous-tests>`.
- If `prev` is not given, the prompt is the same as today except for the new sentence. Round 1 has none of these blocks.

**`renderReview(r)`**
- After the rows and before the findings groups, add `### Previous round` when `r.previous?.length`. Include it in the no-findings early return too. One line per record:
  - fixed: `` - ✓ fixed: **T** `` plus `: reason` if a reason is given
  - no longer applies: `` - – no longer applies: **T**: reason ``
  - still open with changed severity: `` - ● still open (S): **T** (was W): reason ``
  - still open with `kept`: `` - ● still open (S): **T** (marked <other> without a reason: kept S) ``
  - still open otherwise: `` - ● still open (S): **T** `` plus `: reason` if a reason is given
  - not followed up: `` - ? not followed up, still open (S): **T** ``

### 2. `src/features/review/index.ts`
- Import `judge` and `type Previous`, and stop importing `rowFindings`.
- Inside the factory, add `previousReview(ticketId: string, round: number): Previous | undefined`. It returns `undefined` when `round === 0`. Otherwise it takes the last item of kind `"review"` from `store.listItems(ticketId)`. If that item's `Number(meta.round) !== round`, it returns `undefined`. If not, it returns `{ findings: array-or-[] of meta.findings, tests: array-or-[] of meta.tests }`.
  - Round 0 is the start of every cycle, so a follow-up by a person starts clean (R10). That is because jobs a person enqueues have empty counters.
- `start`: pass `previousReview(ticket.id, round)` as `reviewPrompt`'s fourth argument. The reviewer stays `ownSession`, with no resume.
- `reviewed`: replace the hand-built `result` and `rowFindings` merge with `const result = judge(spec, out as ReviewOutput, previousReview(ticket.id, round))`. The current item isn't added yet, so the last review is the previous round. Add `tests: result.tests, previous: result.previous` to the item's meta. Everything else, including blocking, the fix prompt and maxRounds, is unchanged.

### 3. `docs/guide/review.md`
Add a short section, "From round to round". It covers: the reviewer gets the previous findings and planned-test rows, each finding is followed up, a severity change needs a reason, a finding with no follow-up stays open (a row-derived one is fixed when its row is met), a dropped planned-test row blocks, a planned test is never a suggestion, and a new cycle starts clean.

### 4. Tests, in `test/features/review/review.test.ts`
- **"rowFindings: a planned test the previous round had and this one left out blocks"**: previous tests `[{id:"e2e: keyboard", status:"missing"}, {id:"unit: x", status:"met"}]`, current tests `[]`. Expect blocking "e2e: keyboard wasn't checked" and "unit: x wasn't checked", both with `row` set. Also extend the existing rowFindings assertions so they expect the `row` ids.
- **"followUp: severity keeps unless a reason is given; silence keeps it open"**: previous findings A (blocking), B (blocking, code issue), C (suggestion), D (blocking), E (blocking), F (blocking, `row: "AC1"`).
  - Follow-ups: A still open as suggestion with reason "" → blocking, `kept: true`. B still open as suggestion with a reason → suggestion. C still open as blocking with a reason → blocking. D fixed → not carried. E no longer applies with a reason → not carried. A follow-up titled "Z" (not previous) → ignored. No entry for F.
  - With rows `[{id:"AC1", status:"met"}]`: F is recorded fixed and not carried. With no rows: F is recorded `not followed up` and carried as blocking.
  - `followUp(prev, undefined, [])`: every finding is `not followed up` with its old severity.
- **"judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once"**:
  - Tests row "T1" missing; new finding `{severity:"suggestion", title:"T1 is missing"}`. Expect exactly one "T1 is missing", and it is blocking.
  - Previous finding "T1 is missing" (blocking, `row:"T1"`), follow-up still open as suggestion with a reason, row still missing: blocking.
  - Previous finding "Q" with no follow-up, reviewer reports "Q" again as new: exactly one "Q" in `findings`.
- **"reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't"**: with `prev`, the prompt contains `<previous-findings>\n1. [blocking] Negatives not handled (math.js)` and `<previous-tests>\n- e2e: keyboard: missing,`. Without `prev`, it doesn't match `/previous-findings|previous-tests/`, and it does match "A test the plan names is never a suggestion".
- **"renderReview: the previous round's follow-ups are shown with reasons and kept severities"**: covers the lines for fixed, no longer applies (with reason), still open (was suggestion), kept, and not followed up, including when there are no findings.
- **"ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round"** (integration, `setup`, maxRounds 2, saved approved spec "AC16: keyboard.").
  - Review 1: criteria AC16 missing, tests `[{id:"e2e: keyboard Tab/Enter on .row-title and the button", status:"missing"}]`, findings `[{blocking "The keyboard e2e test for AC16 is missing"}]`.
  - Review 2 (#67's round 2): AC16 met, `tests: []`, findings `[{suggestion "No keyboard e2e test for AC16"}]`, no `followUps` key.
  - Review 3: AC16 met, test row met, follow-ups marking every previous title fixed.
  - Expect:
    - status `done`
    - `calls[3].resume === undefined`
    - `prompts[3]` contains `<previous-findings>` with "The keyboard e2e test for AC16 is missing" and `<previous-tests>` with the keyboard id
    - `prompts[3]` doesn't contain review 1's `session_id`
    - review 2's meta `blocking >= 2`, and `findings` contains "…button wasn't checked" (blocking) and "The keyboard e2e test for AC16 is missing" (blocking, not followed up)
    - review 2's text contains "? not followed up, still open (blocking): **The keyboard e2e test for AC16 is missing**"
    - `prompts[4]` (the fix) matches /wasn't checked/
    - review meta rounds are `[1,2,3]`
- In the first existing test, add `assert.doesNotMatch(prompts[1], /previous-findings/)` (round 1 is clean).
- Existing tests must still pass unchanged. The AC1 missing-then-met test passes because a row finding whose row is now met counts as fixed.

## Verification
Run `npm run check && npm test`.

| Criterion | Proved by |
|---|---|
| AC1 | rowFindings "previous round … left out" test (keyboard id); #67 replay |
| AC2 | same rowFindings test, "unit: x" was met |
| AC3 | judge test, both cases |
| AC4 | followUp A; renderReview kept line |
| AC5 | followUp B; renderReview "(was …): reason" |
| AC6 | followUp C |
| AC7 | followUp F with no rows; #67 replay (not-followed-up finding carried as blocking) |
| AC8 | followUp with `undefined`; #67 review 2 has no `followUps` and doesn't fail |
| AC9 | followUp D; renderReview fixed line; existing AC1 missing→met test |
| AC10 | followUp E; renderReview no-longer-applies line |
| AC11 | judge test, "Q" once |
| AC12 | reviewPrompt test without `prev`; assertion in the first existing test |
| AC13 | #67 replay: `calls[3].resume` undefined, previous blocks in `prompts[3]` |
| AC14 | #67 replay |
| AC15 | followUp "Z" ignored |

## Risks and open questions
- **Interpretation of R7 for row-derived findings.** A previous finding that came from a criterion or test row, with no follow-up, counts as fixed when this round's row for the same id is `met`. The row is treated as the follow-up. Without this, a forgotten follow-up would block a fixed criterion forever, and the existing "#27" test would fail. Every other silent finding stays open as the spec says.
- **"No longer applies" with a blank reason** counts as not followed up, so the finding stays open. That is the plan's reading of R5's "must give a reason".
- Follow-ups match previous findings by exact title. A reviewer that rewords a title gets "not followed up", and the finding is carried. This is safe, but it can keep a fixed finding open for a round.
- `followUps` is a new required schema field. Older outputs without it are handled as an empty list (AC8).

## Plan check: handed to you

The plan can mostly be built as written. The code it relies on is there and works the way it assumes: `rowFindings`, `reviewPrompt`, `renderReview`, `reviewed`, the `reviewRound` counters, follow-ups that start with empty counters, and the `tsc` and `node --test` scripts. Two things need fixing first. A row-derived finding with no follow-up is treated as fixed when its row is met, which goes against R7 and AC8 (the plan says so under Risks). And no named test covers a new review cycle starting clean (AC12).

- ✓ **AC1**: rowFindings takes a new prevTests argument and adds a blocking '<id> wasn't checked' finding for each previous test id with no exact row this round; `judge` is wired into `reviewed`. Proved by the new rowFindings test using the keyboard id, and by the #67 replay, which checks that review 2's findings include '…button wasn't checked' and that prompts[4] (the fix) matches /wasn't checked/.
- ✓ **AC2**: The same rowFindings test has 'unit: x' with status met in the previous round and expects a blocking 'unit: x wasn't checked'. The check doesn't depend on the previous status.
- ✓ **AC3**: Step 4 of `judge` sets a same-titled finding back to blocking when its row isn't met, and a planned test with a different title still gets its own blocking row finding. The judge test covers both cases: the test reported as a suggestion, and the test followed up as still open, as a suggestion, with a reason.
- ✓ **AC4**: In `followUp`, a still-open finding keeps its old severity when no reason is given and gets kept=true; `renderReview` prints a 'kept' line. Proved by followUp case A and the renderReview test. Only the replay covers the fix request, and only indirectly (see problems).
- ✓ **AC5**: `followUp` accepts a severity change when a reason is given; `renderReview` prints '(was W): reason'. Proved by followUp case B and the renderReview test.
- ✓ **AC6**: Proved by followUp case C: a suggestion followed up as blocking with a reason comes back blocking. The renderReview test shows the reason.
- ✓ **AC7**: `followUp` carries a finding with no follow-up as 'not followed up' with its old severity. Proved by followUp case F with no rows and by the #67 replay, where round 2 has no follow-ups and the earlier finding is carried as blocking.
- ✓ **AC8**: Calling `followUp(prev, undefined, [])` marks every finding not followed up, and the replay's review 2 has no followUps and doesn't fail. However, the plan treats a row-derived round-1 finding as fixed when its row is now met. In the replay, 'AC16 is missing' is dropped this way, which contradicts AC8's 'every round-1 finding is carried' (see problems).
- ✓ **AC9**: Proved by followUp case D (marked fixed, so not carried), the fixed line in the renderReview test, and the existing AC1 missing→met test. If a row-derived finding is marked fixed but its row isn't met, rowFindings recreates the blocking finding.
- ✓ **AC10**: Proved by followUp case E ('no longer applies' with a reason, so not carried) and the 'no longer applies' line in the renderReview test.
- ✓ **AC11**: Step 3 of `judge` drops new findings whose title matches a carried one, and step 4 merges row findings into existing titles. Proved by the judge test, which expects exactly one 'Q'.
- ✗ **AC12**: `previousReview` returns undefined when round is 0, and follow-ups do enqueue with empty counters, so the code is right. But the named checks only cover the ticket's very first review: the reviewPrompt test without prev, and doesNotMatch in the first existing test. No test covers a new cycle after a person follows up on a failed review while earlier review items exist. An implementation that always used the last review item would pass every named test.
- ✓ **AC13**: The reviewer stays `ownSession` and gets the previous round through `reviewPrompt`'s prev blocks. The #67 replay asserts calls[3].resume is undefined, that prompts[3] contains `<previous-findings>` and `<previous-tests>`, and that it doesn't contain review 1's session_id.
- ✓ **AC14**: The #67 replay integration test (maxRounds 2) asserts that round 2 blocks with blocking >= 2 and the 'wasn't checked' finding, and that prompts[4], the fix, includes it.
- ✓ **AC15**: `followUp` ignores entries whose title matches no previous finding. Proved by follow-up 'Z' in the followUp test.

### Problems

- The plan contradicts R7 and AC8 for row-derived findings. If a previous finding came from a criterion or test row and gets no follow-up, the plan records it as 'fixed' and drops it whenever this round's row with the same id is met. R7 says a previous finding with no follow-up counts as still open and is marked 'not followed up'. AC8 says every round-1 finding is carried when the follow-up list is missing. In the plan's own #67 replay, round 1's 'AC16 is missing' is dropped this way. The plan lists this under Risks as its own interpretation, but the spec isn't open on this point (Open questions: None). The reason given is real: the existing 'nothing blocking in prose' test (blocking [1,0], reviewer gives no follow-ups) would fail if R7 were applied literally. Someone should decide this, either by amending the spec or by changing that test, rather than leave it to the build.
- AC12 has no test for a new cycle starting clean after a person follows up on a failed review. The only round-1 checks run on a ticket with no earlier review items, so nothing would catch previousReview reading the last review across cycles.
- AC4's 'the fix request includes it' isn't asserted directly for the kept-severity case. followUp case A only checks the severity, and the replay only checks that prompts[4] matches /wasn't checked/. An assertion that prompts[4] also contains the carried 'The keyboard e2e test for AC16 is missing' would close this gap.
