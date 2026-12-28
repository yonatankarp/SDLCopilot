# Design notes: how SDLCopilot was built

SDLCopilot was previously called **Agentic SDLC Lab** and was built one step at a time as a learning reference; these write-ups keep that history, so the old name appears in them.

Each step has a write-up explaining what was built, why, and what was deliberately left out.

## Roadmap

| Step | Pipeline stage | Concept | Status |
|---|---|---|---|
| [01](steps/01-foundation.md) | Implement | One agent runs safely: worktree isolation, permission gate, streaming, persistence, crash recovery | ✅ |
| [02](steps/02-plan-gate.md) | Plan | Agent drafts a plan read-only, a human approves it before any code is written | ✅ |
| [02b](steps/02b-api-token.md) | Harden | The API needs a token, so an agent's `curl localhost` can't drive the board | ✅ |
| [03](steps/03-verify.md) | Verify | The planner proposes a check command you approve; the server runs it in a sandbox after each build, and the agent fixes failures (bounded) | ✅ |
| [03b](steps/03b-artifacts.md) | Audit | Each ticket's intent, plan, checks and approvals are committed to its branch, written by the server | ✅ |
| [03c](steps/03c-spec.md) | Spec | Before the plan (how), the agent drafts the requirements (what and why) with you; you approve them, then it plans against their acceptance criteria | ✅ |
| [03d](steps/03d-intent-template.md) | Intent | New tickets start from a form, like a GitHub issue: Feature (the playbook's intent sections) or Bug, in GitHub's issue-form YAML; a repo can commit its own | ✅ |
| [03e](steps/03e-phase-models.md) | Hand-off | A tier and effort per phase (strong, balanced, fast; one table maps tiers to models): a strong model decides (spec, plan), a cheaper one builds in a new session from the approved documents alone; the last fix round escalates | ✅ |
| [04](steps/04-review.md) | Review | After the checks pass, a reviewer agent with fresh context checks the diff against the spec and plan and writes `review.md`; blocking findings go back to the build (bounded). Fix runs may not edit tests without asking | ✅ |
| [04b](steps/04b-repos.md) | Repos | Pick the repository per ticket in the UI: git repos found under `REPO_ROOTS`, or a GitHub repo cloned on request; `TARGET_REPO` is optional | ✅ |
| [05](steps/05-ship.md) | Ship | A diff view; once the review passes, a GitHub repo gets a pull request on its own, any other repo a local merge on your button; a merged or closed PR removes the worktree | ✅ |
| [06](steps/06-observe.md) | Observe | A Debug tab per ticket (each agent run's tokens, cost and time; the status timeline; every tool call with its result and how it was allowed; commands and skills), and Markdown in the conversation | ✅ |
| [06c](steps/06c-slices.md) | Feature slices | No behaviour change: each feature owns its files (routes, flow, UI modules, CSS), so a new feature stops touching the same five files | ✅ |
| [06d](steps/06d-new-ticket-dialog.md) | New-ticket dialog | The page is the board; tickets are created in a dialog the New ticket button opens | ✅ |
| [06e](steps/06e-design.md) | Design pass | Apple-HIG styling; status pills and progress on cards; the decision pinned in the drawer; design tokens | ✅ |
| [06f](steps/06f-features.md) | Features plug in | No behaviour change: the core never names a feature; phases, statuses, permission rules, columns and hooks come from `src/features/*` | ✅ |
| [06b](steps/06b-evals.md) | Evals | `npm run eval`: the build runs on small tasks with tests it never sees, per model; pass rate, cost, turns and time. Unattended, so the agent's Bash runs in the SDK's sandbox | ✅ |
| [07](steps/07-context.md) | Context | Every session gets the repo's CLAUDE.md (with its @imports) and its skills, read at the commit the ticket started from, without the repo's settings; a skill can't grant tools that skip your approval | ✅ |
| [07b](steps/07b-issues.md) | Issue tracker | For a repo on GitHub, the new-ticket dialog starts a ticket from an open issue: its body and the comments of people with write access, read by the server with gh. The lab comments on the issue and the PR closes it | ✅ |
| [08](steps/08-scale.md) | Scale | Up to 3 tickets at once (`MAX_PARALLEL`); the agent's Bash runs in the step 03 sandbox without asking (leaving it still asks); the board has a swimlane per repo | ✅ |
| [09](steps/09-autonomy.md) | Autonomy | You approve the spec; a plan check approves the plan or hands it to you; the build decides details and lists them in the PR; fix rounds that change nothing stop; safe network commands run unasked; the page notifies you; the lab keeps its PR up to date, sends failed CI and review comments to the agent, and merges it once CI passes; the review checks every acceptance criterion and planned test, row by row | ✅ |
| [10](steps/10-design-critique.md) | Design critique | A written critique against HIG and a no-slop list; the board groups by who acts: Needs you (incl. Ready to merge), In review, Done (merged only); cards say who acts next | ✅ |
| [11](steps/11-ui-redesign.md) | UI redesign | Shared rules for the redesign: every screen answers what needs me, what do I decide, is the rest moving; internals on request only; remove before adding. Screens are built in #67–#70 | ✅ rules |
| [12](steps/12-tests-first.md) | Tests first | A test step writes the tests the plan names before the build; the lab proves in code that each fails on the code before it, commits them, protects them during the build and runs them again after the checks pass; the record goes to `verification.md` and the reviewer | ✅ |
| [13](steps/13-agents.md) | Agents | The lab asks for work in its own words, and an agent is an adapter behind them that says what it can promise: a phase that needs more doesn't run on it. Claude does everything by default; Codex can do the reviews, whole in a sandbox | ✅ |

The roadmap follows Anthropic's [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) where it fits a single-user tool: intent → spec → plan → build → verify → review → ship, each stage leaving a committed artifact the next one reads. Production monitoring is out of scope.

## Lessons

The lessons walk through the code line by line, with Kotlin comparisons:

- [Lesson 3: how `agent.ts` drives the agent](lessons/03-agent-loop.md) (the SDK message stream, the queue, waiting for approvals)
