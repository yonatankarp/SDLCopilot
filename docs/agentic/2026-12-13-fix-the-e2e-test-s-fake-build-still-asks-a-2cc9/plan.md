# Plan: Fix: The e2e test's fake build still asks a question, which a real build can't

| | |
|---|---|
| Ticket | `t-mxludmec-2cc9` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Make the lab's fake agent ask its two questions in the spec phase instead of the build. The build of an "[asks]" ticket then only asks to run `touch built.txt` outside the sandbox. Replace the lab e2e test so one spec-first "[asks]" ticket answers the questions in the spec, sees the answers in the spec, approves the command in the build and reaches "PR open".

## Changes

### 1. `test/e2e/serve.ts` (the fake `query`)

**a. Doc comment above `query`.** Replace the "[asks]" sentence with: `"[asks]" makes the spec ask two questions (and quote the answers, and the keyword, so the build sees it) and the build ask to run a command outside the sandbox;`. Keep the parts about "[also]" and "Shorter, please".

**b. Move `ask` to the top of the generator body.** Right after `const props = ...`, declare `const ask = (tool: string, input: Record<string, unknown>) => options.canUseTool!(tool, input, { signal: options.abortController!.signal } as never);`. Delete the declaration that is in the `else` branch now.

**c. Add a module-level constant `QUESTIONS`, above `query`.** It holds the exact array the build passes today:
- `{ question: "Which operator?", header: "Operator", multiSelect: false, options: [{ label: "+", description: "add" }, { label: "-", description: "subtract" }] }`
- `{ question: "Which files?", header: "Files", multiSelect: true, options: [{ label: "math.js", description: "" }, { label: "README.md", description: "" }, { label: "package.json", description: "" }] }`

**d. Spec branch (`"spec" in props`), in this order:**
1. If `text.includes("Shorter, please")`, yield the revised spec exactly as today.
2. Else if `text.includes("[asks]")`:
   - `const answer = await ask("AskUserQuestion", { questions: QUESTIONS });`
   - `const answers = ((answer?.behavior === "allow" ? answer.updatedInput?.answers : undefined) ?? {}) as Record<string, string>;`
   - Yield `result({ spec: ... })` with this text: `## Problem\nadd() subtracts. [asks]\n\n## Answers\nOperator: ${answers["Which operator?"] ?? "(none)"}\n\nFiles: ${answers["Which files?"] ?? "(none)"}\n\n## Acceptance criteria\nAC1: add(2, 3) is 5.`
   - The literal "[asks]" must stay in the spec. A spec-first build prompt holds only the approved spec and plan, not the request, so this is how the build knows to ask for its command.
   - The answers use the wording "Operator:" / "Files:", not "→". That keeps the test's "→ +" check on the conversation from matching the spec card.
3. Else, yield the long spec exactly as today.

**e. New plan-check branch.** Put it after the `"findings" in props` branch and before the final `else`: `else if ("problems" in props) yield result(undefined) as never;`.
- Only the plan check's schema has `problems`.
- Today the plan check falls through into the build branch by accident. It writes math.js and returns no verdict, so the plan waits with "The plan check returned no verdict…" and the tests click "Approve and build".
- This branch keeps that outcome (R6). It also stops the plan check, whose prompt now holds a spec with "[asks]", from asking for the build's command.
- Add the comment: `// The plan check: no verdict, so the plan waits for you (the tests approve it).`

**f. Build branch (final `else`):**
- Inside `if (text.includes("[asks]"))`, keep only the Bash ask and the `built.txt` write.
- Delete the `AskUserQuestion` call and the `answer.json` write.
- Keep the comment about the sandbox.
- Leave the "[also]" and math.js lines unchanged.

### 2. `test/e2e/lab.spec.ts`

Replace the test "the agent's requests: approve a command, answer a question, and the build goes on" with **`test("the agent's requests: the spec asks questions, the build asks to run a command", ...)`**. Steps:
1. `page.setViewportSize({ width: 1280, height: 420 })`. Set `title = unique("Fix add, asking first")`. Open the dialog, click "Blank", fill Title, and fill Intent with `"[asks] add() subtracts."`. Leave "Spec first" checked (do **not** uncheck it). Click "Create ticket".
2. Spec questions (AC1):
   - `expect(page.locator("#items > .item").last()).toContainText("Which operator?")`
   - `expect(page.getByRole("radio", { name: "+" })).toBeInViewport()`
   - `expect(page.getByText("1 of 2 ·")).toBeVisible()`
   - `expect(page.getByRole("checkbox", { name: "math.js" })).toBeHidden()`
3. Answer the questions (AC2):
   - Check radio "+", then expect `"2 of 2 ·"` to be visible.
   - Check the "math.js" and "README.md" checkboxes, then click "Send answers".
   - `expect(page.locator("#items")).toContainText("→ +")` and `toContainText("→ math.js, README.md")`.
4. Answers in the spec (AC3): `const spec = page.locator(".item.spec.decision")`. Expect `spec` toContainText `"Operator: +"` and toContainText `"Files: math.js, README.md"`.
5. Click "Approve and plan", then "Approve and build". The plan check returns no verdict, so the plan waits for you as in the first lab test.
6. The build's command request (AC4):
   - `expect(page.locator(".item.request.decision")).toContainText("touch built.txt")`
   - `expect(page.locator("#items > .item").last()).toHaveClass(/request decision|decision request|request.*decision/)`
   - `expect(page.getByRole("button", { name: "Approve", exact: true })).toBeInViewport()`
   - `expect(page.locator(".item.request", { hasText: "Which operator?" })).toHaveCount(1)`: only the spec's question, none from the build.
7. Approve and finish (AC5):
   - Click `getByRole("button", { name: "Approve", exact: true })`.
   - `expect(card(page, title)).toContainText("PR open", { timeout: 20_000 })`.
   - Again `expect(page.locator(".item.request", { hasText: "Which operator?" })).toHaveCount(1)`.

No other test changes. `screenshots.spec.ts` and `real-sdk.spec.ts` stay as they are (R9).

## Verification
- `npx tsc && npm test`: type-checks `serve.ts` and `lab.spec.ts` (tsconfig includes `test`) and runs the unit tests. This is the automatic `checkCommand`.
- `npm run e2e`: runs the lab and real-SDK projects. It needs Chromium (`npx playwright install chromium`), so it runs in CI's e2e job or locally, not in the sandboxed check.
- `npm run screenshots`: the screenshot run.

How each criterion is proved:
- **AC1:** new lab test, step 2.
- **AC2:** new lab test, step 3.
- **AC3:** new lab test, step 4 (the fake spec quotes the answers it received through `updatedInput.answers`).
- **AC4:** new lab test, step 6 (the command request is last and Approve is in view; exactly one "Which operator?" request).
- **AC5:** new lab test, step 7 (PR open; still one question item). If the build asked a question, the run would block and PR open would never come.
- **AC6:** `npm run screenshots`. Its "[asks]" ticket with "Spec first" unchecked waits for `.item.request.decision` after "Approve and build". The fake build's only ask is now the Bash command, as shown in the change to `serve.ts` (1f).
- **AC7:** the unchanged lab tests ("Blank, spec first…", "Request changes…", "Cancel…", "keyboard only…") still pass. Their intents have no "[asks]", so the fake asks nothing.
- **AC8:** `npm run e2e` (lab + real-sdk) and `npm run screenshots` both pass.

## Risks and open questions
- AC3 assumes the multi-select answer reaches the agent as the string `"math.js, README.md"`, the same string the conversation shows after "→ ". If the UI sends it in a different form, the builder should change only the step-4 assertion to the actual string. The fake must keep echoing what it got unchanged.
- The new plan-check branch (1e) slightly changes a fake side effect: the plan check no longer writes math.js. The visible outcome stays the same ("no verdict", the plan waits), and the build still writes math.js.
- The automatic check can't run Playwright (no browser in the sandbox, empty HOME), so it covers only types and unit tests. The behavior is proved by `npm run e2e` and `npm run screenshots` in CI or locally.

## Plan check: passed, approved without you

The plan can be built as is. The changes to the fake agent match how the runner, the plan check and the page actually work, and every criterion has an e2e check. AC6 is covered only together with the AC5 check, because both kinds of ticket use the same fake build code.

- ✓ **AC1**: Step 1d makes the spec branch ask QUESTIONS for '[asks]'. New lab test step 2 checks: the last item contains 'Which operator?', the '+' radio is in view, '1 of 2 ·' is visible and the 'math.js' checkbox is hidden. The page shows one question at a time, so these checks fit how it works.
- ✓ **AC2**: Lab test step 3 checks '+', expects '2 of 2 ·', checks math.js and README.md, clicks 'Send answers', and expects '→ +' and '→ math.js, README.md'. These match the answered-question text built in requests.js.
- ✓ **AC3**: In step 1d the spec quotes updatedInput.answers. The runner keys them by question text and the page joins a multiple choice with ', '. Lab test step 4 expects 'Operator: +' and 'Files: math.js, README.md' in .item.spec.decision.
- ✓ **AC4**: Step 1d keeps '[asks]' in the spec, so the build (whose prompt holds the spec) asks for Bash. Step 1e stops the plan check from asking. Lab test step 6 checks that 'touch built.txt' is the last item, Approve is in view, and there is exactly one 'Which operator?' request. Answered questions lose the 'decision' class, so the locator matches only the command request.
- ✓ **AC5**: Step 1f removes the build's AskUserQuestion. Lab test step 7 approves, expects 'PR open' within 20 s, and checks again that there is one question item. With the old fake, the build would stop at its question and never reach PR open.
- ✓ **AC6**: Step 1f leaves the build asking only for Bash, and the build's prompt holds the request with '[asks]'. `npm run screenshots` waits for .item.request.decision after 'Approve and build'. The 'no question' part is proved by the lab test's AC5 check, since both ticket types use the same build branch.
- ✓ **AC7**: Without '[asks]' the spec and build branches don't change. The new plan-check branch keeps the 'no verdict' outcome. The existing lab tests (Blank spec first, Request changes, Cancel, keyboard only, Bug form) keep checking this.
- ✓ **AC8**: Verification runs `npm run e2e` (lab and real-SDK) and `npm run screenshots`. real-sdk.spec.ts and screenshots.spec.ts don't change, and the real-SDK mode uses sdkQuery, not the fake query.
