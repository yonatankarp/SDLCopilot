# Reviews by Codex

## What it does

Claude does every phase unless you say otherwise. The review and the security review can run on OpenAI's Codex instead, so that another vendor's model reads what Claude built.

## When it happens

At the next review after you choose it, on tickets already going too. Nothing else changes: the findings show in the ticket and in `review.md` or `security.md`, and blocking ones go back to Claude's build.

## What you see and do

Set it up once (macOS or Linux):

1. Install Codex's adapter: `npm install -g @agentclientprotocol/codex-acp`.
2. Sign in for the lab: `CODEX_HOME="$HOME/.sdlcopilot/codex" codex-acp login` (with your own `DATA_DIR`: the `codex` folder in it).
3. In Settings, under **Agents**, choose **Codex** for the review, the security review, or both.

The lab uses a Codex home of its own, not your `~/.codex`: your own setup can bring tools and hooks that run without asking.

If Codex isn't installed or signed in, or your account doesn't have the model, the ticket stops at **Review failed** and says what to do. Claude never reviews in its place without telling you. Reply to the ticket to go on: the build runs, then the checks and the review.

## What holds it

- The whole Codex process runs in the lab's sandbox. It can't write the ticket's worktree, by an edit or by a command. It can't read your home folder, the lab's data or the ticket's repository, except its own Codex home and the folder it is installed in, and it reaches OpenAI's hosts only.
- It has no shell and no web search. It reads the repository through three tools of the lab's: list files, read a file, search. They refuse `.git` and anything outside the worktree.
- It starts in an empty folder, so an `AGENTS.md` or Codex settings in the change under review don't steer it.
- Your keys and tokens aren't in its environment.
- Its answer has to fit the review's format. A wrong one goes back to it a few times, then the review fails.
- It ends with its run, and with the lab, even if the lab is killed.

**The code it reads goes to OpenAI**, as what Claude reads goes to Anthropic.

## Cost

The lab prices the tokens Codex reports with OpenAI's API prices and stops the run at `MAX_BUDGET_USD`; the cost counts toward the ticket's cap. If you signed in with a ChatGPT plan, that is what the run would have cost, not what you are billed. While Codex works the lab knows only how many tokens each call used in all, so a run can pass its budget a little before it stops. A Codex that reports no tokens at all fails the run, because the lab couldn't hold it to a budget.

## What it can't do yet

- The other phases. Codex can't be held to the lab's rules while it changes code (asking before each change, for example), so the lab refuses it there and names what is missing.
- Screenshots: on a ticket with a [visual check](visual-check.md) it is told it can't see them, and to say so.
- The repo's skills.
- Windows.

## Settings

`AGENT_REVIEW`, `AGENT_SECURITY`, `CODEX_MODEL`. See [Configuration](configuration.md).
