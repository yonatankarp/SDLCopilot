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
  security["Security review, when the change is security-relevant"]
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
  review -->|pass| security
  review -.->|blocking findings| build
  security -->|pass or not needed| pr
  security -.->|blocking findings| build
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

Without it, "the tests pass" is the agent's word, and the commands it runs can reach your files and the network. After each build, SDLCopilot runs the plan's check command itself, in Anthropic's sandbox runtime. Writes stay in the worktree plus a private home and temp folder. There is no network unless you list hosts in `VERIFY_ALLOWED_DOMAINS`. Failures go back to the agent for a limited number of fix rounds (`MAX_FIX_ROUNDS`). The agent's own Bash commands run in the same sandbox. On macOS they can `git add` and `git commit` on the ticket's branch there (Linux's sandbox can't grant a single branch's ref, so there a commit still asks): the worktree's own git dir, new objects and that one branch's ref are writable. The repo's `.git/config`, hooks, other branches and existing history stay read-only, because whoever writes those chooses what git runs. A command that needs to leave the sandbox asks you first, through the permission gate. Code: [`src/core/sandbox.ts`](../src/core/sandbox.ts) (the runtime and its policies, shared by the checks, the visual capture and the agent's Bash) and [`src/features/checks/sandbox.ts`](../src/features/checks/sandbox.ts) (the checks' own home and output reading). Design notes: [step 03, verify](design-notes/steps/03-verify.md), [step 08, scale](design-notes/steps/08-scale.md).

### Review loop

Without it, the agent that wrote the change also grades it, with every assumption it made still in its context. Once the checks pass, SDLCopilot starts a reviewer with fresh context. The reviewer sees the spec, the plan and the diff, not the build's conversation, and writes `review.md`. Each acceptance criterion and planned test gets a row, and the verdict for each row is decided in code, not left to the model's summary. Blocking findings go back to the build, for at most `MAX_REVIEW_ROUNDS` rounds. When the change is security-relevant (it matches one of `SECURITY_PATTERNS`, or the reviewer says so), a second reviewer, in its own session, reads it for security problems only. It can read code but run nothing. Its blocking findings go back to the build too, for at most `MAX_SECURITY_ROUNDS` rounds. With no verdict, nothing ships. Code: [`src/features/review/`](../src/features/review/), [`src/features/security/`](../src/features/security/). Design notes: [step 04, review](design-notes/steps/04-review.md), [step 09, autonomy](design-notes/steps/09-autonomy.md).

### PR babysitting

Without it, an agent opens a pull request and walks away. The branch falls behind its base, CI fails, and review comments wait for someone to pass them on. For a GitHub repo, SDLCopilot opens the pull request once the review passes and checks it every `PR_POLL_MIN` minutes. It keeps the PR up to date with its base branch, sends failed CI runs and your review comments back to the agent, and merges the PR once CI passes. A repo that isn't on GitHub gets a Merge button instead. Code: [`src/features/ship/`](../src/features/ship/). Design notes: [step 05, ship](design-notes/steps/05-ship.md), [step 09, autonomy](design-notes/steps/09-autonomy.md).
