# Review: Add an architecture and pipeline diagram to the README

| | |
|---|---|
| Ticket | `t-mxsrf5bp-2a29` |
| Rounds | 1 |

## Round 1: passed

2026-12-18 10:35:10 UTC · strong (high), opus

The change does what the issue and the plan ask, and I found no problems. `docs/architecture.md` matches the plan's text word for word. The README gains the short diagram, the link and the Documentation bullet without a new `## ` section or any source paths. Every test the plan named is in `test/docs/docs.test.ts`, the five pinned sections and the banned-strings list are unchanged, and all the design notes the new doc links to exist.

### Acceptance criteria

- ✓ **AC1**: docs/architecture.md: a `flowchart TD` goes intent → spec → specGate → plan → planCheck → planGate → build (worktree) → checks (sandbox) → review → pr → ci → merge. Human gates are `{{...}}` hexagons in the `human` class, and feedback loops are dotted `-.->` edges. The README has a short `flowchart LR` version that uses the same hexagon and dotted-arrow conventions.
- ✓ **AC2**: docs/architecture.md, under `## The problems it solves`: there are five `###` sections (Worktree isolation, Spec and plan gates, Sandboxed verification, Review loop, PR babysitting). Each opens with 'Without it/them…', explains how SDLCopilot handles the problem, and links the code and the matching design note in docs/design-notes/steps/. All of those design-note files exist.
- ✓ **AC3**: Both diagrams are fenced ```mermaid blocks with no `%%{init` theme directive, and every `classDef` sets fill, stroke and color. `assertMermaidThemeSafe` in test/docs/docs.test.ts enforces this. Whether they actually render well on GitHub in light and dark mode still needs the manual look the plan calls for.
- ✓ **AC4**: The deep dive is in docs/architecture.md. The README adds no `## ` heading, and its pinned section list and `src/core/` ban in the README test are unchanged. The README links to `](docs/architecture.md)` after the diagram and in the Documentation bullet. The plan says to state the decision in the PR description, and that isn't part of this diff.
- ✓ **AC5**: The agreed checks (`npm run check && npm test`) pass.

### Planned tests

- ✓ **mermaid helper + assertMermaidThemeSafe**: test/docs/docs.test.ts: `mermaid` regex helper; `assertMermaidThemeSafe` checks there is no `%%{init`, that each classDef has fill:/stroke:/color:, and that the block contains `{{` and `-.->`.
- ✓ **README: sections in order, badges, screenshots, no developer content (extended)**: Adds `docs/architecture.md` to the required links, asserts there is exactly one mermaid block and that it comes before `## Requirements`, and calls assertMermaidThemeSafe. The pinned list and banned strings are unchanged.
- ✓ **architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note**: New test: checks the heading line, that there is exactly one mermaid block and it passes the theme checks, the order of the 11 stages via indexOf, the `class specGate,planGate,askGate human` line and the ci feedback edge, and the five ### sections in order, each with 'Without it/them' and a design-notes/steps link.

No findings.
