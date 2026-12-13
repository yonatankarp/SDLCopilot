# Review: Fix: The e2e test's fake build still asks a question, which a real build can't

| | |
|---|---|
| Ticket | `t-mxludmec-2cc9` |
| Rounds | 2 |

## Round 1: passed

2026-12-13 13:08:59 UTC · strong (high), opus

The change does what the spec and plan ask. For an "[asks]" ticket, the fake spec phase now asks the two questions and quotes the answers and the "[asks]" keyword in its spec. A new branch keyed on "problems" stops the plan check from falling through into the build. The fake build now only asks to run `touch built.txt`. The old lab test was replaced by a spec-first test that follows the plan's steps 1–7 exactly. There are no blocking issues; the only finding is that the doc comment now sits above the wrong declaration.

### Acceptance criteria

- ✓ **AC1**: lab.spec.ts new test, lines 87–100: viewport 1280×420, "Spec first" left checked, intent "[asks] add() subtracts."; checks that the last item contains "Which operator?", the "+" radio is in view, "1 of 2 ·" is visible and the math.js checkbox is hidden. serve.ts spec branch asks AskUserQuestion with QUESTIONS when the text contains "[asks]".
- ✓ **AC2**: lab.spec.ts lines 101–107: checks "+", expects "2 of 2 ·", checks math.js and README.md, clicks Send answers, expects "→ +" and "→ math.js, README.md" in #items.
- ✓ **AC3**: serve.ts spec branch reads updatedInput.answers, which runner.ts `answer()` keys by question text, and writes "Operator: …" and "Files: …" into the spec. lab.spec.ts lines 110–112 check both in .item.spec.decision.
- ✓ **AC4**: lab.spec.ts lines 114–121: Approve and plan, Approve and build, then .item.request.decision contains "touch built.txt", the last item has the request/decision class, Approve is in view, and there is exactly one "Which operator?" request. serve.ts keeps "[asks]" in the spec so the build asks for Bash, and the new `"problems" in props` branch stops the plan check from asking.
- ✓ **AC5**: lab.spec.ts lines 122–124: approve, then "PR open" within 20_000 ms, and the "Which operator?" request count is still 1. serve.ts build branch no longer calls AskUserQuestion or writes answer.json.
- ✓ **AC6**: screenshots.spec.ts:55–57 (unchanged) creates an "[asks]" ticket with specFirst=false and waits for .item.request.decision. The intent contains "[asks]" and the only ask left in the serve.ts build is Bash, so a command request appears and no question.
- ✓ **AC7**: serve.ts: without "[asks]", the spec branch yields the same long spec, and the build skips the ask block. The plan check now returns result(undefined), which gates/index.ts:74 treats as "no verdict", the same visible outcome as before. The other lab tests are unchanged.
- ✓ **AC8**: No changes to real-sdk.spec.ts or screenshots.spec.ts, and the real-SDK flow is untouched. The e2e runs need a browser, so the plan leaves them to CI or a local run. The code paths above are consistent with them passing.

### Planned tests

- ✓ **lab.spec.ts: "the agent's requests: the spec asks questions, the build asks to run a command" (replaces "the agent's requests: approve a command, answer a question, and the build goes on")**: test/e2e/lab.spec.ts:86–125. The old test was removed, and the new one follows plan steps 1–7 exactly: Spec first left checked, spec questions, answers, "Operator: +" / "Files: math.js, README.md" in the spec, approve the plan and build, the command request is last with Approve in view, exactly one "Which operator?" request before and after PR open.

### Suggestions

- **The doc comment for `query` now sits above `QUESTIONS`** (`test/e2e/serve.ts`): `QUESTIONS` was added between the JSDoc block ("The agent: answers each phase by its output schema…") and `const query`. Editors and tooling therefore attach that comment to `QUESTIONS`. The plan said to put `QUESTIONS` above `query`, with the doc comment staying on `query`. Moving the constant above the comment block fixes it.

## Round 1: passed

2026-12-13 13:14:01 UTC · strong (high), opus

The change does what the spec asks. For "[asks]" tickets, the fake spec phase now asks the two questions and quotes the answers (and the "[asks]" keyword). The fake build only asks for the `touch built.txt` command. A new branch keeps the plan check returning no verdict. The replaced lab test covers the whole spec-first flow. The test edits that depart from the plan were needed: the spec wrongly assumed the screenshot run unchecks "Spec first", and the "deny and decline" test relied on the build asking a question. Neither deviation is explained, so I've raised them as suggestions.

### Acceptance criteria

- ✓ **AC1**: lab.spec.ts, test "the agent's requests: the spec asks questions…": viewport 1280×420, "Spec first" left checked. It expects `#now-body` to contain "Which operator?", the "+" radio to be in the viewport, "1 of 2 ·" to be visible and the "math.js" checkbox to be hidden. On the fake side, serve.ts's spec branch calls `ask("AskUserQuestion", { questions: QUESTIONS })`.
- ✓ **AC2**: Same test: checks "+", then expects "2 of 2 ·". Checks math.js and README.md, clicks Send answers, and expects `#items` on History to contain "→ +" and "→ math.js, README.md".
- ✓ **AC3**: serve.ts quotes `answers["Which operator?"]` and `answers["Which files?"]` from `updatedInput.answers` as "Operator:" and "Files:". The test expects `#now-body` to contain "Operator: +" and "Files: math.js, README.md".
- ✓ **AC4**: After Approve and plan and Approve and build, the test expects `#now-body .request` to contain "touch built.txt", `#now-body` not to contain "Which operator?", and Approve to be in the viewport. At the end, History has exactly one `.request` with "Which operator?". The fake build only asks for Bash; the AskUserQuestion call and the answer.json write are removed.
- ✓ **AC5**: The test clicks Approve, expects the card to show "PR open" within 20_000 ms, then checks History for exactly one "Which operator?" request. A question during the build would block the run, so "PR open" would never come.
- ✓ **AC6**: lab.spec.ts, test "a tool request is denied on Now, and the build goes on": an "[asks]" ticket with "Spec first" unchecked, then Approve and build, then a `#now-body .request` with "touch built.txt", then Deny, then PR open, with `#items .request` count 1 (no question). The screenshot run's ticket turned out to be spec-first, so it no longer checks this.
- ✓ **AC7**: serve.ts keeps the long spec, the plan, the review and the build writing math.js unchanged when there is no "[asks]". The new plan-check branch (`"problems" in props`, which only the plan-check schema has, per gates/prompts.ts:172-178) returns no verdict as before. The unchanged lab tests (Blank spec-first, Send back, Cancel…) still check this.
- ✓ **AC8**: From reading the code: the lab tests and the screenshot run are updated for the new flow, `real-sdk.spec.ts` is unchanged, and the real-SDK flow isn't touched. The sandboxed check couldn't run e2e, so whether it passes in CI isn't confirmed here.

### Planned tests

- ✓ **lab.spec.ts: "the agent's requests: the spec asks questions, the build asks to run a command" (replaces "approve a command, answer a question, and the build goes on")**: test/e2e/lab.spec.ts lines 110-151. It follows plan steps 1-7: spec-first "[asks]" ticket in a 1280×420 window, questions one at a time, answers in the conversation and in the spec, approve spec and plan, the build's command request with Approve in view, PR open, one question item. Selectors are adapted to the Now/History tabs.

### Suggestions

- **Screenshot run changed even though the plan said it would stay as it is** (`test/e2e/screenshots.spec.ts`): The plan said `screenshots.spec.ts` would not change, based on spec R5/AC6, which assume the screenshot run's "[asks]" ticket has "Spec first" unchecked. It doesn't: the ticket is created with the default (spec first) and waits for "Approve and plan". Without this edit, the run would stop at the spec's question. So the edit is needed and correct: it answers the questions in the spec and takes now-question.png there, before the spec review. Nothing records the deviation, though, and the screenshot run no longer checks AC6. AC6 is now checked only by the lab's deny test. A note in the plan or the change description would make this clear.
- **The deny test no longer covers declining a question** (`test/e2e/lab.spec.ts`): The plan said there would be no other test changes. But "a tool request is denied and a question declined" relied on the build asking a question, so it had to change. It now checks Deny → PR open and exactly one request, which is a good check for AC6 and R8. Its old Decline check has nothing to test now that the build asks no question, and the spec lists unanswered questions as a non-goal. Still, the Decline button has no e2e coverage anywhere now. A cheap follow-up would be to decline the spec's question in a separate test. The title variable `unique("Deny and decline")` is also out of date now.
- **"Last conversation item" is checked on the Now tab, not as `#items > .item` last** (`test/e2e/lab.spec.ts`): The plan's selectors (`#items > .item` last, `.item.spec.decision`) would look inside the hidden History tab, because the drawer opens on Now. The test instead checks `#now-body` for the question, the spec's "Operator: +" / "Files: math.js, README.md", and the `.request`, and it checks the "→" answers on History. This fits how the current UI works, and the earlier version of this test did the same. Still, nothing literally asserts "last item" for AC1 or AC4. If Now can show more than one item, a `#now-body > .item` last check would make it explicit.
