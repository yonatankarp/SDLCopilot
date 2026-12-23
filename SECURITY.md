# Security

## Reporting a problem

Report security problems privately, through GitHub's [private vulnerability reporting](https://github.com/yonatankarp/SDLCopilot/security/advisories/new). Don't open a public issue. Say what you found, how to reproduce it, and what it lets someone do.

## What is in scope

SDLCopilot runs agents on your machine. What it protects, and how, is in the [security model](docs/guide/security.md): the API token, the permission prompts, the agent's sandbox, the check sandbox and the secrets kept out of the agent's environment. A way around any of these is a security problem.
