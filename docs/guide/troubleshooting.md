# Troubleshooting

## What it does

Fixes for common problems. Each entry starts with what you see, quoted as the lab writes it.

## When it happens

When something doesn't work.

## Starting the lab

- **The page says "This browser has no key for SDLCopilot"** (a new browser, or one that lost its key): run `npm run link` in the lab's folder. It makes a new key and opens the lab with it; the server picks it up without a restart. Your other browsers stay signed in.

  ![The page without a key](../images/no-key.png)
- **You want to sign every browser out**: stop the lab, delete `token-hash` in the data folder (`~/.sdlcopilot` unless you set `DATA_DIR`) and start it again. It prints a new link, and the old keys stop working. You can't sign out just one browser.
- **Missing sandbox prerequisites:** the server says what is missing and doesn't start. See [Getting started](getting-started.md). On Ubuntu 24.04 also run `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`.
- **Every run fails at once with an authentication error:** the agent can't reach Claude. Run `claude` once in a terminal and log in, or set `ANTHROPIC_API_KEY` before `npm start`.

## Checks

- **"The check failed because the sandbox blocked … in VERIFY_ALLOWED_DOMAINS"**: the check tried to reach a host that isn't allowed, usually a package registry. Add the host the message names to `VERIFY_ALLOWED_DOMAINS` on the Settings screen. It applies to the next check, with no restart. Then press **Retry checks**. No fix run started, since no code change fixes this.
- **"The check command couldn't start, so no test ran"**: the check exited with 127 (a program wasn't found) or 126 (a program can't run), or a tool said it has nothing to run (no Gradle build, a missing npm script, no Java). The message quotes the line. Install the tool, or fix the check command, then press **Retry checks**. If the ticket's change caused it, reply to send it to the agent.
- **"No file changed since the last failing check, so another fix round would fail the same way"**: the agent's fix changed nothing, and the base branch had nothing new that fixed it. The cause is likely outside the code: dependencies, the environment or the check command. Run the check command yourself in the ticket's worktree to see why, fix that, then send a message.
- **"Checks failed" after `MAX_FIX_ROUNDS` rounds:** read the last check's output in the drawer. **Retry checks** gives the agent one more fix round; a reply tells it what to try.

See [Checks](checks.md).

## Cost

- **"Cost cap reached"**, with "The ticket has spent … of its … cost cap, so the lab didn't start the … run": the ticket reached `MAX_TICKET_USD`. **Continue** runs the held run once, a reply sends your message instead, **Cancel** ends the ticket. Raise `MAX_TICKET_USD` on the Settings screen if the cap is too low for your tickets.
- **A run ends with `error_max_budget_usd`**: one run hit `MAX_BUDGET_USD` (or `MAX_BUILD_BUDGET_USD` for the build and its fixes). Raise it, or split the ticket into smaller ones.

## Codex

- **"Codex isn't installed" or "Codex isn't signed in for the lab"**: run the command in the message, then reply to the ticket. Being signed in for your own Codex isn't enough: the lab uses a Codex home of its own ([Reviews by Codex](agents.md)).
- **"Codex doesn't offer the model …"**: your account doesn't have `CODEX_MODEL`. Choose one of those the message lists on the Settings screen.

## GitHub and shipping

- **"Could not ship: …" with "Authentication failed", "could not read Username" or "Permission denied"**: git or `gh` has no login for GitHub. Run `gh auth login` and `gh auth setup-git`, check that `git push` works in the repo from a terminal, then press **Retry pull request**.
- **A ticket stays at "Shipping"**: a git or `gh` command is waiting, usually for a login prompt or the network. Check `gh auth status`, and that `git push` works in the repo from a terminal. A ticket the server left at Shipping is at **Ship failed** after a restart; **Retry pull request** ships it again with no agent run.
- **"PR needs you"**: CI failed again on a commit the agent already tried, GitHub refused the merge (a required review), a reviewer requested changes, or the lab reached `MAX_PR_RUNS`. The ticket's last note says which. Send a message to let it carry on, or merge or close the PR on GitHub. See [Shipping](shipping.md).
- **A new ticket "CI failed on <base> after merging …"**: CI failed on the base branch after the lab merged a pull request. No agent runs until you act. Its description says, per failed check, whether it also failed before the merge. If it did, the merge likely isn't the cause. Otherwise send the ticket a message to ask for a fix forward or a revert. See [After the lab merges](shipping.md#after-the-lab-merges).

## Settings

`DATA_DIR` decides where the token's hash lives. `VERIFY_ALLOWED_DOMAINS`, `MAX_FIX_ROUNDS`, `MAX_BUDGET_USD`, `MAX_BUILD_BUDGET_USD`, `MAX_TICKET_USD` and `MAX_PR_RUNS` are in [Configuration](configuration.md).
