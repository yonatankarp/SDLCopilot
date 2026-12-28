# Step 13: agents behind the lab's own interface

Until now the runner, the rules and most features used the Claude Agent SDK's types: its messages, its tool names, its options. Any change in the SDK reached them all, and no other agent could take a phase. This step puts the lab's own interface in between ([issue #245](https://github.com/yonatankarp/SDLCopilot/issues/245)). Claude is the only agent so far, and nothing it does changes.

## The interface

`src/core/agent.ts` holds it, in the lab's words:

- **Abilities** say what a phase allows: `read`, `change`, `run`, `question`. The adapter offers its agent's tools for those, and no others.
- **Actions** are what the agent wants to do: read, change a file, run a command, ask you, or `other`. The rules (`core/permissions.ts`, `core/tests.ts`, each feature's `decide`) judge the action, never a tool name.
- **Rulings** are the lab's answer: allow, or deny with a reason. Asking you is the lab's business; the agent only waits.
- **Events** are what happened: text, an action, its result, and the run's result with its answer, its stop reason and its own cost.

`other` always asks, and is denied on auto-approve. An adapter that meets a tool it doesn't know can't let it through by accident.

## What an adapter promises

An adapter lists what it can be held to (`CAPABILITIES`): ask before each change and command, stay read-only, run commands in the lab's sandbox, ask you questions, answer in a set format, go on with an earlier session. Each phase's needs follow from its abilities, its schema and whether it has a session of its own (`lacks`). When something is missing the run fails before it starts and says what. The lab never runs a phase with less protection because an agent can't offer it.

## Whose session it is

A ticket records which agent its session belongs to (`session_agent`; every older session is Claude's). Only that agent can go on in it. Another one starts a session of its own, from a written handoff: the request, the latest spec and plan, your decisions since, and the last thing an agent said on the ticket.

## Cost

An adapter reports each run's own cost. Claude's SDK reports the session's total, so its adapter takes off what the session had cost before.

## What still has Claude's names

The stored record: an item's `tool` and `input` are the agent's own words, and a question is stored as `AskUserQuestion`, because existing tickets, the page and the audit trail read them so. The loop breaker reads that record too, so it knows Claude's Bash, Edit and Write. Rules never judge these fields.

## Tests

The tests' fakes still play the SDK's `query`, now behind the real Claude adapter, so the whole suite checks the adapter as well. `test/agents/contract.ts` is what every adapter owes the lab; it runs against Claude's adapter and a fake agent. The one ticket on the real SDK is in the e2e tests.
