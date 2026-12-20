# Intent: Override settings

| | |
|---|---|
| Ticket | `t-mxw07k06-79a7` |
| Created | 2026-12-20 15:31:37 UTC |
| Branch | `agent/override-settings-79a7` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

Allow all environment variable settings to be overridden by UI settings and persisted between executions.
The order of priority from top to bottom should be:

Ticket
Settings
runtime npm
environment variables

## Proposed outcome

Overrideable settings from the UI that are easy to change at runtime

From GitHub issue yonatankarp/SDLCopilot#144: Override settings
https://github.com/yonatankarp/SDLCopilot/issues/144
