# Developing SDLCopilot

## Layout

```
src/server.ts       starts the lab: the real agent, your gh login, settings from the environment and flags
src/app.ts          the composition root: settings, every feature in the order they run, the routes
src/core/           runs tickets and knows no feature: runner (queue, agent session, cost, requests, cancel), the
                    agent contract (agent.ts), the feature contract, the core's statuses, store, models, permissions, web routes
src/agents/         one adapter per agent: claude/ (Claude Code, through its SDK)
src/features/       one folder per feature, each with its phases, statuses, routes, columns and hooks:
                    context (the repo's CLAUDE.md and skills), gates (spec, plan, plan check), tasks (item-by-item
                    builds), checks (sandbox), visual (before/after screenshots), review, security (the security
                    review), artifacts (audit trail), ship, retro (instruction proposals after a merge), tickets
                    (create, repos, intent forms), issues, debug, report, sessions (Claude Code sessions on this machine)
                    (the core names no feature; a feature names only the core and itself: test/core/architecture.test.ts)
public/js/, css/    the board UI, split the same way into core/ and features/ (ES modules, no framework, no build;
                    marked and DOMPurify served from node_modules)
test/               core/ and features/ again; test/lab.ts builds a lab with fakes for them;
                    e2e/: the real server (src/app.ts, fake agent and gh) driven in Chromium by Playwright
evals/              npm run eval: tasks/<name>/ (repo/, hidden/ tests, task.json), the runner, results/
templates/intent/   the built-in intent forms (Feature, Bug)
```

## Architecture rule

The core never names a feature: phases, statuses, permission rules, columns and hooks come from `src/features/*`. A feature names only the core and itself. `test/core/architecture.test.ts` enforces it.

## The agent rule

The core and the features speak the lab's own words (`src/core/agent.ts`): abilities (`read`, `change`, `run`, `question`), actions, events and results. Only an adapter in `src/agents/<name>/` knows a vendor's SDK, tool names and messages, and only `src/server.ts` and `src/app.ts` pick them. `test/core/architecture.test.ts` enforces it, and every adapter passes the same tests (`test/agents/contract.ts`). See [design note 13](design-notes/steps/13-agents.md).

## Adding a phase

A phase is an agent run with its own abilities, model and output, added by a feature. The security review is a small example: [`src/features/security/`](../src/features/security/).

1. **Write the feature.** Export a `FeatureFactory` from `src/features/<name>/index.ts`: it takes the feature's settings and returns `(core) => Feature`. It may import the core, never another feature; reach another one with `core.feature("<name>")`. Give your `api` a type and add it to the core's `FeatureApis` from your own file (`declare module "../../core/feature.ts" { interface FeatureApis { <name>: YourApi } }`), so callers get its types without importing it. List the features yours can't work without in `requires`: the lab won't start without them.
2. **Declare the phase** in `phases`: a `name`, an `order` (where its model picker shows: spec 10, plan 20, build 30, review 40, security 45), its `abilities`, a default `model`, and a `schema` if it ends in structured output. `ownSession: true` runs it in a session of its own, so fix runs still resume the build's. `onSuccess` reads the output and decides what comes next.
3. **Add its statuses** in `statuses` (security adds `security_reviewing` and `security_failed`), and the home screen's wording in `summary`. A feature sets only its own statuses and the core's (`core.setStatus` throws otherwise): to move a ticket into another feature's status, call that feature's api. What other features need to know about a status is a flag on it (`workDone`, `stopped`, `activity`), not its name.
4. **Hook it into the flow.** `afterBuild` runs after a build, in the order features are listed in `src/app.ts`. Start the run with `core.enqueue(...)`, or pass on with `next()`. When the run passes, `core.continueAfter("<name>", ...)` runs the next feature's step. To send findings back to the build, enqueue a fix run with `resume: true, fix: true`, and count rounds in your own slice of the job's counters: read it with `core.counters(job)`, and pass `counters: core.withCounters(job, { round })` to the run you queue. That keeps the later steps' counts and starts the earlier steps' over. A review-like step (a reviewer whose blocking findings go to a fix run, round after round) gets all of this from `reviewStep` in [`src/core/review-step.ts`](../src/core/review-step.ts): give it the phase, the failed status, the fix prompt and a `judge`, then call its `queue` from `afterBuild` and use its `reviewed` as `onSuccess`, as review and security do.
5. **Write what it leaves.** `artifacts` returns the files it adds to the audit trail (`security.md`). To add to a pull request's description, return a part from `prBody` (an opening, a section, or a footer sentence). To tell the reviewers something, return it from `reviewContext`. Ship and the reviews collect these from every feature, so they never name yours.
6. **Register it** in the `features` list in `src/app.ts`, with its settings read through getters so they apply live (`get maxRounds() { return Number(env.MAX_SECURITY_ROUNDS ?? 2); }`). Declare a new setting in the feature's own `Settings` record (its meaning with "(default …)", its `default`, a `check`, and `restart: true` only if it is read once at start), list that record in `SETTINGS` in `src/app.ts`, read it there with `setting("<NAME>")` so its default comes from the declaration, and give it a row in [the configuration guide](guide/configuration.md): `test/docs/docs.test.ts` fails without one. The phase's `TIER_<NAME>` setting comes with it.
7. **Show it** in `public/js/features/<name>.js`, if it has items or controls of its own.
8. **Test it** in `test/features/<name>/`, with the fake lab from `test/lab.ts`. If the phase has a new output schema, teach `test/e2e/fake-model.ts` to answer it, or the e2e run fails.

## Commands

```bash
npm test       # unit tests (fake agent, no tokens spent)
npx playwright install chromium   # once
npm run e2e    # end-to-end in Chromium: the page's flows with a fake agent,
               # and one ticket on the real Agent SDK, tools and check sandbox with only the model faked
npm run check  # type-check
```

What each kind of test proves, and what it doesn't: [How it's tested](testing.md).

## Screenshots

The README's three screenshots are in `docs/images/`. Retake them with:

```bash
npm run screenshots
```

It starts the e2e server with its fake agent and a demo repo in a temp data folder: no API calls, no GitHub, nothing of yours is read or changed. It overwrites `docs/images/*.png`. Rerun it, and commit the images, whenever the board, the new-ticket dialog, the drawer or the diff view changes.

## Demo video

The README's demo walkthrough is `docs/images/demo.gif`, an animated GIF because GitHub plays no video kept in a repo. Retake it with:

```bash
npm run demo
```

It needs ffmpeg with ffprobe on your PATH (`brew install ffmpeg` or `sudo apt install ffmpeg`) and the Playwright Chromium (`npx playwright install chromium`). It stops before recording if ffmpeg is missing.

It records six steps from the e2e server's fake agent and fake `gh`: a new ticket, the spec approved at the gate, the plan check passing and builds starting with no plan approval (two or more tickets building at once), checks and review with a pull request opening, a CI failure the agent fixes, and the merge. No API calls, no GitHub, and nothing of yours is read or changed. The recording also fails if a token link or your home-folder path shows on screen.

Idle waits are sped up so the demo stays within 2:00 and the GIF under 10 MB. If a step doesn't show, or the result is too long or too big, the command fails and leaves `docs/images` unchanged. Retake it, and commit the GIF, after UI changes to any screen it shows. `npm run screenshots` does not retake it.

## Contributing

Open an issue first for anything bigger than a fix. Keep to the architecture rule, run `npm test` and `npm run check` before you open a pull request, and update the user guide when what the user sees changes. Security problems: see [SECURITY.md](../SECURITY.md).

## Design notes

How SDLCopilot was built, step by step: [design notes](design-notes/README.md).
