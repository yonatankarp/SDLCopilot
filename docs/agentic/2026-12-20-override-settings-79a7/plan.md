# Plan: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Every setting resolves from these sources in order: ticket (tier and effort only) > saved on the Settings screen > `npm start -- --flag=value` > environment > default. Values saved on the Settings screen take effect while the server runs, except `PORT` and `OPEN_BROWSER`. Invalid values are refused when saved, and also at start.

## Changes

### 1. `src/core/config.ts` (new)
- `export const RESTART_ONLY = new Set(["PORT", "OPEN_BROWSER"])`.
- `export function flagName(arg: string): string`: strips the leading `--`, takes the part before `=`, uppercases it and turns `-` into `_`.
- `export function parseFlags(argv: string[], known: (name: string) => boolean): Record<string, string>`. It reads the arguments left to right, and the last one wins. Each argument must be `--name=value`, and `--name=` sets `""`. It throws an `Error` in these cases:
  - The argument doesn't start with `--`: `Unexpected argument "x": give settings as --name=value`.
  - The argument has no `=`: `Flag --max-turns needs a value: --max-turns=<value>`.
  - The name is DATA_DIR: `Flag --data-dir: DATA_DIR can only be set in the environment (DATA_DIR=... npm start)`.
  - `known(name)` is false: `Unknown flag --no-such-setting: there is no setting NO_SUCH_SETTING`.
- `export type Source = "saved" | "flag" | "env" | "default"`.
- `export function createConfig(o: { given: NodeJS.ProcessEnv; flags: Record<string,string>; file: string })` returns the following:
  - `env`: one object that is never replaced. `refresh()` deletes all of its keys and then runs `Object.assign(env, given, flags, readOverrides(file), { DATA_DIR: given.DATA_DIR })`. `createConfig` calls `refresh()` once at the end.
  - `refresh()`.
  - `merged(saved: Record<string,string>): NodeJS.ProcessEnv`: the same merge as `refresh`, but with the `saved` it is given, into a new object. Used to validate a value before it is saved.
  - `resolve(name)`: returns `{ env: given[name] ?? null, flag: flags[name] ?? null, saved: savedNow[name] ?? null, effective, source }`. `effective` is the first non-null of saved, flag and env, or null. `source` is the matching `Source`, or `"default"` when all are null.
  - `given`, `flags`, `file`.

  It imports `readOverrides` from `./overrides.ts`.

### 2. `src/core/runner.ts`
- `createLab`: destructure only `store, events, query` from `deps`. Read `deps.maxTurns`, `deps.maxBudgetUsd`, `deps.maxBuildBudgetUsd ?? deps.maxBudgetUsd`, `deps.maxTicketUsd` and `deps.maxParallel ?? 1` where they are used, each time. That way, callers can pass getters.
- Replace `core.models = modelSettings(...)` (line 210) with `Object.defineProperty(core, "models", { get: () => modelSettings(deps.env ?? {}, ordered), enumerable: true })`. Tickets already record their tier, effort and model at creation, so existing tickets are not affected.
- Add `settingsChanged()` to the returned lab: it runs the queue drain (the function holding the `while (queue.length && working() < maxParallel)` loop). Raising `MAX_PARALLEL` then starts waiting tickets at once.

### 3. Features read their options when they use them
These features and runners must read each option from their `opts` object each time it is used. None may copy an option into a local value when the feature is created.
- `src/features/checks` (`maxFixRounds`, `testPatterns`, `agentSandbox.allowedDomains`).
- `src/features/checks/sandbox.ts` `createCheckRunner` (`opts.allowedDomains`, `opts.timeoutMs`, read per check). `startSandbox` already restarts when the domains change.
- `src/features/visual` `createCaptureRunner` (`allowedDomains`, `timeoutMs`).
- `review` (`maxRounds`).
- `security` (`maxRounds`, `patterns`).
- `shipping` (`pollMin`, `maxPrRuns`, `ciWatchMin`, `riskyPaths`). If polling uses `setInterval`, change it to a `setTimeout` that schedules the next poll with the current `pollMin`.
- `retro` (`enabled`).

The option types stay the same. `app.ts` passes object getters, for example `{ get maxRounds() { return Number(config.env.MAX_REVIEW_ROUNDS ?? 2); } }`. The repo picker, `src/core/web` `repoPicker(repos, targetRepo)`, changes to `repoPicker(repos, () => string | null)`, called on each request.

### 4. `src/app.ts`
- `AppDeps` gets `flags?: string[]` (the raw argv).
- `export function targetRepoOf(env): string | null`: the current `TARGET_REPO` block (realpath, `assertGitRepo`, same messages).
- `export function checkSettings(env: NodeJS.ProcessEnv, phases: { name: string; model: { tier: string; effort: string } }[]): void` throws the first problem it finds. It checks the following:
  - `MAX_PARALLEL`: the existing message, `whole number of 1 or more`.
  - `PORT`: a whole number, 0 or more.
  - `MAX_TURNS`: a whole number, 1 or more.
  - `MAX_FIX_ROUNDS`, `MAX_REVIEW_ROUNDS`, `MAX_SECURITY_ROUNDS` and `MAX_PR_RUNS`: whole numbers, 0 or more, with the message `${name} must be a whole number of ${min} or more, not "${v}"`.
  - `CHECK_TIMEOUT_MIN` and `PR_POLL_MIN`: a finite number above 0, with the message `${name} must be a positive number of minutes, not "${v}"`.
  - `MAIN_CI_WATCH_MIN`: the existing message.
  - `RETRO`: the existing message.
  - `budgetSettings(env)`, `parsePatterns(env.SECURITY_PATTERNS)`, `parseRiskyPaths(env.RISKY_PATHS)`, and `new RegExp` on each `TEST_PATTERNS` entry.
  - `targetRepoOf(env)`.
  - `modelSettings(env, phases)`, which covers `TIER_*` and `MODEL_*`.
- `startServer`:
  1. Run `parseFlags(flags ?? [], (n) => SETTINGS.some((s) => s.name === n) || /^TIER_[A-Z0-9_]+$/.test(n))`.
  2. Create `config = createConfig(...)` and set `env = config.env`.
  3. Run `checkSettings(env, [])` before listening, so `TIER_*` is skipped here. If it throws, and the message names a key in `readOverrides(file)` (word match), append ` (${name}'s value was saved on the Settings screen, in ${file})`.
  4. Snapshot `started = { ...env }`, then read `PORT` and `OPEN_BROWSER` once from that snapshot, as today.
  5. Make `repos` use getters: `roots` is `repoRoots(env.REPO_ROOTS)`, and `extra` comes from `targetRepoOf(env)`.
  6. Make `allowedDomains` a function, `() => parse(env.VERIFY_ALLOWED_DOMAINS)`. It is given through getters to `createCheckRunner`, `agentSandbox` and `createCaptureRunner`.
  7. Pass `maxTurns`, the budget fields (from `budgetSettings(env)`) and `maxParallel` to `createLab` as getters.
  8. After `createLab`:
     - A flag `TIER_X` whose phase does not exist throws `Unknown flag --tier-x: there is no setting TIER_X`.
     - Then run `checkSettings(env, phaseDefs)` to check the tiers, with the same "saved" note. `phaseDefs` are the phases `createLab` ordered: expose `lab.core.phases` if it isn't exposed already, or derive them from `Object.keys(lab.core.models.defaults)` together with `modelSettings` on the current env.
  9. Change the call to `settings(() => lab.core.models, ...)`.
  10. Change the call to `envSettings({ config, started, validate: (cand) => checkSettings(cand, phaseDefs), phases, onChange: () => lab.settingsChanged() })`.
  11. Return `config` and `allowedDomains` from `startServer` as well.
- `src/server.ts`: pass `flags: process.argv.slice(2)`.

### 5. `src/core/web/settings.ts`
- `settings(models: () => ModelSettings, ...)`: `/api/models` calls `models()`.
- `envSettings({ config, started, validate, phases, onChange })`:
  - **GET** `/api/settings` returns `{ file, settings: [{ name, meaning, env, flag, saved, effective, source, restart }] }`, where `restart = RESTART_ONLY.has(name) && (effective ?? null) !== (started[name] ?? null)`.
  - **POST** first runs the existing checks for the name and the value. It then builds the candidate saved map (without the value when the value is null, with the trimmed value otherwise) and runs `validate(config.merged(candidate))`. If that throws, it responds `HttpError(400, e.message)` and writes nothing. Otherwise it runs `saveOverride`, `config.refresh()` and `onChange()`, then returns the list.

### 6. `public/js/core/settings.js`
- Columns: Setting | Value (input, Save, Reset) | Environment | Flag | From.
- Environment and Flag show the value or `—`.
- From shows `source` as text: "saved here", "npm start flag", "environment" or "default". When `s.restart` is true, it adds the existing "Restart to apply" pill.
- The input placeholder is `s.flag ?? s.env ?? "(default)"`.
- The intro reads: `Order: a ticket's tier and effort, then a value saved here, then npm start -- --name=value, then the environment. Saved in ${file}; changes apply right away, except PORT and OPEN_BROWSER (restart).`
- Remove `running`.
- `public/css/core/settings.css`: no change unless the new columns need `white-space: nowrap`.

### 7. `docs/guide/configuration.md`
Rewrite the top paragraphs to cover:
- The priority order: ticket (tier and effort only) > Settings > `npm start -- --name=value` (or `npm run dev -- ...`) > environment > default.
- The flag syntax and how names match: any case, with `-` or `_`.
- That `npm start --x=1` without `--` is not read.
- That `DATA_DIR` is environment-only.
- That changes apply live, except `PORT` and `OPEN_BROWSER`, which show "Restart to apply".
- That an invalid value is refused.

### Tests
- **`test/core/config.test.ts` (new)**:
  - "flags match a setting in any case, with - or _, and the last wins": `--max-turns=5`, `--MAX_TURNS=5` and `--max_turns=5` each give `MAX_TURNS` 5. `--max-turns=5 --max-turns=7` gives 7. `--x=` gives `""`. (AC4)
  - "flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument": checks each message. (AC5)
  - "resolve: saved beats flag beats env, else default": `createConfig` with a temp file covers each source. `env` is the same object after `refresh()` and shows the new values. (AC1, AC3)
- **`test/core/runner.test.ts`**, using its existing helpers:
  - "maxTurns and budgets are read per run": the deps getter changes between two runs, and the fake query gets the new `maxTurns`. (AC2)
  - "lowering maxParallel stops no running ticket and starts none until under the limit": 3 running, the getter changes to 1, a 4th is queued. None of the 3 is aborted, and the 4th starts only once all 3 are finished. (AC9)
  - "models follow the env for new tickets only":
    - With `TIER_BUILD` set to `fast:low` in the env, `core.models.defaults.build` is fast:low.
    - A ticket created with build at strong:high keeps strong:high.
    - A ticket created earlier keeps its recorded tier, effort and model after `TIER_BUILD` and `MODEL_STRONG` change.
    - A new ticket's strong phases use the new `MODEL_STRONG`.

    (AC12, AC13)
- **`test/core/app.test.ts`**:
  - Update the existing settings test to the new fields (`effective`, `source`, `restart` instead of `running`). After `VERIFY_ALLOWED_DOMAINS` is saved, `lab.allowedDomains()` equals `["registry.npmjs.org"]` with no restart. (AC10)
  - Add "a flag beats the environment, a saved value beats the flag at once, and reset falls back":
    - Start with env `MAX_TURNS=10` and `flags: ["--max-turns=20"]`: source is flag, effective is 20, and `config.env.MAX_TURNS` is "20".
    - POST 30: `config.env.MAX_TURNS` is "30", source is saved, and restart is false.
    - Close and start again with no flags: 30 still applies. (AC15)
    - POST null: 10 from env.
    - `MAX_REVIEW_ROUNDS` has source default. (AC1, AC2, AC3)
  - Add "invalid values are refused, on save and at start":
    - POST `MAX_PARALLEL=abc`, `RETRO=maybe` and `TIER_BUILD=huge:high`: each is 400 with the setting's message, `settings.json` is byte-equal to before, and `config.env` is unchanged. (AC7)
    - `startServer` with `flags: ["--max-parallel=0"]` rejects with the same message as env `MAX_PARALLEL=0`. (AC6)
    - `startServer` with `["--no-such-setting=1"]`, `["--max-turns"]` and `["--data-dir=/tmp/x"]` rejects, naming the flag. (AC5)
    - `settings.json` holding `{"MAX_PARALLEL":"abc"}` rejects with a message matching `/MAX_PARALLEL/` and `/Settings screen/`. (AC14)
  - Add "PORT and OPEN_BROWSER need a restart; every other setting applies live":
    - POST a different PORT: `server.address().port` is unchanged and PORT has restart true. OPEN_BROWSER "1" also has restart true.
    - After saving MAX_TURNS, REPO_ROOTS and TIER_BUILD, every other setting has restart false, and every row has the keys env, flag, saved, effective, source and restart. (AC8, AC16)
  - Add "a saved REPO_ROOTS changes the repos offered without a restart": POST `REPO_ROOTS` with a new temp folder holding a `git init` repo, and the repo picker's GET route lists it. (AC11)
- **`test/docs/docs.test.ts`**: add "the configuration guide states the priority order, the flag syntax and the restart-only settings". It asserts that `configuration.md` contains `npm start -- --`, mentions PORT and OPEN_BROWSER as restart-only, and lists the order Ticket, Settings, flags, environment. (AC17)
- **E2E**: no new phase or output schema, so the fake model is unchanged. `test/e2e/serve.ts` keeps working, because `flags` is optional.

## Verification
- `npm run check && npm test` runs tsc and all unit tests.
- How each acceptance criterion is proved:
  - **AC1, AC3**: config.test (resolve) and the app.test flag test.
  - **AC2**: the app.test flag test and runner.test "read per run".
  - **AC4, AC5**: config.test; AC5 also in app.test "invalid values".
  - **AC6, AC7, AC14**: app.test "invalid values".
  - **AC8, AC16**: app.test "PORT and OPEN_BROWSER", plus a look at the Settings screen.
  - **AC9, AC12, AC13**: runner.test.
  - **AC10**: the updated app.test settings test (`allowedDomains()` is live), plus the fact that `createCheckRunner` reads the domains per check.
  - **AC11**: app.test REPO_ROOTS.
  - **AC15**: the app.test restart step.
  - **AC17**: docs.test.

## Risks and open questions
- **Stricter start-up checks.** Start-up now refuses non-numbers in settings that used to turn into NaN in silence, such as `MAX_TURNS=abc`. Anyone with such a value in their environment will see the server refuse to start. This is intended by R9 and R14.
- **Live AC10 is only proved down to the domain list.** The tests check that the domain list given to the sandbox is live, but no test starts a real sandbox, because it is not available in CI. `startSandbox` already restarts when the domains change.
- **Restarting the shared sandbox.** If a check is running when the domains change, the next check's `startSandbox` would reset the shared sandbox. The builder must make sure a running check is not cut off. If the sandbox can't be restarted while a check runs, the next check waits until the running one finishes, as the Windows queue already does.
- **Fixing an invalid tier flag.** `TIER_*` flags are checked after the port is taken, because phases only exist after `createLab`. The server then exits as it does on a bad `TARGET_REPO`.
- **No visual check.** The UI needs a per-start token, so there is no visual check (see visual.skip). The reviewer should look at the Settings screen by hand.

## Visual check

Skipped: The Settings screen loads /api/settings, which needs the per-start token. The server prints that token only once (test/e2e/serve.ts writes it to a file), so a fixed start command and URL can't authenticate. Check the screen by hand.

## Task list

1. **Config module: flags and priority**: Changes §1: add src/core/config.ts (RESTART_ONLY, flagName, parseFlags, createConfig with env/refresh/merged/resolve) and test/core/config.test.ts. (AC1, AC3, AC4, AC5) Check: `node --test test/core/config.test.ts`
2. **Runner reads limits and models live**: Changes §2: createLab reads maxTurns, budgets and maxParallel per use, core.models becomes a getter, and settingsChanged() is added. Adds the runner.test cases (read per run, maxParallel lowered, models for new tickets only). (AC2, AC9, AC12, AC13) Check: `node --test test/core/runner.test.ts test/core/models.test.ts`
3. **Features read options at use time**: Changes §3: checks, sandbox createCheckRunner, visual capture, review, security, shipping (poll by setTimeout) and retro read opts per use. repoPicker takes a function for the preselected repo. (AC10) Check: `npm run check && npm test`
4. **Wire config into the server and Settings API**: Changes §4 and §5: AppDeps.flags, checkSettings, targetRepoOf, live repos and allowedDomains, getters into createLab and features, the saved-value note on start errors, server.ts passes argv, and the new GET/POST /api/settings with validation and restart flags. Updates and adds the app.test cases. (AC1, AC2, AC5, AC6, AC7, AC8, AC10, AC11, AC14, AC15, AC16) Check: `node --test test/core/app.test.ts`
5. **Settings screen and docs**: Changes §6 and §7: settings.js columns (Environment, Flag, From with source, and the Restart pill only when restart is true) and the new intro. configuration.md explains the order, the flags and the restart-only settings. Adds the docs.test assertion. (AC16, AC17) Check: `npm run check && npm test`

## Plan check: handed to you

The plan can mostly be built as written, and every AC appears in at least one task. It has gaps, though. AC2's reset-to-flag step has no test. AC10's "a running check is not affected" is untested, and the plan doesn't decide how to keep the shared sandbox from being restarted under a running check. Nothing checks that app.ts actually passes live values into the lab. Two code references are wrong or ordered badly: the repoPicker path, and the task 3 vs task 4 split around app.ts.

- ✓ **AC1**: §1 parseFlags/createConfig, §4 startServer wiring. config.test 'resolve' and the app.test flag test (env 10, flag 20 → source flag, config.env.MAX_TURNS '20'). Runs using 20 is only inferred from runner.test's getter test: no app-level test checks the lab's query gets 20.
- ✗ **AC2**: Saving 30 → config.env '30', source saved, restart false is tested, and runner.test 'read per run' proves the runner reads maxTurns per run. But the plan's app.test resets only after a restart without flags, so it falls back to env 10. The spec's step 'reset → next run uses 20 (the flag)' is never tested in that order. No test checks that the lab's next run (not just config.env) uses 30.
- ✓ **AC3**: config.test resolve (default source) and the app.test flag test check MAX_REVIEW_ROUNDS has source default. Checking that the effective value is 2 relies on the getter default in app.ts.
- ✓ **AC4**: §1 flagName/parseFlags; config.test 'flags match a setting in any case, with - or _, and the last wins' (three spellings plus 5 then 7).
- ✓ **AC5**: §1 parseFlags errors and §4 step 1. config.test checks each message; app.test 'invalid values' checks startServer rejects --no-such-setting=1, --max-turns and --data-dir=/tmp/x, naming the flag.
- ✓ **AC6**: §4 checkSettings runs on the merged env. app.test checks --max-parallel=0 rejects with the same message as env MAX_PARALLEL=0.
- ✓ **AC7**: §5 POST validates config.merged(candidate) before saveOverride. app.test POSTs MAX_PARALLEL=abc, RETRO=maybe and TIER_BUILD=huge:high: 400 with the message, settings.json byte-equal, config.env unchanged.
- ✓ **AC8**: §4 started snapshot, §5 restart flag. app.test 'PORT and OPEN_BROWSER need a restart' checks the port is unchanged and restart is true for PORT and OPEN_BROWSER. 'New port used after a restart' is not tested directly.
- ✓ **AC9**: §2 maxParallel read per drain plus settingsChanged. runner.test 'lowering maxParallel...' (3 running, getter set to 1, none aborted, the 4th starts only after all finish).
- ✗ **AC10**: §3/§4 make allowedDomains a live function, and app.test checks lab.allowedDomains() after the save. Nothing tests that createCheckRunner, capture or agentSandbox read it per check. 'A check already running is not affected' is untested, and the plan lists the shared-sandbox restart cutting off a running check as an unresolved risk left to the builder.
- ✓ **AC11**: §4 step 5 repos getters, repoPicker takes a function. app.test 'a saved REPO_ROOTS changes the repos offered without a restart' GETs the picker route after the POST.
- ✓ **AC12**: §2 core.models getter over the live env, §4 settings(() => lab.core.models). runner.test 'models follow the env for new tickets only' (defaults.build fast:low; a ticket with strong:high keeps it).
- ✓ **AC13**: Same runner.test: an earlier ticket keeps its recorded tier, effort and model after TIER_BUILD and MODEL_STRONG change, and a new ticket's strong phases use the new MODEL_STRONG.
- ✓ **AC14**: §4 step 3 adds the saved-value note when the message names a key in readOverrides(file). app.test checks settings.json {"MAX_PARALLEL":"abc"} rejects, matching /MAX_PARALLEL/ and /Settings screen/.
- ✓ **AC15**: app.test flag test: close and restart with no flags, and the saved 30 still applies.
- ✓ **AC16**: §5 GET fields, §6 settings.js columns. app.test checks every row has env, flag, saved, effective, source and restart, and that only PORT/OPEN_BROWSER have restart true. The UI is checked by hand only.
- ✓ **AC17**: §7 configuration.md rewrite; docs.test asserts 'npm start -- --', PORT/OPEN_BROWSER restart-only and the order Ticket, Settings, flags, environment.

### Problems

- AC2: the app.test sequence (save 30 → restart without flags → reset → 10) never checks the spec's middle step: reset while the flag is still given falls back to 20. Add a reset-before-restart check that expects 20 with source flag.
- Nothing tests that app.ts actually passes getters (maxTurns, budgets, maxParallel, maxRounds, pollMin, etc.) into createLab and the features. The app tests only check config.env. If the builder passed plain values, runs would still use the start-up values (breaking AC1/AC2/R8) and every planned test would pass. Add an app-level test with a fake query that checks maxTurns on the next run after a save.
- AC10 / non-goal 'in-flight check keeps its values': the plan leaves open whether startSandbox(newDomains) restarts the shared sandbox under a running check ('the builder must make sure...'). This is a spec requirement with no decided design and no test.
- §3 says the repo picker is in `src/core/web`. repoPicker actually lives in src/features/tickets/repo-routes.ts.
- Task 3 changes repoPicker's signature (and expects getters from app.ts), but the app.ts wiring is in task 4. Unless task 3 also edits the app.ts call `repoPicker(repos, targetRepo)`, task 3's check (`npm run check`, tsc) fails.
- public/js/core/settings.js currently reads `s.running` (line 18). That is removed only in task 5, while task 4 drops `running` from the API, so the Settings screen is broken between tasks 4 and 5. tsc and the tests won't catch this, but task 5 must remove it.
- AC8: no test checks that the new PORT is used after a restart (only that the current port is kept and restart is flagged).
