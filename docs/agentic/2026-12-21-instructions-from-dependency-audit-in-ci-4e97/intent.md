# Intent: Instructions from: Dependency audit in CI

| | |
|---|---|
| Ticket | `t-mxx2pbbv-4e97` |
| Created | 2026-12-21 09:29:11 UTC |
| Branch | `agent/instructions-from-dependency-audit-in-ci-4e97` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

### 1. CLAUDE.md (append)

Review repeatedly flagged that the new `audit` job was not a required check, while a comment already said it was.

Add:

```

## CI checks
- A new CI job does not block merging (or Dependabot auto-merge) until it is in the `main` ruleset's required checks. No file in a diff can do that. Put the step under "Needs you" in the handoff, and do not write in code or comments that the check is required before it is.
- After merge, confirm with `gh api repos/yonatankarp/SDLCopilot/rulesets/<id> --jq '.rules[]|select(.type=="required_status_checks")'`.
```

Evidence:

- review round 1 finding 1: `audit` isn't a required check in the `main` ruleset... The `dependabot.yml` comment already says the audit is required, so for now it overstates.
- review round 1 finding 4: AC12 is missing. The `main` ruleset isn't changed... nothing in the diff or the run shows it has been done.
- follow-up: does it mean that I need to manually add audit to each repo

From ticket `t-mxwzquqb-d7c0`: Dependency audit in CI
