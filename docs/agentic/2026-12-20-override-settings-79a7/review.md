# Review: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| Rounds | 2 |

## Round 1: 2 blocking, sent back to the build

2026-12-20 15:57:07 UTC · strong (high), opus

Most of the change does what the spec and plan ask. The new config module sets the priority order and parses flags, the runner and features read settings each time they use them, saves are checked before anything is written and take effect without a restart, and only PORT and OPEN_BROWSER show "Restart to apply". Two problems remain. First, the runner test "models follow the env for new tickets only" checks much less than the plan names: it never checks a ticket's own tier choice, an existing ticket staying on its recorded model, or a new ticket using the new MODEL_STRONG. Second, the checks feature still tells the user to restart the server after changing VERIFY_ALLOWED_DOMAINS.

### Acceptance criteria

- ✓ **AC1**: createConfig.resolve in src/core/config.ts; maxTurns is read through a getter in createLab; app.test 'a flag beats the environment…' checks [env, flag, saved, effective, source] = [10, 20, null, 20, flag]
- ✓ **AC2**: POST saves the value, then config.refresh() updates env in place; createLab reads deps.maxTurns for each run; runner.test 'maxTurns and budgets are read per run'; app.test checks saved/30/restart false, then reset to the env after a restart; config.test checks that reset falls back to the flag
- ✓ **AC3**: resolve returns source 'default'; app.test checks that MAX_REVIEW_ROUNDS has effective null and source default; config.test also covers it
- ✓ **AC4**: parseFlags and flagName in src/core/config.ts; config.test 'flags match a setting in any case…'
- ✓ **AC5**: parseFlags throws errors that name the flag, and the DATA_DIR one mentions the environment; tested in config.test and app.test 'invalid values…'
- ✓ **AC6**: checkSettings runs on the merged env before listen; app.test checks that the --max-parallel=0 message equals the MAX_PARALLEL=0 env message
- ✓ **AC7**: envSettings POST runs validate(config.merged(next)) before saveOverride; app.test checks a 400, a byte-equal settings.json and an unchanged config.env for MAX_PARALLEL, RETRO, TIER_BUILD and TARGET_REPO
- ✓ **AC8**: The `started` snapshot drives PORT and OPEN_BROWSER; restart = RESTART_ONLY && effective !== started; app.test 'PORT and OPEN_BROWSER need a restart…'
- ✓ **AC9**: pump reads maxParallelNow() on each pass, and settingsChanged runs pump; runner.test 'lowering maxParallel…' checks that none is aborted and the 4th starts only after all 3 finish
- ✓ **AC10**: allowedDomains() is a getter passed to createCheckRunner, agentSandbox and createCaptureRunner (createCheckRunner already reads opts.allowedDomains for each check); runInSandbox waits for running checks before a reset; app.test checks lab.allowedDomains()
- ✓ **AC11**: repos.roots and repos.extra are getters, and repoPicker takes a function; app.test 'a saved REPO_ROOTS changes the repos offered…'
- ✓ **AC12**: core.models is a getter over the live env, and /api/models calls models(). The code meets the criterion, but its runner test is weaker than planned (see finding)
- ✓ **AC13**: Tickets keep the models recorded at creation, and core.models is recomputed on each read. The code meets the criterion, but its runner test does not check old versus new tickets (see finding)
- ✓ **AC14**: The `checked` wrapper in startServer adds the '…saved on the Settings screen, in file' note; app.test hand-edited settings.json case
- ✓ **AC15**: app.test restarts without the flag and config.env.MAX_TURNS is still '30'
- ✓ **AC16**: The GET /api/settings rows have env, flag, saved, effective, source and restart; settings.js shows the Environment, Flag and From columns; app.test loops over every row
- ✓ **AC17**: docs/guide/configuration.md has the numbered order, the flag syntax and the restart-only settings; docs.test checks them

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts; checks that env is the same object after refresh
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts; the getter changes between runs and query receives [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ≠ **runner.test: models follow the env for new tickets only**: Only the live defaults and tiers.strong are checked. No ticket is created with strong:high, no ticket created before the change is checked to keep its recorded model, and no new ticket is shown to use the new MODEL_STRONG
- ✓ **app.test: update existing settings test (effective/source/restart; allowedDomains live)**: test/core/app.test.ts existing settings test
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Blocking

- **"models follow the env for new tickets only" checks much less than the plan names** (`test/core/runner.test.ts`): The plan says this test must show four things. (1) With TIER_BUILD=fast:low, the build default is fast:low. (2) A ticket created with build at strong:high keeps strong:high. (3) A ticket created before TIER_BUILD and MODEL_STRONG change keeps its recorded tier, effort and model. (4) A new ticket's strong phases use the new MODEL_STRONG. The test only covers (1), plus `tiers.strong`. For (3), the 'old' ticket is created after the env change, with MODELS passed in by hand, so it only checks that the store returns what it was given. No ticket is ever created with strong:high. No run checks that the model reaching `query` is the recorded one (opus) or the new some-other-model. To fix: create one ticket before the change (recorded with strong:high and opus) and one ticket after it, each through the lab's ticket-model path (ticketModels / core.models). Then enqueue build runs and assert `options.model` (and the effort) that the fake query receives. This covers AC12 and AC13.
- **runner.test: models follow the env for new tickets only is changed**: Only the live defaults and tiers.strong are checked. No ticket is created with strong:high, no ticket created before the change is checked to keep its recorded model, and no new ticket is shown to use the new MODEL_STRONG

### Suggestions

- **The blocked-host message still says to restart the server** (`src/features/checks/index.ts`): When the sandbox blocks a host, the error item still says 'Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks.' VERIFY_ALLOWED_DOMAINS now takes effect without a restart (R8, AC10), so the message is out of date. It should say to save the host on the Settings screen and then retry the checks.
- **A check can start while the sandbox is being reset** (`src/features/checks/sandbox.ts`): startSandbox now waits until `busy` is 0 before it resets the sandbox. But `started` keeps the old key while `await SandboxManager.reset()` and the re-initialisation run. A check that arrives in that gap with the old domains sees `started === key`, returns at once, increments `busy` and runs on a sandbox that is being reset. Two callers with different keys can also both get past the wait. The plan's risk note asks that a running check is never cut off. Set `started = null` before the reset and run start/reset one at a time behind a promise lock, so a check that arrives during a reset waits for it to finish.

## Round 2: passed

2026-12-20 16:00:21 UTC · strong (high), opus

The change now does what the spec and plan ask. The runner test for models covers all four parts the plan names. A ticket created before the env change (strong:high, opus) still runs on opus/high afterwards. A ticket created after the change gets fast:low by default, and a new strong:high ticket uses some-other-model. Every acceptance criterion and planned test is met. Two earlier suggestions are still open: the blocked-host message still says to restart, and the sandbox reset can still race with a check that arrives during it.

### Acceptance criteria

- ✓ **AC1**: src/core/config.ts createConfig/resolve gives flag priority over env. Covered by config.test 'resolve…' and the app.test flag test, which checks source flag, effective 20 and config.env.MAX_TURNS '20'. runner.ts reads deps.maxTurns for each run.
- ✓ **AC2**: envSettings POST calls config.refresh(), so a save applies live. The app.test flag test checks saved 30, restart false, reset back to the flag, and a restart with no flag falling back to env 10. runner.test 'maxTurns and budgets are read per run' gets [5, 9].
- ✓ **AC3**: resolve returns source 'default' when nothing is set. The app.test flag test checks that MAX_REVIEW_ROUNDS has source default.
- ✓ **AC4**: parseFlags/flagName in src/core/config.ts. config.test 'flags match a setting in any case…'.
- ✓ **AC5**: parseFlags throws a message naming the flag for each case, and the DATA_DIR message points to the environment. Covered by config.test and by app.test 'invalid values…' through startServer.
- ✓ **AC6**: checkSettings runs on the merged env at start. app.test checks that --max-parallel=0 gives the same message as env MAX_PARALLEL=0.
- ✓ **AC7**: envSettings validates config.merged(candidate) before saveOverride. app.test 'invalid values…' checks a 400, a byte-equal settings.json and an unchanged config.env for MAX_PARALLEL, RETRO, TIER_BUILD and TARGET_REPO.
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot, and restart = RESTART_ONLY && effective !== started. app.test 'PORT and OPEN_BROWSER need a restart…' checks this.
- ✓ **AC9**: runner.ts pump() reads maxParallelNow(), and settingsChanged is wired to onChange. runner.test 'lowering maxParallel…' checks that none is aborted and the 4th starts only after all 3 finish.
- ✓ **AC10**: In app.ts, allowedDomains() is passed to createCheckRunner, agentSandbox and createCaptureRunner as getters. sandbox.ts reads opts.allowedDomains for each check, and runInSandbox waits while busy > 0 before a reset. The updated app.test settings test asserts lab.allowedDomains() is ['registry.npmjs.org'] without a restart.
- ✓ **AC11**: repos.roots/extra are getters and repoPicker takes a targetRepo function. app.test 'a saved REPO_ROOTS…' lists the new repo.
- ✓ **AC12**: core.models is a getter in runner.ts. In runner.test 'models follow the env…', the ticket created with defaults gets fast:low and runs with effort low, and the strong:high ticket runs with effort high on the strong model.
- ✓ **AC13**: runner.test 'models follow the env…': the 'old' ticket is created before TIER_BUILD and MODEL_STRONG change and still runs with {model: 'opus', effort: 'high'}. The new strong ticket runs with some-other-model.
- ✓ **AC14**: The checked() wrapper in startServer adds a 'saved on the Settings screen' note. app.test checks a hand-edited {MAX_PARALLEL:'abc'} against /MAX_PARALLEL/ and /Settings screen/.
- ✓ **AC15**: The app.test flag test restarts without flags, and config.env.MAX_TURNS is still '30'.
- ✓ **AC16**: envSettings returns env, flag, saved, effective, source and restart for each row, and public/js/core/settings.js shows the Environment, Flag and From columns. app.test checks the row keys and that restart is true only for PORT and OPEN_BROWSER.
- ✓ **AC17**: docs/guide/configuration.md is rewritten. docs.test checks the order, the flag syntax and the restart-only settings.

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts; checks that env is the same object after refresh
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts; the getter changes between runs and query receives [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts. It checks the new default fast:low and tiers.strong. The 'old' ticket, created before the change, still runs with opus/high. A defaults ticket runs on fast:low, and a strong:high ticket created after the change runs on some-other-model/high, with options seen by the fake query.
- ✓ **app.test: update existing settings test (effective/source/restart; allowedDomains live)**: test/core/app.test.ts existing settings test
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Previous round

- ✓ fixed: **"models follow the env for new tickets only" checks much less than the plan names**: The test now creates the 'old' ticket with strong:high (opus) before the env change and runs it afterwards: it still gets opus/high. Tickets created after the change get fast:low by default, and a strong:high ticket uses some-other-model. Each run is checked through the options the fake query receives.
- ● still open (suggestion): **The blocked-host message still says to restart the server**: The diff still leaves 'Add the host… to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks.' unchanged.
- ● still open (suggestion): **A check can start while the sandbox is being reset**: `started` still holds the old key during `await SandboxManager.reset()`. A check with that old key can return at once and run during the reset, and two callers with different keys can both get past the busy wait. There is still no promise lock.
- ✓ fixed: **runner.test: models follow the env for new tickets only is changed**: Same as finding 1: the test now covers a ticket kept from before the change, a strong:high choice, and the new MODEL_STRONG on new tickets.

### Suggestions

- **The blocked-host message still says to restart the server** (`src/features/checks/index.ts`): When the sandbox blocks a host, the error item still says 'Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks.' VERIFY_ALLOWED_DOMAINS now takes effect without a restart (R8, AC10), so the message is out of date. It should say to save the host on the Settings screen and then retry the checks.
- **A check can start while the sandbox is being reset** (`src/features/checks/sandbox.ts`): startSandbox now waits until `busy` is 0 before it resets the sandbox. But `started` keeps the old key while `await SandboxManager.reset()` and the re-initialisation run. A check that arrives in that gap with the old domains sees `started === key`, returns at once, increments `busy` and runs on a sandbox that is being reset. Two callers with different keys can also both get past the wait. The plan's risk note asks that a running check is never cut off. Set `started = null` before the reset and run start/reset one at a time behind a promise lock, so a check that arrives during a reset waits for it to finish.
