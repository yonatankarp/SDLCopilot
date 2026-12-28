# Configuration

Every setting takes its value from the first of these that has one:

1. **A ticket's own choice**: only a phase's tier and effort (chosen in the new-ticket form). No other setting can be set per ticket.
2. **The Settings screen**: a value saved in the app, kept in `DATA_DIR/settings.json` between runs. **Use environment** (or **Use flag**, **Use default**) removes it.
3. **An `npm start` flag**: `npm start -- --max-turns=5` (or `npm run dev -- --max-turns=5`).
4. **The environment variable**: `REPO_ROOTS=~/code npm start`.
5. **The default**.

The Settings screen groups the settings into sections down the side (General, Agent runs, Budget, Checks and review, Pull requests, Issues, Agents, Models); **Search settings** finds one in any section, and a section's blue count is how many values are saved there. Each setting has the control its value needs: a number with its unit, a switch for on and off, a list you add to and remove from, a choice, or a phase's tier and effort. A change saves when you press Enter or leave the box, and at once for a switch or a choice. Under each setting: its name, where its value comes from (**Saved**, **Flag**, **Environment** or **Default**), and the flag's or environment's value a saved one is used over; **Use environment** (or **Use flag**, **Use default**) removes the saved value. Where a setting matters to a feature, that feature's page says so.

**Flags** are given after `--`, as `--name=value`. The name is the setting's name in any case, and `-` and `_` count the same: `--max-turns=5`, `--MAX_TURNS=5` and `--max_turns=5` all set `MAX_TURNS`. `--name=` sets an empty value; if a setting is given twice, the last wins. The server refuses to start on an unknown setting, a flag without `=value`, or `--data-dir`. Without the `--` (`npm start --max-turns=5`) npm keeps the flag for itself and the lab doesn't read it.

**Changes apply while the server runs**: a value saved or reset on the Settings screen is used by the next agent run, check, review round, pull-request look, ticket started or new-ticket form. Work already running keeps the values it started with (lowering `MAX_PARALLEL` stops no running ticket). Only `PORT` and `OPEN_BROWSER` are restart-only: the Settings screen shows **Restart to apply** for them until you restart. Changes to `TIER_<PHASE>` and `MODEL_*` apply to tickets created afterwards; existing tickets keep what they recorded.

An invalid value is refused: on the Settings screen the setting's message shows under it, the value you typed stays in the box to fix, and nothing changes; in a flag, the environment or a hand-edited `settings.json` the server doesn't start. `DATA_DIR` can only be set in the environment, since it says where `settings.json` is.

| Env var | Default | Meaning |
|---|---|---|
| `REPO_ROOTS` | `~/Projects` | Comma-separated folders searched (3 levels down) for git repos you can pick. Only these, GitHub clones and `TARGET_REPO` can be chosen. Each ticket gets its own branch and worktree; the repo's checkout is never touched. |
| `TARGET_REPO` | (none) | One more repo to offer, preselected in the form |
| `DATA_DIR` | `~/.sdlcopilot` | SQLite database, worktrees, the API token's hash |
| `PORT` | `3457` | Bound to 127.0.0.1 only |
| `OPEN_BROWSER` | (off) | `1`: on the first start, open the token link in your default browser |
| `MAX_TURNS` | `80` | Per run (planning, each revision and the build are separate runs). The review stops at 40 turns, the plan check at 25 and the retro at 5, whatever this says |
| `LOOP_LIMIT` | `3` | Times one run may repeat the same failing command (same exit code and output, timings ignored) or undo the same edit before the lab stops it; the ticket waits at **Decision needed** with the reason, and a reply sends it back to work. `0` turns it off; otherwise a whole number of 2 or more. Applies from the next run, without a restart |
| `MAX_BUDGET_USD` | `5` | Per run of every phase except the build (spec, plan, plan check, review); the SDK stops the agent past this. $5 lets an Opus review finish. Must be a positive number, or the server doesn't start |
| `MAX_BUILD_BUDGET_USD` | `MAX_BUDGET_USD`'s value | Per run in the build's session: the build, fixes after checks or review, pull-request runs and your follow-ups. Must be a positive number, or the server doesn't start |
| `MAX_TICKET_USD` | `20` | What one ticket may spend in total, across all phases and runs. Real tickets have cost $0.54 to $11.95. When it reaches the cap the lab starts no run on its own, cuts the last run's budget to what's left, and the ticket waits in "Needs you" (Cost cap reached). **Continue** runs the held run once (after a restart too), a reply sends your message instead, **Cancel** ends it. Runs you start (replies, approvals, Continue) always run. The card shows cost / cap. Must be a positive number, or the server doesn't start |
| `MAX_PARALLEL` | `3` | Tickets whose agent runs at once; a ticket waiting for you doesn't count |
| `VERIFY_ALLOWED_DOMAINS` | (none) | Comma-separated hosts checks, and the agent's sandboxed Bash, may reach (e.g. `registry.npmjs.org,repo.maven.apache.org`); none means no network. See [Checks](checks.md) for Gradle's list |
| `CHECK_TIMEOUT_MIN` | `15` | Per check run |
| `MAX_FIX_ROUNDS` | `3` | Fix runs after failing checks, before the ticket waits for you; the last one runs on the plan's model |
| `TIER_SPEC`, `TIER_PLAN`, `TIER_PLANCHECK`, `TIER_TESTS`, `TIER_BUILD`, `TIER_REVIEW`, `TIER_SECURITY`, `TIER_RETRO` | `strong:high`, except `TIER_TESTS` and `TIER_BUILD` `balanced:medium` and `TIER_RETRO` `balanced:medium` | Default `tier:effort` per phase (tiers: strong, balanced, fast; effort: low, medium, high, xhigh, max). A ticket can override them in the form. `TIER_PLANCHECK` is the plan check, `TIER_TESTS` the test step that writes the tests before the build, `TIER_SECURITY` the security review |
| `PR_POLL_MIN` | `3` | Minutes between looks at open pull requests: CI, conflicts, review comments, merge |
| `MAX_PR_RUNS` | `3` | Agent runs the lab starts for one open pull request (CI fixes, comments, conflicts) since your last message; then it waits for you |
| `AUTO_START` | `off` | `on` makes the lab start issues on its own: every open issue labelled `agent: ready`, by an owner, member or collaborator, not blocked by an open issue, and with nobody on it already (an open pull request that closes it, or assigned to others and not to you), in the GitHub repos you can pick. Oldest first, with at most `MAX_PARALLEL` auto-started tickets in flight (until their PR opens, they end or stop). The ticket is the same as one picked in the new-ticket dialog with every option at its default |
| `ISSUE_POLL_MIN` | `5` | Minutes between looks for `agent: ready` issues (only with `AUTO_START=on`) |
| `MAIN_CI_WATCH_MIN` | `120` | Minutes after a lab merge that the lab waits for CI to start on the merge commit (or for GitHub to answer) before it stops watching. Checks still running are watched for up to 24 hours |
| `RETRO` | `on` | `off` turns off the retro after a merge, which proposes changes to the repo's instructions ([Instruction proposals](instruction-proposals.md)); applies to all repositories. `TIER_RETRO` sets its model |
| `MEMORY` | `on` | `off` turns off the repo memory: findings and friction of merged tickets shown to later spec, plan and build sessions in the same repo ([Repo memory](memory.md)). Applies at once |
| `RISKY_PATHS` | `.github/**, src/features/ship/risky.ts, src/core/permissions.ts, src/core/sandbox.ts, src/features/checks/sandbox.ts, src/core/runner.ts, src/core/web/guard.ts, src/core/git.ts` | Comma-separated globs (`*` within a folder, `**` across folders, `?` one character) matched against repo-relative paths. A pull request that changes a matching file (a rename counts by its old and new path) is not merged by the lab: it waits for you at **Ready to merge** ([Shipping](shipping.md)). Setting it, even to an empty value, replaces the default; empty turns the hold off. Applies to every repository |
| `MERGE_METHOD` | `merge` | How the lab merges a pull request once its CI is green (or when you click **Merge** on a held one): `merge`, `squash` or `rebase`, as `gh pr merge` does. Pick one the repository allows. Applies to every repository |
| `MAX_REVIEW_ROUNDS` | `2` | Fix runs after a review with blocking findings, before the ticket waits for you |
| `MAX_SECURITY_ROUNDS` | `2` | Fix runs after a security review with blocking findings, before the ticket waits for you ([Review](review.md#security-review)) |
| `TEST_PATTERNS` | (built in) | Comma-separated regular expressions for test files, matched against the path in the repo; a fix run that changes one asks you (its sandboxed Bash can't write them), except a test file it must resolve a merge conflict in |
| `SECURITY_PATTERNS` | (built in) | Comma-separated regular expressions matched against a change's diff. A match starts the security review. The built-in ones cover permissions and tool access, shell and processes, path traversal (`../` outside imports and links), auth and secrets (tokens, keys, passwords; not `author` or token counts), and network calls. Setting it replaces them |
| `MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST` | `opus`, `sonnet`, `haiku` | The model each tier runs on: an alias or a full model id |
| `AGENT_SPEC`, `AGENT_PLAN`, `AGENT_PLANCHECK`, `AGENT_TESTS`, `AGENT_BUILD`, `AGENT_REVIEW`, `AGENT_SECURITY`, `AGENT_RETRO` | `claude` | The agent that runs each phase: `claude` or `codex`. Applies to the next run of the phase, on tickets already going too. Codex is refused for a phase it can't be held to, with what is missing: today it can do `AGENT_REVIEW` and `AGENT_SECURITY` ([Reviews by Codex](agents.md)) |
| `CODEX_MODEL` | `gpt-6-luna` | The model Codex runs on, whatever the phase's tier. Only a model the lab knows the price of, so that it can stop a run at its budget |
| `LAB_DISPLAY` | (random) | Linux only: the virtual display number for the [visual check](visual-check.md), added to 90 (`LAB_DISPLAY=5` uses `:95`). Set it when the random one clashes with a display you use. Environment only |

To keep tickets from the old data folder, see [Upgrading](upgrading.md).
