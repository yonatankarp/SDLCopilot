# Review: Fix: The e2e test's fake build still asks a question, which a real build can't

| | |
|---|---|
| Ticket | `t-mxludmec-2cc9` |
| Rounds | 1 |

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
