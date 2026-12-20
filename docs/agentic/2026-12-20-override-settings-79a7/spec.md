# Spec: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

People who run the lab set its behaviour with environment variables. They can also save values on the Settings screen, but a saved value only takes effect after a server restart ("Restart to apply"). There is no way to pass settings on the `npm start` command line, and the priority between the sources is not stated in one place. Changing a limit, budget or model while the lab runs should be quick and should be kept between runs. The priority must be clear: the ticket's own choice, then Settings, then `npm start` flags, then environment variables.

## Requirements

**Priority order**

R1. Each setting's effective value comes from the first source that has one, in this order:
1. The ticket's own choice. This applies only to a phase's tier and effort (see R10).
2. The value saved on the Settings screen.
3. A flag given to `npm start` or `npm run dev` (see R4).
4. The environment variable.
5. The built-in default.

R2. This order covers every setting on the Settings screen, including the `TIER_<PHASE>` settings. `DATA_DIR` is the only exception: it can be set only as an environment variable, because it says where saved settings are kept.

R3. Values saved on the Settings screen are kept between server runs, as they are today. Saving or resetting a value never changes the environment or the command line.

**`npm start` flags**

R4. You can give any setting as a flag after `--`, for example `npm start -- --max-turns=5`, or the same with `npm run dev`. The flag name is the setting name, without regard to case, and `-` and `_` count as the same character. So `--max-turns=5`, `--MAX_TURNS=5` and `--max_turns=5` all set `MAX_TURNS`.

R5. A flag must have the form `--name=value`. `--name=` sets an empty value, the same as an environment variable set to an empty string. If a setting is given more than once, the last one wins.

R6. The server refuses to start, with a message that names the bad flag, if a flag:
- is not a known setting,
- has no `=value`, or
- is `DATA_DIR` (the message says to set it as an environment variable).

R7. A flag value that is not valid for its setting, such as `--max-parallel=0`, stops the server at start with the same message an invalid environment variable gives today.

**Changes take effect while the server runs**

R8. A value saved or reset on the Settings screen takes effect without a restart, except for the restart-only settings `PORT` and `OPEN_BROWSER`. "Takes effect" means the next thing that uses the setting uses the new value: the next agent run, check run, review round, PR poll, ticket started, new-ticket form shown, or retro. Work already running keeps the values it started with. Examples:
- Lowering `MAX_PARALLEL` does not stop tickets that are already running. It only limits how many start from then on.
- Changing `VERIFY_ALLOWED_DOMAINS` applies to the next check, capture or agent run.
- Changing `REPO_ROOTS` or `TARGET_REPO` changes the repos offered from the next time the repo list is loaded.

R9. Saving an invalid value on the Settings screen is refused. The value is not stored, the effective value does not change, and the screen shows the same message an invalid environment variable gives at start. Examples: a value that is not a number where a number is needed, `RETRO` other than on or off, a `TARGET_REPO` that is not a git repo, or a `TIER_<PHASE>` with an unknown tier or effort.

**Ticket**

R10. A ticket's per-phase tier and effort, chosen when it is created, beat `TIER_<PHASE>` from every other source, before and after any Settings change. No other setting can be overridden per ticket.

R11. Changes to `TIER_<PHASE>` and to `MODEL_STRONG`, `MODEL_BALANCED` and `MODEL_FAST` apply to tickets created after the change, including the defaults the new-ticket form shows. Existing tickets keep the tier, effort and model they recorded.

**Settings screen**

R12. For each setting, the Settings screen shows:
- the environment variable's value,
- the `npm start` flag's value,
- the saved value,
- the effective value and which source it comes from (ticket aside), and
- for `PORT` and `OPEN_BROWSER` only, "Restart to apply" when the effective value differs from the one the server started with.

Live settings never show "Restart to apply".

R13. Resetting a saved value removes it. The effective value then falls back to the flag, then the environment variable, then the default. The fallback follows R8: it takes effect live, except for restart-only settings.

**Start-up errors and docs**

R14. If the saved-settings file cannot be read at start, the server still refuses to start and names the file, as it does today. If a saved value in the file is invalid (for example the file was edited by hand), the server also refuses to start, names the setting, and says the value came from the Settings screen.

R15. The configuration guide documents the priority order, the flag syntax, which settings are restart-only, and that ticket overrides cover tier and effort only.

## Acceptance criteria

AC1. Given `MAX_TURNS=10` in the environment, when the server is started with `npm start -- --max-turns=20` and nothing is saved, then runs use 20 turns and the Settings screen shows source "flag".

AC2. Given AC1's setup, when `MAX_TURNS=30` is saved on the Settings screen, then the next agent run uses 30 turns without a restart, the source shows "saved", and there is no "Restart to apply". When that value is then reset, the next run uses 20 (the flag). When the server is then restarted with no flag, runs use 10 (the environment).

AC3. Given nothing set anywhere for `MAX_REVIEW_ROUNDS`, then the default of 2 applies and the source shows "default".

AC4. Given `npm start -- --MAX_TURNS=5`, `--max_turns=5` or `--max-turns=5`, then each one sets `MAX_TURNS` to 5. Given `--max-turns=5 --max-turns=7`, then 7 applies.

AC5. When the server is started with `--no-such-setting=1`, `--max-turns` (no `=`), or `--data-dir=/tmp/x`, then it refuses to start, and the message names the flag. For `--data-dir`, the message also says to use the environment variable.

AC6. When the server is started with `--max-parallel=0`, then it refuses to start with the same message `MAX_PARALLEL=0` in the environment gives.

AC7. Given a running server, when `MAX_PARALLEL=abc`, `RETRO=maybe`, or `TIER_BUILD=huge:high` is saved on the Settings screen, then the save is refused with that setting's validation message. `settings.json` is unchanged, and the effective value is unchanged.

AC8. Given a running server, when `PORT` is saved with a different value, then the server keeps listening on its current port, `PORT` shows "Restart to apply", and the new port is used after a restart. The same applies to `OPEN_BROWSER`.

AC9. Given 3 tickets running and `MAX_PARALLEL=3`, when `MAX_PARALLEL=1` is saved, then none of the 3 is stopped, and no further ticket starts until fewer than 1 is running.

AC10. Given a running server, when `VERIFY_ALLOWED_DOMAINS` is saved as `registry.npmjs.org`, then the next check can reach that host without a restart, and a check already running is not affected.

AC11. Given a running server, when `REPO_ROOTS` is saved with another folder, then the repo picker lists that folder's repos the next time it is opened, without a restart.

AC12. Given `TIER_BUILD=fast:low` saved, when a ticket is created with build set to strong:high on the form, then its build runs on strong:high. A ticket created with the form's defaults shows fast:low as the default and builds on fast:low.

AC13. Given an existing ticket recorded with build on strong:high and model opus, when `TIER_BUILD=fast:low` and `MODEL_STRONG=some-other-model` are saved, then that ticket's later build runs still use strong:high and opus. A ticket created after the change shows fast:low as its build default, and its strong-tier phases use some-other-model.

AC14. Given `settings.json` holds `"MAX_PARALLEL": "abc"` (edited by hand), when the server starts, then it refuses to start, names `MAX_PARALLEL`, and says the value came from the Settings screen.

AC15. Given `settings.json` holds `"MAX_TURNS": "30"`, when the server restarts, then 30 still applies. Saved settings persist between runs.

AC16. The Settings screen shows, for every setting, the environment, flag, saved and effective values and the effective value's source. Only `PORT` and `OPEN_BROWSER` can ever show "Restart to apply".

AC17. The configuration guide states the order: ticket (tier and effort only), Settings, `npm start` flags, environment variables, default. It also states the flag syntax and the restart-only settings.

## Non-goals

- Overriding per ticket any setting other than a phase's tier and effort.
- Settings given to `npm start` without the `--` (for example `npm start --max-turns=5`). npm keeps these as its own config, and they are not read.
- Setting `DATA_DIR` anywhere but the environment.
- Changing settings that are already running: an in-flight agent run, check, or review round keeps its values.
- Moving existing tickets to a new tier, effort or model when the defaults change.
- Adding new settings or changing any setting's default or meaning.

## Open questions

None
