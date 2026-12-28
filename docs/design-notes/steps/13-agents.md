# Step 13: agents behind the lab's own interface

Until now the runner, the rules and most features used the Claude Agent SDK's types: its messages, its tool names, its options. Any change in the SDK reached them all, and no other agent could take a phase. This step puts the lab's own interface in between ([issue #245](https://github.com/yonatankarp/SDLCopilot/issues/245)). Claude's behaviour doesn't change. A second adapter then lets Codex do the review and the security review.

## The interface

`src/core/agent.ts` holds it, in the lab's words:

- **Abilities** say what a phase allows: `read`, `change`, `run`, `question`. The adapter offers its agent's tools for those, and no others.
- **Actions** are what the agent wants to do: read, change a file, run a command, ask you, or `other`. The rules (`core/permissions.ts`, `core/tests.ts`, each feature's `decide`) judge the action, never a tool name.
- **Rulings** are the lab's answer: allow, or deny with a reason. Asking you is the lab's business; the agent only waits.
- **Events** are what happened: text, an action, its result, and the run's result with its answer, its stop reason and its own cost.

`other` always asks, and is denied on auto-approve. An adapter that meets a tool it doesn't know can't let it through by accident.

## What an adapter promises

An adapter lists what it can be held to (`CAPABILITIES`): ask before each change and command, stay read-only, run commands in the lab's sandbox, ask you questions, answer in a set format, go on with an earlier session. Each phase's needs follow from its abilities, its schema and whether it has a session of its own (`lacks`). When something is missing the run fails before it starts and says what. The lab never runs a phase with less protection because an agent can't offer it.

## The second adapter: Codex over ACP

`src/agents/acp/` speaks the [Agent Client Protocol](https://agentclientprotocol.com); `src/agents/codex/` adds what is Codex's own (how it starts, its models' prices, how to sign in). `AGENT_<PHASE>` chooses the agent, checked on save and again when a run starts (`agentFor`).

We tried it before building it, and what we saw decided the design:

- **An ACP agent may ask before it acts, but doesn't have to.** With your own `~/.codex`, a plugin's tool ran code without asking. So the process runs whole in a sandbox that can't write the worktree (`jail.ts`), with a Codex home of its own, and the adapter doesn't claim it can `ask`. That leaves the phases that only read.
- **A sandbox process per run.** The lab's shared sandbox has one list of hosts, and changing it waits for every running check.
- **It never runs in the worktree.** Codex reads `AGENTS.md` and settings from the folder it starts in, and those are part of the change under review. It gets an empty folder, and reads the repository through the lab's MCP server (`tools.ts`), which runs inside the same sandbox.
- **A refused edit ends Codex's whole turn.** The adapter then tells it why in the same session and lets it go on, at most three times.
- **Tokens per call come without a split.** During a turn the only number is a call's total, so what the call before had is priced as cached and the rest as new input. The turn's own count replaces that at its end.
- **Typed answers are a tool.** ACP has none, so the agent calls `submit_result`, checked against the phase's schema.
- **The agent isn't trusted, though it is jailed.** It can write to its run's folder, so the lab checks the answer there again and follows no link. It can leave processes behind that hold its output open, so the lab waits for its process to exit, not for its output to end, and the jail stops what is left. The jail also stops by itself when the lab is gone. On macOS it finds what is left by looking once a second, so a process that leaves its parent in between can be missed: it stays in the sandbox, but runs on.

Not built: resuming a session. Only phases with a session of their own run on it, so nothing resumes; the shared tests check it for adapters that promise it.

## Whose session it is

A ticket records which agent its session belongs to (`session_agent`; every older session is Claude's). Only that agent can go on in it. Another one starts a session of its own, from a written handoff: the request, the latest spec and plan, your decisions since, and the last thing an agent said on the ticket.

## Cost

An adapter reports each run's own cost. Claude's SDK reports the session's total, so its adapter takes off what the session had cost before.

## What still has Claude's names

The stored record: an item's `tool` and `input` are the agent's own words, and a question is stored as `AskUserQuestion`, because existing tickets, the page and the audit trail read them so. The loop breaker reads that record too, so it knows Claude's Bash, Edit and Write. Rules never judge these fields.

## Tests

The tests' fakes still play the SDK's `query`, now behind the real Claude adapter, so the whole suite checks the adapter as well. `test/agents/contract.ts` is what every adapter owes the lab; it runs against Claude's adapter, the ACP adapter (over a scripted agent in a process of its own) and a fake agent. `test/core/sandbox.test.ts` runs a program in Codex's real sandbox and has it try to get out, and kills the lab to see the agent end. The one ticket on the real SDK is in the e2e tests.
