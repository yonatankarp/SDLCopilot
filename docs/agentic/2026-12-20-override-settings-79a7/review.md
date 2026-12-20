# Review: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| Rounds | 10 |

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

## Round 1: 1 blocking, sent back to the build

2026-12-20 16:06:23 UTC · strong (high), opus

The settings work matches the spec and plan. createConfig gives one live env object with the order saved > flag > env > default. parseFlags returns the planned messages. checkSettings checks values at start and before each save. Features, the lab and the repo picker read settings through getters, and /api/settings returns env, flag, saved, effective, source and restart. Every planned test is present. However, the diff also adds an Appearance feature (theme, text size, motion), a search box and a card/section layout that neither the spec nor the plan asks for, and it drops the planned Settings table columns.

### Acceptance criteria

- ✓ **AC1**: config.ts createConfig/resolve; app.test 'a flag beats the environment…' checks env 10, flag 20, effective 20, source flag and config.env.MAX_TURNS '20'; runner passes deps.maxTurns per run
- ✓ **AC2**: app.test flag test: POST 30 gives effective 30, source saved, restart false, config.env live; restarting without the flag keeps 30, and reset then gives env 10. runner.test 'maxTurns and budgets are read per run' shows the getter is read per run. The reset-to-flag step is covered in config.test resolve
- ✓ **AC3**: app.test: MAX_REVIEW_ROUNDS has effective null and source default; config.test covers the default source; checkSettings/feature getter default to 2
- ✓ **AC4**: config.ts flagName/parseFlags; config.test 'flags match a setting in any case…' (all three forms, last one wins, empty value)
- ✓ **AC5**: parseFlags messages; config.test checks each message; app.test 'invalid values…' rejects --no-such-setting=1, --max-turns and --data-dir (message mentions the environment)
- ✓ **AC6**: checkSettings runs on the merged env at start; app.test asserts the --max-parallel=0 message equals the MAX_PARALLEL=0 env message
- ✓ **AC7**: settings.ts POST validates config.merged(candidate) before saveOverride; app.test checks MAX_PARALLEL=abc, RETRO=maybe, TIER_BUILD=huge:high and TARGET_REPO: each is 400, settings.json byte-equal and config.env unchanged
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot; RESTART_ONLY restart flag; app.test 'PORT and OPEN_BROWSER need a restart' checks the port is unchanged and restart is true for both
- ✓ **AC9**: runner.ts pump reads maxParallelNow(); settingsChanged=pump; runner.test 'lowering maxParallel…' asserts 0 aborted and the 4th starts only once none is running
- ✓ **AC10**: allowedDomains() getter goes to createCheckRunner, agentSandbox and createCaptureRunner, which read opts.allowedDomains per check; app.test asserts lab.allowedDomains() equals ['registry.npmjs.org'] after the save; startSandbox waits for running checks before a reset
- ✓ **AC11**: repos.roots/extra are getters; repoPicker takes () => string|null; app.test 'a saved REPO_ROOTS changes the repos offered…'
- ✓ **AC12**: core.models getter in runner.ts; settings(() => lab.core.models); runner.test 'models follow the env for new tickets only' (fast:low default, strong:high choice kept)
- ✓ **AC13**: runner.test: the 'old' ticket keeps opus/high after TIER_BUILD and MODEL_STRONG change; the new strong ticket uses some-other-model
- ✓ **AC14**: app.ts `checked` appends the '…saved on the Settings screen, in <file>' note; app.test writes a hand-edited {MAX_PARALLEL:'abc'} and matches /MAX_PARALLEL/ and /Settings screen/
- ✓ **AC15**: app.test flag test restarts with flags [] and asserts config.env.MAX_TURNS '30'
- ✓ **AC16**: /api/settings rows carry env, flag, saved, effective, source and restart; app.test asserts these keys on every row and restart only for PORT and OPEN_BROWSER. The UI shows env and flag only when non-null (see finding)
- ✓ **AC17**: docs/guide/configuration.md gives the numbered order, the flag syntax and the restart-only settings; docs.test asserts them

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts; also checks that env is the same object after refresh and that DATA_DIR is kept
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: maxTurns getter 5 then 9 (budgets not asserted, which the plan's description didn't require)
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers all four planned points
- ✓ **app.test: updated settings test (effective/source/restart, allowedDomains live)**: test/core/app.test.ts existing settings test
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15) and the default source for MAX_REVIEW_ROUNDS
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts (AC5, AC6, AC7, AC14)
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Blocking

- **Unplanned Appearance/theme/search UI added; the planned Settings table layout was replaced** (`public/js/core/settings.js`): Plan §6 asks for a table with the columns Setting | Value | Environment | Flag | From, where Environment and Flag show the value or `—`, and it says settings.css needs no change unless for nowrap. Instead the change adds things no requirement asks for: a per-browser Appearance section (theme, text size, motion in localStorage), public/js/theme-init.js, a <script> in index.html, a dark/light theme override block in base.css, a search box, sticky jump links and a section/card layout with a fully rewritten settings.css. The rows now show the environment and flag values only when they are non-null, so a setting with no env or flag value shows nothing instead of `—`. None of this is explained in the handoff, and it falls outside the spec (see the non-goals). Remove the theme, look and search changes, or split them into their own ticket, and restore the planned columns.

### Suggestions

- **Small race between startSandbox returning and busy++** (`src/features/checks/sandbox.ts`): Check A can return from startSandbox early because `started === key`, but it only increments `busy` in a later microtask. In that gap, a startSandbox call with other domains can see busy === 0 and call SandboxManager.reset(). A's runSandboxed would then start while the sandbox is resetting. One fix is to count a check as busy before awaiting startSandbox, but leave its own reset out of the wait (for example, by tracking a 'claimed' key). The other is to serialise the reset with a promise that run() also awaits.
- **Blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The text 'Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks.' is out of date, because VERIFY_ALLOWED_DOMAINS now applies live. It could say 'save it on the Settings screen, then retry the checks'.
- **'maxTurns and budgets are read per run' only checks maxTurns** (`test/core/runner.test.ts`): The plan's description only asks for maxTurns, but the test name says budgets too. Adding a check that options.maxBudgetUsd follows a maxBudgetUsd getter would make the test do what its name says.
- **`reject` helper boots twice** (`test/core/app.test.ts`): `(await boot(env, flags)).deps && quietly(...)` builds one temp dir that is never used, and then a second one. Simplify it to a single boot.

## Round 2: passed

2026-12-20 16:08:13 UTC · strong (high), opus

The change does what the spec and plan ask. A new config module sets the source order (saved > flag > env > default) and parses flags. Settings are now read where they are used, so saved values apply live except PORT and OPEN_BROWSER. Invalid values are refused both when saved and at start, and the Settings table is back to the planned columns. Last round's blocking UI finding is fixed. The four earlier suggestions are still open, and there are no new findings.

### Acceptance criteria

- ✓ **AC1**: config.ts resolve(); app.test 'a flag beats the environment...' checks env 10, flag 20, source flag, config.env.MAX_TURNS 20; runner.ts passes deps.maxTurns per run
- ✓ **AC2**: app.test: POST 30 gives source saved, restart false and env live; after a restart without flags, reset gives 10 from env. runner.test 'maxTurns and budgets are read per run'. The flag-fallback-on-reset path is covered in config.test (refresh after reset gives 20)
- ✓ **AC3**: app.test MAX_REVIEW_ROUNDS effective null, source default; config.test default case; review reads s.maxRounds ?? 2 via a getter
- ✓ **AC4**: config.ts flagName/parseFlags; config.test case/dash/underscore and last-wins
- ✓ **AC5**: parseFlags errors; config.test and the app.test 'invalid values' reject cases (data-dir message names the environment)
- ✓ **AC6**: checkSettings runs on the merged env; app.test compares the flag message with the env message for equality
- ✓ **AC7**: envSettings POST validates config.merged(candidate) before saveOverride; app.test checks 400, settings.json byte-equal and config.env unchanged for MAX_PARALLEL, RETRO, TIER_BUILD (and TARGET_REPO)
- ✓ **AC8**: PORT/OPEN_BROWSER are read from the `started` snapshot; RESTART_ONLY restart flag; app.test checks the port is unchanged and restart is true for both
- ✓ **AC9**: runner pump reads maxParallelNow(); settingsChanged; runner.test lowering-maxParallel test asserts none aborted and the 4th starts only when 0 are running
- ✓ **AC10**: allowedDomains() getter is passed to createCheckRunner/agentSandbox/capture; sandbox.ts waits for running checks before reset; app.test checks lab.allowedDomains() is live
- ✓ **AC11**: repos.roots/extra getters, repoPicker(targetRepo fn); app.test 'a saved REPO_ROOTS changes the repos offered'
- ✓ **AC12**: core.models getter in runner.ts; /api/models calls models(); runner.test 'models follow the env for new tickets only' (dflt fast:low, strong choice kept)
- ✓ **AC13**: runner.test: old ticket keeps opus/high after the change; a new strong ticket uses some-other-model
- ✓ **AC14**: startServer `checked` appends a Settings screen note naming the saved key; app.test hand-edited settings.json case
- ✓ **AC15**: app.test restart step: config.env.MAX_TURNS is 30 after a restart with no flags
- ✓ **AC16**: GET /api/settings rows have env/flag/saved/effective/source/restart; settings.js shows Environment/Flag columns with — and From with the pill; app.test checks restart only for PORT/OPEN_BROWSER
- ✓ **AC17**: docs/guide/configuration.md rewritten; docs.test checks the order, the flag syntax and restart-only

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts; also checks env is the same object after refresh and DATA_DIR is kept
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: maxTurns getter 5 then 9 (budgets not asserted; the plan's description only asks for maxTurns)
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers all four planned points
- ✓ **app.test: updated settings test (effective/source/restart, allowedDomains live)**: test/core/app.test.ts, the existing settings test updated
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15) and the default source for MAX_REVIEW_ROUNDS
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts (AC5, AC6, AC7, AC14)
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Previous round

- ✓ fixed: **Unplanned Appearance/theme/search UI added; the planned Settings table layout was replaced**: settings.js now has the planned columns (Setting | Value | Environment | Flag | From), shows — for null env and flag values, and uses the planned intro and placeholder. There is no theme-init.js, no theme CSS and no search in the diff.
- ● still open (suggestion): **Small race between startSandbox returning and busy++**
- ● still open (suggestion): **Blocked-host message still says to restart the server**
- ● still open (suggestion): **'maxTurns and budgets are read per run' only checks maxTurns**
- ● still open (suggestion): **`reject` helper boots twice**

### Suggestions

- **Small race between startSandbox returning and busy++** (`src/features/checks/sandbox.ts`): Check A can return from startSandbox early because `started === key`, but it only increments `busy` in a later microtask. In that gap, a startSandbox call with other domains can see busy === 0 and call SandboxManager.reset(). A's runSandboxed would then start while the sandbox is resetting. One fix is to count a check as busy before awaiting startSandbox, but leave its own reset out of the wait (for example, by tracking a 'claimed' key). The other is to serialise the reset with a promise that run() also awaits.
- **Blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The text 'Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks.' is out of date, because VERIFY_ALLOWED_DOMAINS now applies live. It could say 'save it on the Settings screen, then retry the checks'.
- **'maxTurns and budgets are read per run' only checks maxTurns** (`test/core/runner.test.ts`): The plan's description only asks for maxTurns, but the test name says budgets too. Adding a check that options.maxBudgetUsd follows a maxBudgetUsd getter would make the test do what its name says.
- **`reject` helper boots twice** (`test/core/app.test.ts`): `(await boot(env, flags)).deps && quietly(...)` builds one temp dir that is never used, and then a second one. Simplify it to a single boot.

## Round 1: passed

2026-12-20 16:12:49 UTC · strong (high), opus

The change does what the spec and plan ask. The new src/core/config.ts gives the priority order saved > flag > environment > default, parses flags and keeps one `env` object that is updated in place. Each feature now reads its settings when it uses them, through getters, so changes apply without a restart (except PORT and OPEN_BROWSER). Invalid values are refused when saved and at start, and every test the plan names is there and checks what the plan says. The remaining findings are small suggestions: an out-of-date "restart the server" message, the plan prompt keeping the domain list it started with, and a possible race when two checks wait to restart the sandbox.

### Acceptance criteria

- ✓ **AC1**: config.ts createConfig/resolve gives the order saved > flag > env. app.ts startServer parses `flags` and passes MAX_TURNS to createLab through a getter. Tested in app.test "a flag beats the environment..." (source flag, effective 20, config.env.MAX_TURNS 20) and in config.test resolve.
- ✓ **AC2**: settings.ts POST calls config.refresh() and onChange(). runner.ts reads deps.maxTurns for each run. Tested in app.test (30 saved, source saved, restart false; after a restart with no flag a reset gives 10 from the environment) and runner.test "maxTurns and budgets are read per run". The step where a reset falls back to the flag is covered in config.test.
- ✓ **AC3**: resolve returns source "default" when no source has a value. app.test asserts MAX_REVIEW_ROUNDS has effective null and source default. The value 2 is the fallback in the review getter in app.ts.
- ✓ **AC4**: config.ts flagName/parseFlags. config.test "flags match a setting in any case, with - or _, and the last wins".
- ✓ **AC5**: parseFlags rejects unknown names, a missing =value and DATA_DIR. Tested in config.test and in app.test "invalid values..." (each message names the flag; --data-dir also mentions the environment).
- ✓ **AC6**: checkSettings runs on the merged env before listen. app.test asserts the --max-parallel=0 message equals the MAX_PARALLEL=0 environment message.
- ✓ **AC7**: settings.ts POST runs validate(config.merged(candidate)) before saveOverride. app.test checks MAX_PARALLEL=abc, RETRO=maybe, TIER_BUILD=huge:high and TARGET_REPO: each gets a 400 with its message, settings.json is byte-equal and config.env is unchanged.
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot. RESTART_ONLY sets the restart flag. app.test "PORT and OPEN_BROWSER need a restart" checks the port is unchanged and both show restart true. After a restart, PORT comes from the saved file.
- ✓ **AC9**: runner.ts pump reads maxParallelNow() and settingsChanged = pump. runner.test "lowering maxParallel..." checks nothing is aborted and the 4th ticket starts only after all 3 finish.
- ✓ **AC10**: allowedDomains is a function in app.ts, passed by getters to checks, agentSandbox, createCheckRunner and createCaptureRunner (opts.allowedDomains is read per call). startSandbox waits for running checks before it resets. app.test asserts lab.allowedDomains() is ["registry.npmjs.org"] with no restart.
- ✓ **AC11**: repos.roots and repos.extra are getters, and repoPicker takes a function. app.test "a saved REPO_ROOTS changes the repos offered without a restart".
- ✓ **AC12**: core.models is a getter and /api/models calls models(). runner.test "models follow the env for new tickets only" covers the fast:low default and a strong:high choice being kept.
- ✓ **AC13**: The same runner.test: the old ticket still runs opus/high after TIER_BUILD and MODEL_STRONG change, and a new strong ticket uses some-other-model.
- ✓ **AC14**: app.ts `checked` adds a note that the value was saved on the Settings screen, naming settings.json. app.test checks a hand-edited {MAX_PARALLEL:"abc"} file gives a message matching /MAX_PARALLEL/ and /Settings screen/.
- ✓ **AC15**: app.test restarts the server without flags and asserts config.env.MAX_TURNS is still "30".
- ✓ **AC16**: settings.ts list returns env, flag, saved, effective, source and restart. public/js/core/settings.js adds Environment, Flag and From columns. app.test checks every row's keys and that only PORT and OPEN_BROWSER have restart true.
- ✓ **AC17**: docs/guide/configuration.md rewritten with the order, flag syntax, restart-only settings and that ticket overrides cover tier and effort only. Tested in docs.test.

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts, each message checked
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts, including that env is the same object after refresh() and DATA_DIR stays from the environment
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: the getter changes 5→9 and the fake query sees [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts: aborted 0, and the 4th starts only after the 3rd release
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts: covers all four plan points
- ✓ **app.test: update existing settings test (effective/source/restart, allowedDomains live)**: test/core/app.test.ts existing settings test updated, with lab.allowedDomains() asserted
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15) and MAX_REVIEW_ROUNDS default
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts: AC7 POSTs with byte-equal file and unchanged env, AC6 equal message, AC5 three flags, AC14 hand-edited file
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Suggestions

- **Blocked-host message still tells you to restart the server** (`src/features/checks/index.ts`): When the sandbox blocks a host, the check-failed message says "Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." That is now wrong: a saved VERIFY_ALLOWED_DOMAINS applies to the next check (R8). Change the text to something like "save it on the Settings screen, then retry the checks".
- **Plan prompt keeps the allowed domains from when the server started** (`src/features/checks/index.ts`): `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created. The planning agent's instructions therefore keep listing the old hosts after VERIFY_ALLOWED_DOMAINS changes, even though checks and agent sandboxes use the new list. R8 says the next agent run should use the new value. Making `planOutput` a getter on the feature object, or computing it inside `planOutputs()`, would fix this.
- **Two checks waiting for the sandbox can both reset it at the same time** (`src/features/checks/sandbox.ts`): `startSandbox` waits while `busy > 0`. When the last running check ends, every waiter is woken at once. Each waiter then tests `started === key` before `started` has changed, and calls `SandboxManager.reset()`/`initialize` in parallel. A new check with the old domains can also start while a waiter is queued (`started === key` returns at once), so the restart can be put off for a long time. A single in-flight restart promise, or a mutex around reset and initialize, would close the race.

## Round 1: 1 blocking, sent back to the build

2026-12-20 16:19:25 UTC · strong (high), opus

Most of the change matches the spec and plan. The flag parsing, the createConfig priority order, save-time validation, the start-time "saved on the Settings screen" note, the restart-only handling of PORT and OPEN_BROWSER, live MAX_PARALLEL, MAX_TURNS and budgets, live models and tiers for new tickets, the docs, and all the tests the plan names are in place. One gap blocks: AUTO_START and ISSUE_POLL_MIN are still read once at start and are not checked when saved. That breaks R8, R9 and R14 for those two settings.

### Acceptance criteria

- ✓ **AC1**: config.ts createConfig and resolve; app.test "a flag beats the environment..." checks flag 20, source flag and config.env.MAX_TURNS "20"; lab getter `maxTurns`.
- ✓ **AC2**: The app.test flag test does POST 30 (saved, restart false, live env), then a restart, then reset gives 10 from env. config.test covers reset falling back to the flag (20). runner.test "maxTurns and budgets are read per run" checks that the next run uses the new value.
- ✓ **AC3**: app.test checks that MAX_REVIEW_ROUNDS has effective null and source "default"; config.test checks the default source.
- ✓ **AC4**: config.ts parseFlags and flagName; config.test "flags match a setting in any case..."
- ✓ **AC5**: parseFlags errors; config.test checks the messages; app.test "invalid values" checks --no-such-setting, --max-turns and --data-dir (and that the message says environment).
- ✓ **AC6**: checkSettings runs on the merged env; app.test asserts that the --max-parallel=0 message equals the one for env MAX_PARALLEL=0.
- ✓ **AC7**: envSettings POST runs validate(config.merged(next)) before saveOverride; app.test checks MAX_PARALLEL=abc, RETRO=maybe and TIER_BUILD=huge:high for a 400, byte-equal settings.json and unchanged config.env.
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot; RESTART_ONLY gives the restart flag; app.test "PORT and OPEN_BROWSER need a restart" checks the port is unchanged and restart is true for both.
- ✓ **AC9**: runner.ts pump reads maxParallelNow(); settingsChanged is pump; runner.test "lowering maxParallel..." checks nothing is aborted and the 4th starts only once none is running.
- ✓ **AC10**: allowedDomains() getter passed to the check runner, agentSandbox and capture; sandbox busy/idle wait; app.test checks lab.allowedDomains() equals ["registry.npmjs.org"] after the save (the sandbox itself isn't tested, as the plan accepts).
- ✓ **AC11**: repos.roots getter and repoPicker(repos, () => ...); app.test "a saved REPO_ROOTS changes the repos offered without a restart".
- ✓ **AC12**: core.models is a getter; /api/models calls models(); runner.test "models follow the env for new tickets only" (defaults are fast:low, a strong:high choice is kept).
- ✓ **AC13**: runner.test "models follow the env...": the old ticket keeps opus/high, and a new strong ticket uses some-other-model.
- ✓ **AC14**: app.ts checked() appends the note naming the Settings screen and the file; app.test checks a hand-edited {"MAX_PARALLEL":"abc"}. AUTO_START and ISSUE_POLL_MIN get no such note (see the finding).
- ✓ **AC15**: app.test flag test restarts without flags and still sees MAX_TURNS "30".
- ✓ **AC16**: The GET /api/settings rows have env, flag, saved, effective, source and restart; settings.js shows the Environment, Flag and From columns and the pill only when restart is set; app.test checks every row's keys and that only PORT and OPEN_BROWSER have restart true.
- ✓ **AC17**: docs/guide/configuration.md has the numbered order, the flag syntax and the restart-only settings; docs.test checks them.

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts covers each source, the same env object after refresh, and DATA_DIR staying the environment's
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: the getter changes from 5 to 9 between runs and the query sees [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts: aborted stays 0, and the 4th starts only after all 3 are released
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers the defaults, the kept choice, the old ticket keeping opus, and the new MODEL_STRONG
- ✓ **app.test: updated settings test (effective/source/restart, allowedDomains live)**: test/core/app.test.ts first test: new fields and lab.allowedDomains() equals ["registry.npmjs.org"]
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15)
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts: the POST cases with byte-equal file and unchanged env, the flag versus env message, the bad flags, and a hand-edited settings.json
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Blocking

- **AUTO_START and ISSUE_POLL_MIN are not live, not checked on save, and a bad saved value gets no Settings-screen note** (`src/app.ts`): `const autoStart = autoStartSettings(env)` runs once at start. Its plain `enabled` and `pollMin` values are spread into `issues({ autoStart: { ...autoStart, ... } })`. issues/index.ts then reads them as fixed values: `if (!autoStart?.enabled) return` in start() and at line 179, and `setInterval(poll, autoStart.pollMin * 60_000)`. As a result:
- Turning AUTO_START on or off, or changing ISSUE_POLL_MIN, on the Settings screen does nothing until a restart, which breaks R8. Only PORT and OPEN_BROWSER may be restart-only, yet the guide now says every other setting applies live.
- `checkSettings` doesn't call `autoStartSettings`, so saving `AUTO_START=maybe` or `ISSUE_POLL_MIN=abc` returns 200 and is written to settings.json. That breaks R9.
- On the next start, `autoStartSettings` throws outside the `checked()` wrapper, so the message doesn't say the value came from the Settings screen. That breaks R14.

Fix: call `autoStartSettings(env)` inside `checkSettings`. Pass `enabled` and `pollMin` as getters. In issues, check `enabled` on each poll and schedule each poll with `setTimeout` and the current `pollMin`, the way shipping now does. Add the two settings to the app.test "invalid values" cases.

### Suggestions

- **The plan prompt's list of reachable hosts is built once, at start** (`src/features/checks/index.ts`): `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created. After VERIFY_ALLOWED_DOMAINS is saved, the plan and check instructions still tell the agent the old hosts ("Checks have no network" or the old list), while the sandbox uses the new ones. Build it per run if planOutput can be a function, or note the limitation.
- **The blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The checks_failed message for a host the sandbox blocked says "Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." That setting now applies live, so the restart step is wrong. The header comment in src/core/overrides.ts ("like the environment, it is read when the server starts") is out of date too.
- **The sandbox restart can still overlap a check, and the new-domain check can wait indefinitely** (`src/features/checks/sandbox.ts`): `startSandbox` waits only while `busy > 0`. Checks that still use the old key pass `started === key` at once and increment `busy`, so a check waiting for the new domains can be starved for as long as old-key checks keep starting. Also, once `busy` reaches 0, all waiters wake together. Two waiters with different keys can both call `SandboxManager.reset()`. An old-key check that arrives during the reset (when `started` still holds the old key) runs while the sandbox is being reset. A single mutex around the reset, plus making new checks queue behind a pending restart, would close this.

## Round 2: passed

2026-12-20 17:29:38 UTC · strong (high), opus

The change now does what the spec and plan ask. Every source resolves in the planned order, flags are parsed and checked, and saved values apply live except PORT and OPEN_BROWSER. Invalid values are refused on save and at start, with the Settings-screen note. Last round's blocking finding is fixed: checkSettings now calls autoStartSettings, issues reads enabled and pollMin through getters on each poll, and the tests cover both. The three suggestions from last round are still open.

### Acceptance criteria

- ✓ **AC1**: config.ts createConfig/resolve; app.test 'a flag beats the environment...' checks env 10, flag 20, effective 20, source flag and config.env.MAX_TURNS '20'
- ✓ **AC2**: runner.ts reads deps.maxTurns per run; app.test POSTs 30 (saved, restart false, live), resets to the env after a restart without the flag; runner.test 'maxTurns and budgets are read per run'
- ✓ **AC3**: app.test: MAX_REVIEW_ROUNDS effective null, source default; config.test default case
- ✓ **AC4**: config.ts parseFlags/flagName; config.test checks all three spellings and that the last wins
- ✓ **AC5**: parseFlags messages; config.test and app.test 'invalid values' (--no-such-setting, --max-turns, --data-dir naming the environment)
- ✓ **AC6**: checkSettings MAX_PARALLEL; app.test compares the flag message with the env message
- ✓ **AC7**: settings.ts POST validates config.merged(candidate) before saveOverride; app.test checks MAX_PARALLEL=abc, RETRO=maybe and TIER_BUILD=huge:high, with settings.json byte-equal and config.env unchanged
- ✓ **AC8**: PORT and OPEN_BROWSER read from the `started` snapshot; RESTART_ONLY restart flag; app.test 'PORT and OPEN_BROWSER need a restart'
- ✓ **AC9**: runner.ts pump uses maxParallelNow(), settingsChanged=pump; runner.test 'lowering maxParallel...'
- ✓ **AC10**: allowedDomains() getter given to createCheckRunner, the agent sandbox and capture; app.test asserts lab.allowedDomains() is ['registry.npmjs.org']; startSandbox waits for busy checks before a reset
- ✓ **AC11**: repos.roots/extra getters, repoPicker(repos, () => ...); app.test 'a saved REPO_ROOTS changes the repos offered'
- ✓ **AC12**: core.models getter in runner.ts; runner.test 'models follow the env for new tickets only' (fast:low default, strong:high kept)
- ✓ **AC13**: runner.test: old ticket runs opus/high after TIER_BUILD and MODEL_STRONG change; new strong ticket uses some-other-model
- ✓ **AC14**: checked() in app.ts adds the Settings-screen note; app.test hand-edited settings.json (MAX_PARALLEL and AUTO_START)
- ✓ **AC15**: app.test restart step: settings.json and config.env MAX_TURNS still '30'
- ✓ **AC16**: envSettings list returns env/flag/saved/effective/source/restart; settings.js shows the Environment, Flag and From columns; app.test checks every row's keys and restart
- ✓ **AC17**: docs/guide/configuration.md rewritten; docs.test checks the order, the flag syntax and restart-only

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts covers each source, the same env object after refresh, and DATA_DIR staying the environment's
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: the getter changes from 5 to 9 between runs and the query sees [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts: aborted stays 0, and the 4th starts only after all 3 are released
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers the defaults, the kept choice, the old ticket keeping opus, and the new MODEL_STRONG
- ✓ **app.test: updated settings test (effective/source/restart, allowedDomains live)**: test/core/app.test.ts first test: new fields and lab.allowedDomains() equals ["registry.npmjs.org"]
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15)
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts: the POST cases (now also AUTO_START and ISSUE_POLL_MIN) with byte-equal file and unchanged env, the flag versus env message, the bad flags, and a hand-edited settings.json
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Previous round

- ✓ fixed: **AUTO_START and ISSUE_POLL_MIN are not live, not checked on save, and a bad saved value gets no Settings-screen note**: checkSettings now calls autoStartSettings(env), so a bad value is refused on save and gets the checked() note at start. app.ts passes enabled and pollMin as getters, and issues/index.ts checks enabled on each poll and schedules the next poll with setTimeout and the current pollMin. app.test covers AUTO_START=maybe and ISSUE_POLL_MIN=abc on save, and a saved AUTO_START at start.
- ● still open (suggestion): **The plan prompt's list of reachable hosts is built once, at start**: checks/index.ts still sets planOutput: ciPlanOutput(platform, s.allowedDomains ?? []) once, when the feature is created.
- ● still open (suggestion): **The blocked-host message still says to restart the server**: checks/index.ts line 62 still says 'restart the server, then retry the checks'. The overrides.ts header comment still says the file is read when the server starts.
- ● still open (suggestion): **The sandbox restart can still overlap a check, and the new-domain check can wait indefinitely**: startSandbox is unchanged. It waits only on busy > 0, old-key checks still pass started === key and add to busy, waiters all wake together, and there is no mutex around reset/initialize.

### Suggestions

- **The plan prompt's list of reachable hosts is built once, at start** (`src/features/checks/index.ts`): `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created. After VERIFY_ALLOWED_DOMAINS is saved, the plan and check instructions still tell the agent the old hosts ("Checks have no network" or the old list), while the sandbox uses the new ones. Build it per run if planOutput can be a function, or note the limitation.
- **The blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The checks_failed message for a host the sandbox blocked says "Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." That setting now applies live, so the restart step is wrong. The header comment in src/core/overrides.ts ("like the environment, it is read when the server starts") is out of date too.
- **The sandbox restart can still overlap a check, and the new-domain check can wait indefinitely** (`src/features/checks/sandbox.ts`): `startSandbox` waits only while `busy > 0`. Checks that still use the old key pass `started === key` at once and increment `busy`, so a check waiting for the new domains can be starved for as long as old-key checks keep starting. Also, once `busy` reaches 0, all waiters wake together. Two waiters with different keys can both call `SandboxManager.reset()`. An old-key check that arrives during the reset (when `started` still holds the old key) runs while the sandbox is being reset. A single mutex around the reset, plus making new checks queue behind a pending restart, would close this.

## Round 1: 2 blocking, sent back to the build

2026-12-20 17:40:28 UTC · strong (high), opus

The change mostly does what the spec and plan ask. Settings resolve in the order saved > flag > env > default, flags are parsed and checked, invalid saves are refused, and most features now read their options each time they use them. Every named test is present. Two problems block it. The checks feature builds the plan agent's network instructions (`ciPlanOutput`) once, when the feature is created, so a changed `VERIFY_ALLOWED_DOMAINS` doesn't reach the next agent run. And the new live sandbox restart can run twice at once when several checks start after a domain change, which can cut off a check.

### Acceptance criteria

- ✓ **AC1**: `createConfig.resolve` in src/core/config.ts; app.test "a flag beats the environment…" checks env 10, flag 20, effective 20, source flag and `config.env.MAX_TURNS` 20. `createLab` reads `deps.maxTurns` (a getter) per run.
- ✓ **AC2**: envSettings POST runs `saveOverride`, `config.refresh()` and `onChange()`. The app.test flag test checks 30/saved/restart false, then reset to 10 (env) after a restart with no flags. runner.test "maxTurns and budgets are read per run" checks [5, 9].
- ✓ **AC3**: resolve returns source "default". The app.test flag test asserts `MAX_REVIEW_ROUNDS` is [null, "default"], and checkSettings uses the default of 2.
- ✓ **AC4**: `parseFlags`/`flagName` in config.ts; config.test "flags match a setting in any case…".
- ✓ **AC5**: `parseFlags` throws an Unknown flag, needs-a-value or DATA_DIR error. config.test, plus app.test "invalid values…" via `reject()`.
- ✓ **AC6**: `checkSettings` gives the same MAX_PARALLEL message whether the value comes from a flag or the env. app.test asserts the two messages are equal.
- ✓ **AC7**: envSettings POST runs `validate(config.merged(next))` before `saveOverride`. app.test loops over MAX_PARALLEL=abc, RETRO=maybe and TIER_BUILD=huge:high, checking a 400, settings.json byte-equal and config.env unchanged.
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot. restart = RESTART_ONLY && effective !== started. app.test "PORT and OPEN_BROWSER need a restart…" checks that the port is unchanged and restart is true.
- ✓ **AC9**: `pump` uses `maxParallelNow()`, and `settingsChanged: pump`. runner.test "lowering maxParallel…" checks that none is aborted and the 4th starts only when 0 are running.
- ✓ **AC10**: `allowedDomains` is a function, `createCheckRunner` and `createCaptureRunner` read `opts.allowedDomains` per call, and `startSandbox` waits on `busy`. app.test asserts `lab.allowedDomains()` equals ["registry.npmjs.org"]. The concurrent-restart race and the stale planOutput are listed as findings.
- ✓ **AC11**: `repos.roots`/`extra` are getters, and `repoPicker` takes `targetRepo()`. app.test "a saved REPO_ROOTS changes the repos offered without a restart".
- ✓ **AC12**: `core.models` is a getter in runner.ts, and tickets/index.ts calls `ticketModels(…, lab.core.models)` at creation. `/api/models` calls `models()`. runner.test "models follow the env for new tickets only".
- ✓ **AC13**: Same runner.test: the old ticket keeps opus/high, and a new strong ticket uses some-other-model.
- ✓ **AC14**: The `checked()` wrapper in startServer appends the Settings-screen note. app.test writes {"MAX_PARALLEL":"abc"} and matches /MAX_PARALLEL/ and /Settings screen/.
- ✓ **AC15**: The app.test flag test restarts the server and asserts settings.json and `config.env.MAX_TURNS` are still 30.
- ✓ **AC16**: GET /api/settings rows include env, flag, saved, effective, source and restart. public/js/core/settings.js shows Environment, Flag and From columns plus the pill. app.test checks every row's keys and that restart is true only for PORT and OPEN_BROWSER.
- ✓ **AC17**: docs/guide/configuration.md: numbered order, flag syntax, restart-only, ticket covers tier and effort only. docs.test checks them.

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts, which checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts: the same env object after refresh, DATA_DIR from the environment
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: getter changes 5 to 9 and the query sees [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers the default fast:low, strong:high kept, the old ticket keeping opus, and new strong tickets using some-other-model
- ✓ **app.test: update existing settings test (effective/source/restart; allowedDomains() live)**: test/core/app.test.ts, the existing settings test, updated
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15) and MAX_REVIEW_ROUNDS default
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts covers the AC7 cases (plus TARGET_REPO, AUTO_START and ISSUE_POLL_MIN), the AC6 equal message, the AC5 flags and the AC14 hand-edited file
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts: order, `npm start -- --`, PORT/OPEN_BROWSER/restart-only (loose; see suggestion)

### Blocking

- **planOutput copies allowedDomains when the feature is created, so plan and CI-check agents keep the old host list** (`src/features/checks/index.ts`): `planOutput: ciPlanOutput(platform, s.allowedDomains ?? [])` runs once, when the feature is created. Its `instructions` and `checkInstructions` tell the plan agent and the CI-check agent "Checks may reach: …" or "Checks have no network." After `VERIFY_ALLOWED_DOMAINS` is saved, the checks sandbox uses the new hosts, but the next plan run is still told the old list. It may then move steps to "CI only" by mistake. This goes against R8 ("applies to the next … agent run") and plan §3 ("None may copy an option into a local value when the feature is created"). Fix: make `planOutput` a getter on the returned feature object, or have core call a function, so `ciPlanOutput` is built from the current `s.allowedDomains` each time it is read.
- **Sandbox restarts after a domain change are not serialized: concurrent checks can reset or initialize twice and cut a check off** (`src/features/checks/sandbox.ts`): With domains now live, several checks (up to MAX_PARALLEL) can call `startSandbox` with the same new key at the same time. They all wait on `busy`, and when it reaches 0 they all wake. Each sees `started !== key`, and each calls `SandboxManager.reset()` and then `initialize()`. A check that arrives while another is in `init()` (`started === null`) skips both the `busy` wait and the reset and goes straight into a second `init()`. If one init fails or reinitializes after another check has passed `startSandbox` and done `busy++`, that check runs under a sandbox being reset. That is exactly what the plan's risk note says the builder must prevent ("make sure a running check is not cut off"). Before this change the key never changed at runtime off Windows, so this race could not happen. Fix: serialize `startSandbox` behind one in-flight promise (for example, chain every call on a module-level promise and re-check `started === key` after acquiring it). Optionally count a check as busy from the moment it passes `startSandbox`.

### Suggestions

- **Blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The checks_failed message says "Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." A saved value now applies without a restart (R8), so this tells the user to do an unneeded step. Change it to say: save it on the Settings screen, then retry the checks.
- **New 500-character cap on TEST_PATTERNS/SECURITY_PATTERNS is outside the plan** (`src/core/pattern.ts`): `userRegExp` rejects any pattern longer than 500 characters. Neither the spec nor the plan asks for this, and the non-goals rule out changing a setting's meaning. A long pattern that worked before will now stop the server at start. Either drop the cap or note it in the configuration guide and the handoff.
- **Saved-key note builds a regex from unescaped settings.json keys** (`src/app.ts`): `new RegExp(`\\b${k}\\b`)` uses each key in a hand-edited settings.json. A key containing regex metacharacters (for example `(`) throws a SyntaxError, which replaces the real validation message at start. Escape the key, or match on word boundaries without a regex.
- **Docs test checks PORT, OPEN_BROWSER and 'restart-only' only separately** (`test/docs/docs.test.ts`): The assertion `/PORT/ && /OPEN_BROWSER/ && /restart-only/` would pass even if the guide named other settings as restart-only, because both names already appear in the settings table. Asserting the sentence that ties them together (for example `/Only `PORT` and `OPEN_BROWSER` are restart-only/`) would check what the plan describes.

## Round 2: passed

2026-12-20 17:42:45 UTC · strong (high), opus

The change meets the spec and the plan. Settings now resolve in the order saved, then flag, then environment, then default, and a saved value applies live. Invalid values are refused on save and at start. The Settings screen and the configuration guide match the plan. Both blocking findings from the last round are fixed: the CI plan output is now a getter that core reads on every call, and sandbox starts and restarts run one at a time, waiting until no check is running. The four suggestions from last round are still open, and there is one new small suggestion.

### Acceptance criteria

- ✓ **AC1**: src/core/config.ts resolve/createConfig; test/core/app.test.ts 'a flag beats the environment…' checks [env, flag, saved, effective, source] = [10, 20, null, 20, flag] and config.env.MAX_TURNS is 20; config.test resolve
- ✓ **AC2**: app.test: a POST of 30 gives effective 30, source saved, restart false; a reset after restart falls back to env 10. runner.test 'maxTurns and budgets are read per run' gives [5, 9]. createLab reads deps.maxTurns for each run
- ✓ **AC3**: app.test: MAX_REVIEW_ROUNDS has effective null and source default; config.test default case
- ✓ **AC4**: parseFlags/flagName in src/core/config.ts; config.test covers all three spellings and the last-wins case
- ✓ **AC5**: parseFlags error messages; config.test and app.test 'invalid values' check --no-such-setting, --max-turns, and --data-dir with its environment hint
- ✓ **AC6**: checkSettings uses the same MAX_PARALLEL message; app.test asserts the flag's message equals the environment's message
- ✓ **AC7**: envSettings POST runs validate(config.merged(next)) before saveOverride; app.test checks MAX_PARALLEL=abc, RETRO=maybe and TIER_BUILD=huge:high: each gets a 400, settings.json is byte-equal, and config.env is unchanged
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot; restart = RESTART_ONLY && effective !== started; app.test 'PORT and OPEN_BROWSER need a restart'
- ✓ **AC9**: pump reads maxParallelNow() each time and settingsChanged = pump; runner.test 'lowering maxParallel…' checks that none is aborted and the 4th starts only after all 3 finish
- ✓ **AC10**: allowedDomains() is a getter passed to createCheckRunner, the capture runner, agentSandbox and planOutput. The sandbox serializes restarts (inTurn) and waits while busy > 0, so a running check is not cut off. app.test asserts lab.allowedDomains() is live
- ✓ **AC11**: repos.roots and repos.extra are getters, and repoPicker takes a function; app.test 'a saved REPO_ROOTS…'
- ✓ **AC12**: core.models is a getter over deps.env; runner.test 'models follow the env…' covers the dflt ticket on fast:low and the strong ticket on strong:high
- ✓ **AC13**: runner.test: the old ticket keeps opus with effort high, and the new strong ticket uses some-other-model
- ✓ **AC14**: The `checked` wrapper in startServer adds the Settings-screen note; app.test checks a hand-edited {MAX_PARALLEL:'abc'} against /MAX_PARALLEL/ and /Settings screen/
- ✓ **AC15**: app.test restart step: after a restart with no flags, config.env.MAX_TURNS is still 30
- ✓ **AC16**: GET /api/settings returns env, flag, saved, effective, source and restart; public/js/core/settings.js shows the Environment, Flag and From columns; app.test checks every row's keys and that restart is true only for PORT and OPEN_BROWSER
- ✓ **AC17**: docs/guide/configuration.md has the numbered order, the flag syntax and the restart-only settings; the docs.test ordering assertion

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts, which checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts: env is the same object after refresh, and DATA_DIR comes from the environment
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: the getter changes from 5 to 9 and the query sees [5, 9]
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers the fast:low default, the kept strong:high choice, the old ticket keeping opus, and new strong tickets using some-other-model
- ✓ **app.test: update existing settings test (effective/source/restart; allowedDomains() live)**: test/core/app.test.ts, the existing settings test, updated
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step (AC15) and the MAX_REVIEW_ROUNDS default
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts covers the AC7 cases (plus TARGET_REPO, AUTO_START and ISSUE_POLL_MIN), the AC6 equal-message check, the AC5 flags and the AC14 hand-edited file
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts checks the order, `npm start -- --` and PORT/OPEN_BROWSER/restart-only (loosely; see the earlier suggestion)

### Previous round

- ✓ fixed: **planOutput copies allowedDomains when the feature is created, so plan and CI-check agents keep the old host list**: checks/index.ts now has `get planOutput() { return ciPlanOutput(platform, s.allowedDomains ?? []); }`, and core.planOutputs() reads f.planOutput on each call (runner.ts:199). This is tested in test/features/checks/plan-output.test.ts.
- ✓ fixed: **Sandbox restarts after a domain change are not serialized: concurrent checks can reset or initialize twice and cut a check off**: startSandbox and startSandboxBusy now chain on one module-level `turn` promise. startNow waits for busy to reach 0 and re-checks `started === key` before reset. busy++ happens inside the same turn, before the check runs, so no restart can come between start and run.
- ● still open (suggestion): **Blocked-host message still says to restart the server**
- ● still open (suggestion): **New 500-character cap on TEST_PATTERNS/SECURITY_PATTERNS is outside the plan**
- ● still open (suggestion): **Saved-key note builds a regex from unescaped settings.json keys**
- ● still open (suggestion): **Docs test checks PORT, OPEN_BROWSER and 'restart-only' only separately**

### Suggestions

- **New planOutput test is in its own file instead of the checks feature's test file** (`test/features/checks/plan-output.test.ts`): CLAUDE.md says to add new tests to the feature's existing test file (here test/features/checks/checks.test.ts), not a new file. The test is small and needs no shared setup, so it can move into checks.test.ts as it is.
- **Blocked-host message still says to restart the server** (`src/features/checks/index.ts`): The checks_failed message says "Add the host to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." A saved value now applies without a restart (R8), so this tells the user to do an unneeded step. Change it to say: save it on the Settings screen, then retry the checks.
- **New 500-character cap on TEST_PATTERNS/SECURITY_PATTERNS is outside the plan** (`src/core/pattern.ts`): `userRegExp` rejects any pattern longer than 500 characters. Neither the spec nor the plan asks for this, and the non-goals rule out changing a setting's meaning. A long pattern that worked before will now stop the server at start. Either drop the cap or note it in the configuration guide and the handoff.
- **Saved-key note builds a regex from unescaped settings.json keys** (`src/app.ts`): `new RegExp(`\\b${k}\\b`)` uses each key in a hand-edited settings.json. A key containing regex metacharacters (for example `(`) throws a SyntaxError, which replaces the real validation message at start. Escape the key, or match on word boundaries without a regex.
- **Docs test checks PORT, OPEN_BROWSER and 'restart-only' only separately** (`test/docs/docs.test.ts`): The assertion `/PORT/ && /OPEN_BROWSER/ && /restart-only/` would pass even if the guide named other settings as restart-only, because both names already appear in the settings table. Asserting the sentence that ties them together (for example `/Only `PORT` and `OPEN_BROWSER` are restart-only/`) would check what the plan describes.

## Round 1: passed

2026-12-20 17:49:23 UTC · strong (high), opus

The change does what the spec and plan ask. Settings resolve in the order saved > flag > environment > default through one shared object that updates in place. Flags are parsed and checked, and invalid values are refused both when saved and at start. Every feature now reads its options when it uses them, so only PORT and OPEN_BROWSER need a restart. All 17 acceptance criteria and every test the plan names are present; the remaining findings are small suggestions.

### Acceptance criteria

- ✓ **AC1**: src/core/config.ts createConfig/resolve. Covered by app.test "a flag beats the environment..." (env 10, flag 20 → effective 20, source flag, config.env.MAX_TURNS "20") and config.test resolve. The runner reads deps.maxTurns on each run.
- ✓ **AC2**: envSettings POST runs config.refresh() so config.env updates in place. app.test checks that saving 30 shows source saved with restart false, and that a reset after restarting without the flag gives 10 from env. config.test checks that a reset falls back to the flag's 20. runner.test "maxTurns and budgets are read per run" checks that the next run uses the new value.
- ✓ **AC3**: app.test checks that MAX_REVIEW_ROUNDS has source default and effective null. In app.ts, review reads `Number(env.MAX_REVIEW_ROUNDS ?? 2)`. config.test also asserts the default source.
- ✓ **AC4**: parseFlags/flagName in config.ts. config.test "flags match a setting in any case..." covers the three spellings, last-wins with 7, and `--x=` giving "".
- ✓ **AC5**: parseFlags throws for an unknown flag, a missing value, DATA_DIR and a bare argument. Tested in config.test and in app.test "invalid values..."; the --data-dir message matches /--data-dir.*environment/.
- ✓ **AC6**: checkSettings runs on the merged env at start. app.test asserts that `--max-parallel=0` gives exactly the same message as env MAX_PARALLEL=0.
- ✓ **AC7**: envSettings POST runs validate(config.merged(candidate)) before saveOverride. app.test checks MAX_PARALLEL=abc, RETRO=maybe, TIER_BUILD=huge:high and others: each returns 400 with its message, settings.json stays byte-equal and the config.env snapshot is unchanged.
- ✓ **AC8**: PORT and OPEN_BROWSER are read from the `started` snapshot, and restart = RESTART_ONLY && effective !== started. app.test "PORT and OPEN_BROWSER need a restart" checks that the port is unchanged and both show restart true. A restart re-reads the saved file.
- ✓ **AC9**: In runner.ts, pump reads maxParallelNow() and settingsChanged is pump. runner.test "lowering maxParallel..." checks that none is aborted and the 4th starts only once all 3 have finished.
- ✓ **AC10**: allowedDomains() is a getter, read on each call by createCheckRunner, the capture runner and the agent sandbox. In sandbox.ts, a restart waits while busy>0, so a running check is not cut off. app.test asserts that lab.allowedDomains() equals ["registry.npmjs.org"] after the save.
- ✓ **AC11**: repos.roots and repos.extra are getters, and repoPicker takes a function. app.test "a saved REPO_ROOTS changes the repos offered without a restart".
- ✓ **AC12**: core.models is a getter that calls modelSettings on the live env, and /api/models calls models(). runner.test "models follow the env for new tickets only" checks that the default is fast:low and that a strong:high choice is kept.
- ✓ **AC13**: Same runner.test: the "old" ticket still runs on opus/high after TIER_BUILD and MODEL_STRONG change, and a new strong ticket uses some-other-model.
- ✓ **AC14**: app.ts `checked()` adds the "value was saved on the Settings screen" note. app.test writes {"MAX_PARALLEL":"abc"} by hand and asserts /MAX_PARALLEL/ and /Settings screen/.
- ✓ **AC15**: app.test restarts with no flags and asserts that config.env.MAX_TURNS is "30" and the file still holds it.
- ✓ **AC16**: GET /api/settings returns env, flag, saved, effective, source and restart for every row; settings.js shows the Environment, Flag and From columns. app.test checks the keys on every row and that restart is true only for PORT and OPEN_BROWSER.
- ✓ **AC17**: docs/guide/configuration.md lists the order, the flag syntax and the restart-only settings. The docs.test "the configuration guide states the priority order..." checks them.

### Planned tests

- ✓ **config.test: flags match a setting in any case, with - or _, and the last wins**: test/core/config.test.ts
- ✓ **config.test: flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument**: test/core/config.test.ts, checks each message
- ✓ **config.test: resolve: saved beats flag beats env, else default**: test/core/config.test.ts; asserts the same env object after refresh and that DATA_DIR keeps the environment's value
- ✓ **runner.test: maxTurns and budgets are read per run**: test/core/runner.test.ts: maxTurns 5 then 9 (budgets not asserted; the plan only names maxTurns)
- ✓ **runner.test: lowering maxParallel stops no running ticket and starts none until under the limit**: test/core/runner.test.ts
- ✓ **runner.test: models follow the env for new tickets only**: test/core/runner.test.ts covers all four bullets
- ✓ **app.test: updated settings test (effective/source/restart, lab.allowedDomains live)**: test/core/app.test.ts existing settings test
- ✓ **app.test: a flag beats the environment, a saved value beats the flag at once, and reset falls back**: test/core/app.test.ts, including the restart step for AC15
- ✓ **app.test: invalid values are refused, on save and at start**: test/core/app.test.ts covers AC5, AC6, AC7 and AC14
- ✓ **app.test: PORT and OPEN_BROWSER need a restart; every other setting applies live**: test/core/app.test.ts
- ✓ **app.test: a saved REPO_ROOTS changes the repos offered without a restart**: test/core/app.test.ts
- ✓ **docs.test: the configuration guide states the priority order, the flag syntax and the restart-only settings**: test/docs/docs.test.ts

### Suggestions

- **Blocked-host message still tells the user to restart the server** (`src/features/checks/index.ts`): When the sandbox blocks a host, the error still says "Add the host... to VERIFY_ALLOWED_DOMAINS, restart the server, then retry the checks." Under R8 a value saved on the Settings screen applies at once, so this text is now wrong. It should say to save the host on the Settings screen and retry.
- **New userRegExp adds a character whitelist and length cap the plan did not ask for** (`src/core/pattern.ts`): The plan asked only for `new RegExp` on each TEST_PATTERNS entry. userRegExp also refuses patterns longer than 500 characters or containing non-ASCII characters, in TEST_PATTERNS and SECURITY_PATTERNS. That changes what those settings accept, and the spec lists changing a setting's meaning as a non-goal. The rule is reasonable hardening, but the handoff should mention it, or the guide should document it.
- **New test file instead of the existing checks test file** (`test/features/checks/plan-output.test.ts`): CLAUDE.md says new tests go into the feature's existing test file. test/features/checks/checks.test.ts exists, so this extra test belongs there.
- **"maxTurns and budgets are read per run" only checks maxTurns** (`test/core/runner.test.ts`): The plan's description only requires the new maxTurns, so the test meets the plan. The title also promises budgets, though. Asserting `options.maxBudgetUsd` across a getter change would make the title true.
