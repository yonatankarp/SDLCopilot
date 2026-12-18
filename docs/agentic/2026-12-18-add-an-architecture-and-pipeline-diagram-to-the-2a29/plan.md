# Plan: Add an architecture and pipeline diagram to the README

| | |
|---|---|
| Ticket | `t-mxsrf5bp-2a29` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Explain how SDLCopilot works on one screen. Add `docs/architecture.md` with a full Mermaid pipeline diagram and one paragraph for each of the five problems in issue #102. Add a short Mermaid diagram and a link to the README, without adding a `## ` section. Tests guard both files.

**Placement decision (AC4):** the deep dive goes in `docs/architecture.md`. The README keeps its five pinned `## ` sections and its ban on source paths, so the existing README test stays strict. It only gains new assertions. State this decision in the PR description.

The issue has no separate spec, so its acceptance criteria are numbered in order: AC1 flowchart, AC2 one paragraph per problem with design-note links, AC3 renders on GitHub in light and dark mode, AC4 placement, AC5 `npm test` passes.

## Changes

### 1. `docs/architecture.md` (new)
Write this content exactly; only whitespace may change.

````markdown
# How SDLCopilot works

Every ticket goes through the same pipeline. You decide at the gates. The lab, not the agent, runs the checks and looks after the pull request.

## The pipeline

```mermaid
flowchart TD
  intent["Intent: a form or a GitHub issue"]
  spec["Spec: requirements and acceptance criteria"]
  specGate{{"You approve the spec"}}
  plan["Plan, written read-only"]
  planCheck{"Plan check: covers every acceptance criterion?"}
  planGate{{"You approve the plan"}}
  build["Build in the ticket's own worktree"]
  askGate{{"You approve a command that leaves the sandbox"}}
  checks["Checks in the sandbox"]
  review["Review with fresh context"]
  pr["Pull request"]
  ci["CI and review comments"]
  merge["Merge"]

  intent --> spec --> specGate
  specGate -->|approved| plan
  specGate -.->|changes asked| spec
  plan --> planCheck
  planCheck -->|yes| build
  planCheck -->|no| planGate
  planGate -->|approved| build
  planGate -.->|changes asked| plan
  build -.->|needs to leave the sandbox| askGate
  askGate -.->|allowed or denied| build
  build --> checks
  checks -->|pass| review
  checks -.->|failures, bounded fix rounds| build
  review -->|pass| pr
  review -.->|blocking findings| build
  pr --> ci
  ci -->|CI passes| merge
  ci -.->|failed CI or review comments| build

  classDef human fill:#fff3bf,stroke:#9a6700,color:#1f2328,stroke-width:2px
  classDef isolated fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class specGate,planGate,askGate human
  class build,checks isolated
```

Yellow hexagons are where you decide. Dotted arrows are feedback loops: the work goes back to an earlier step. Green steps run in the ticket's worktree, and the checks also run in the sandbox.

## The problems it solves

### Worktree isolation

Without it, an agent edits the checkout you are working in. Its half-finished changes mix with yours, and two tickets running at once overwrite each other. SDLCopilot gives each ticket its own branch (`agent/<title>-<id>`) and its own git worktree under `DATA_DIR` (`~/.sdlcopilot/worktrees/` by default). Every agent run for that ticket works there, so your checkout is never touched, and up to `MAX_PARALLEL` tickets run side by side. The worktree is removed once the pull request is merged or closed. Code: [`src/core/worktree.ts`](../src/core/worktree.ts). Design note: [step 01, foundation](design-notes/steps/01-foundation.md).

### Spec and plan gates

Without them, an agent starts coding from a one-line prompt, and you find out what it understood only when you read the diff. SDLCopilot drafts a spec first: what to build and why, with numbered acceptance criteria. Nothing else happens until you approve it. The agent then writes a plan read-only, and a plan check holds it against every acceptance criterion. If the plan covers them all, the build starts on its own. If not, the plan waits for your approval too. Code: [`src/features/gates/`](../src/features/gates/). Design notes: [step 03c, spec](design-notes/steps/03c-spec.md), [step 02, plan gate](design-notes/steps/02-plan-gate.md), [step 09, autonomy](design-notes/steps/09-autonomy.md).

### Sandboxed verification

Without it, "the tests pass" is the agent's word, and the commands it runs can reach your files and the network. After each build, SDLCopilot runs the plan's check command itself, in Anthropic's sandbox runtime. Writes stay in the worktree plus a private home and temp folder. There is no network unless you list hosts in `VERIFY_ALLOWED_DOMAINS`. Failures go back to the agent for a limited number of fix rounds (`MAX_FIX_ROUNDS`). The agent's own Bash commands run in the same sandbox. A command that needs to leave it asks you first, through the permission gate. Code: [`src/features/checks/sandbox.ts`](../src/features/checks/sandbox.ts). Design notes: [step 03, verify](design-notes/steps/03-verify.md), [step 08, scale](design-notes/steps/08-scale.md).

### Review loop

Without it, the agent that wrote the change also grades it, with every assumption it made still in its context. Once the checks pass, SDLCopilot starts a reviewer with fresh context. The reviewer sees the spec, the plan and the diff, not the build's conversation, and writes `review.md`. Each acceptance criterion and planned test gets a row, and the verdict for each row is decided in code, not left to the model's summary. Blocking findings go back to the build, for at most `MAX_REVIEW_ROUNDS` rounds. Code: [`src/features/review/`](../src/features/review/). Design notes: [step 04, review](design-notes/steps/04-review.md), [step 09, autonomy](design-notes/steps/09-autonomy.md).

### PR babysitting

Without it, an agent opens a pull request and walks away. The branch falls behind its base, CI fails, and review comments wait for someone to pass them on. For a GitHub repo, SDLCopilot opens the pull request once the review passes and checks it every `PR_POLL_MIN` minutes. It keeps the PR up to date with its base branch, sends failed CI runs and your review comments back to the agent, and merges the PR once CI passes. A repo that isn't on GitHub gets a Merge button instead. Code: [`src/features/ship/`](../src/features/ship/). Design notes: [step 05, ship](design-notes/steps/05-ship.md), [step 09, autonomy](design-notes/steps/09-autonomy.md).
````

Mermaid rules, which the tests enforce:
- No `%%{init ...}%%` theme directive. A forced theme breaks GitHub's dark mode.
- Every `classDef` sets `fill:`, `stroke:` and `color:`, so node text has its own contrast in both themes.
- All node labels are quoted.
- No node id is `end`.
- Edge labels use the `-->|label|` and `-.->|label|` forms.

### 2. `README.md`
- After the board screenshot (line 7) and before `## Requirements`, insert this block. It adds no `## ` heading and no source paths:

````markdown
```mermaid
flowchart LR
  intent["Intent"] --> spec["Spec"] --> specGate{{"You approve the spec"}} --> plan["Plan"] --> planCheck{"Plan check"} --> build["Build in its own worktree"] --> checks["Checks in a sandbox"] --> review["Fresh-context review"] --> pr["Pull request"] --> merge["Merge"]
  planCheck -.->|plan misses a criterion| planGate{{"You approve the plan"}} -.-> build
  checks -.->|failures| build
  review -.->|blocking findings| build
  pr -.->|failed CI or review comments| build
  classDef human fill:#fff3bf,stroke:#9a6700,color:#1f2328,stroke-width:2px
  class specGate,planGate human
```

Yellow hexagons are where you decide; dotted arrows send work back to the agent. How each step works, and what it protects you from: [How SDLCopilot works](docs/architecture.md).
````

- In `## Documentation`, add `- [How SDLCopilot works](docs/architecture.md): the pipeline and its safety boundaries` as the first bullet.

### 3. `test/docs/docs.test.ts`
- Add a helper above the tests: `const mermaid = (text: string) => [...text.matchAll(/```mermaid\n([\s\S]*?)\n```/g)].map((m) => m[1]);`
- In the test `README: sections in order, badges, screenshots, no developer content`, leave the pinned `## ` list and the banned strings unchanged, and add:
  - `"docs/architecture.md"` to the array of required links on the last line, so `](docs/architecture.md)` must be present.
  - `const blocks = mermaid(readme); assert.equal(blocks.length, 1);`
  - `assert.ok(readme.indexOf("```mermaid") < readme.indexOf("## Requirements"));`
  - `assertMermaidThemeSafe(blocks[0]);`
- Add a function `assertMermaidThemeSafe(block: string)` that:
  - asserts `!block.includes("%%{init")`;
  - asserts that every line matching `/^\s*classDef /` includes `fill:`, `stroke:` and `color:`;
  - asserts `block.includes("{{")`, so human gates use the hexagon shape;
  - asserts `block.includes("-.->")`, so feedback loops are dotted.
- Add the test `"architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note"`:
  - `const t = read("docs/architecture.md");` and `assert.equal(t.split("\n")[0], "# How SDLCopilot works");`
  - `const blocks = mermaid(t); assert.equal(blocks.length, 1); const d = blocks[0]; assertMermaidThemeSafe(d);`
  - Pipeline stages in order: for `["Intent", "Spec", "You approve the spec", "Plan", "Plan check", "Build in the ticket's own worktree", "Checks in the sandbox", "Review with fresh context", "Pull request", "CI and review comments", "Merge"]`, find each with `d.indexOf(s, last)` and assert it is greater than the previous index. Seed `last = -1` and set `last` to the found index.
  - Assert `d` includes `class specGate,planGate,askGate human` and `ci -.->|failed CI or review comments| build`.
  - Sections: for `["Worktree isolation", "Spec and plan gates", "Sandboxed verification", "Review loop", "PR babysitting"]`, assert `### ${h}` appears in that order. Take each section's text up to the next `\n### ` or the end. Assert it contains `Without it` or `Without them`, and that it matches `/\]\(design-notes\/steps\/[^)]+\.md\)/`.
  - The existing test `relative links in Markdown point at existing files` already checks that the new links resolve. That includes `../src/...` and the design-note paths.

## Verification
- `npm run check && npm test` passes. The existing docs tests (sections pinned, `src/core/` banned in the README, relative links resolve, old name absent) still pass alongside the new assertions.
- AC1: the new architecture test checks the stage order in the diagram, the hexagon human gates with the `human` class, and the dotted feedback edges. The README assertions check the short diagram.
- AC2: the architecture test requires the five `###` sections in order. Each must have a "Without it/them" sentence and a `design-notes/steps/*.md` link. The relative-link test proves the links resolve.
- AC3: `assertMermaidThemeSafe` checks the README and docs diagrams: a fenced `mermaid` block, no forced theme, an explicit text `color:` on every class. Manual check: open the PR's rendered `README.md` and `docs/architecture.md` on GitHub with the appearance set to light, then dark. Both diagrams should render with readable labels.
- AC4: the README test keeps its pinned `## ` list and `src/core/` ban unchanged, and now requires the `](docs/architecture.md)` link. The PR description states that the deep dive lives in `docs/architecture.md`.
- AC5: `npm test`.

## Risks and open questions
- GitHub's Mermaid rendering can't be tested in CI. AC3 still needs one manual look in light and dark mode on the PR.
- The yellow and green fills are fixed colours with dark text. On GitHub's dark background they show as light boxes, which is readable but brighter than the default nodes. The reviewer can accept this or ask for no fills (shape and dotted lines alone).
- Two other tickets (`t-mxn6hlca-8bd9`, `t-mxn6hmec-9fee`) are working on the same issue. Expect overlapping PRs; close the duplicates.

## Task list

1. **Write docs/architecture.md and the README diagram**: Changes 1 and 2: create docs/architecture.md with the full Mermaid pipeline and five problem paragraphs, exactly as given. Insert the short Mermaid diagram and its legend after the board screenshot in README.md. Add the 'How SDLCopilot works' bullet to ## Documentation. (AC1, AC2, AC3, AC4) Check: `node --test test/docs/docs.test.ts`
2. **Guard the diagrams in the docs tests**: Change 3: add the mermaid() helper and assertMermaidThemeSafe() to test/docs/docs.test.ts. Extend the README test with the architecture link, a single mermaid block before ## Requirements, and the theme-safe checks. Add the 'architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note' test. (AC1, AC2, AC3, AC4, AC5) Check: `npm run check && npm test`
