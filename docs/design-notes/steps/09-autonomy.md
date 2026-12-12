# Step 09: autonomy, part 1 (before the build)

The first two real tickets (#26 and #27) took 6 and 7.5 hours. The agents worked for about 10 and 25 minutes of that. The rest was waiting on you:

| Where the time went | #26 | #27 |
|---|---|---|
| The agent working (runs, checks, review) | ~10 min | ~25 min |
| PR open, waiting for your merge | 4h02 | 4h24 |
| Approval cards and questions | 0h18 | 2h10 |
| Fix rounds that couldn't succeed | 1h10 | — |
| Spec and plan gates | 0h21 | 0h40 |

Step 08 removed most approval cards (sandboxed Bash). Step 09 removes the rest of the waiting, so that you make only the decisions only you can make: **what** gets built (the spec), and anything an agent flags as unsure. It ships in three parts. This one is everything before the build:

- **The plan check replaces your plan approval.** After you approve a spec, the plan goes to a fresh reader instead of to you.
- **The build doesn't ask questions.** It decides and says so in the pull request.
- **A build gets 80 turns** (`MAX_TURNS`), not 30. The rename ticket stopped at 30 halfway through, and needed two follow-ups to get going again. The per-run budget (`MAX_BUDGET_USD`, $1) is unchanged, so on a Sonnet build it now usually stops a long run first (the rename's 30 turns cost $0.56).

## The plan check

A plan check is a phase of its own (`plancheck`, in the gates feature), built like the review of step 04:

- **A session of its own** (`ownSession`). The planner's session would share the plan's blind spots, the same reason the reviewer starts fresh.
- **Read-only tools**: Read, Glob, Grep. No AskUserQuestion: its job is to decide for you or to hand the plan to you, not to ask.
- **Structured output** (`PLAN_CHECK_SCHEMA`): one row per acceptance criterion in the spec, `covered` or not and how, plus a list of other problems.

The rule that turns the verdict into an action is code, not the model's opinion:

```ts
const passed = check.criteria.length > 0 && check.criteria.every((c) => c.covered) && !check.problems.length;
```

Passed: the plan is approved (the conversation says the plan check approved it) and the build starts. Anything else (a criterion not covered, a problem, no criteria at all, or no verdict) hands the plan to you as before, with the check's card above it saying why. The check proposes nothing and changes nothing; the worst a wrong "passed" does is what a careless click on "Approve and build" did.

The check holds the plan to the note you approved the spec with, too ("Keep it small"). Two cases still come to you:

- **A ticket without a spec** (you unticked "Spec first"): there's nothing to check the plan against, so the plan is the only thing you agree to.
- **A plan you sent back.** Whether your feedback landed is yours to judge, so the revised plan comes back to you rather than to the check.

`plan.md` in the audit trail says which it was: a "Plan check" section with the verdict, per criterion.

In Kotlin terms, the rule is the `when` over a sealed result you'd write anyway: the LLM fills in a data class, and plain code decides on it. Keeping the decision in code makes it testable (`gates.test.ts` drives both paths with a fake verdict) and makes it impossible for the model to talk its way past "every criterion covered".

## The build decides, and says so

The build's tools no longer include AskUserQuestion (`TOOLS` in `core/permissions.ts`). An approved spec and plan settle what and how; what's left open is a detail. The build prompt tells it to take the choice most consistent with them and to end its summary with a **Decided without you** section.

Ship copies those sections into the pull request (`decisions()` in `ship.ts`), so you review the agent's choices where you review its code. Questions during the spec still come to you: that's where a guess would get built exactly as guessed.

## Still waiting for you

- **A question while planning.** The plan phase still has AskUserQuestion, so a planner that asks parks the ticket in "Needs you".
- **Everything after the pull request opens**: CI failures, conflicts, your review comments, the merge. That's parts b and c.

## Try it yourself

1. Start a ticket with "Spec first" ticked, and approve the spec. Watch the conversation: the plan, then "Plan check: passed" with a ✓ per criterion, then the build, with no click from you.
2. Write a spec with an acceptance criterion the plan can't easily meet (say, "AC3: the page loads in under 10 ms"). Does the plan check hand it to you? What does its card say?
3. Read `planCheckPrompt` in `src/features/gates/prompts.ts`. Which problem would you add to its list, given what went wrong in ticket #27 (the build dropped a required page and its test)?
