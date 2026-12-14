# Tasks: Visual check for UI changes: the agent looks at the page, and the PR shows before/after screenshots

Progress: 2 of 8 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core hooks for plan outputs and sessions | done | 40ca1db | passed |
| 2 | Visual config and terminal renderer | done | 7f1356e | passed |
| 3 | Capture driver backends | in progress | - | - |
| 4 | Prerequisites and sandboxed capture runner | pending | - | - |
| 5 | Visual feature: approval, after-build capture, tools, route | pending | - | - |
| 6 | Reviewer sees screenshots | pending | - | - |
| 7 | PR screenshots on a lab-owned branch | pending | - | - |
| 8 | Guide page and full check | pending | - | - |

## Notes

### Item 1: Core hooks for plan outputs and sessions

Item 1 is done: features can now add their own part to the plan's output, and they can add MCP servers and allowed tools to an agent session. I ran the item's check, `node --test test/core/runner.test.ts test/features/gates/gates.test.ts`, and all 28 tests pass. I did not run `npm run check` or `tsc…

**Decided without you**
- A plan output that is missing from the agent's result adds nothing to the plan text or meta, rather than failing the plan.
- Rendered outputs are joined to the plan text with blank lines, and empty renders are dropped.
- I added the optional `extra` argument to `planPrompt` and `planFromSpecPrompt`, which the plan doesn't specify.

### Item 2: Visual config and terminal renderer

I added the visual check's config module and the terminal renderer, plus tests for both. The nine new tests pass. I couldn't run `tsc`, because `npx` tried to reach the npm registry and the sandbox blocked it. I didn't run `npm run check`, so the new code isn't type-checked.

**Decided without you**
- `schemeEnv` is `{ light: string[]; dark: string[] }`, each a list of `KEY=VALUE` entries. The plan didn't give the type.
- `Surface.ready` holds a window title for desktop, an app id for mobile and text on the first full render for terminal.
- `Surface.size` is `"COLSxROWS"` for terminal and an optional `"WIDTHxHEIGHT"` for the other kinds.
- A surface with no views is dropped. If none are left, the whole check is a skip ("the plan names no views").
- `toHtml` renders bold as a bold weight only, with no bright-colour shift.
- Erased cells take the current background colour.
- `touchesUi` strips a leading `./` from both the file and the pattern before matching.
