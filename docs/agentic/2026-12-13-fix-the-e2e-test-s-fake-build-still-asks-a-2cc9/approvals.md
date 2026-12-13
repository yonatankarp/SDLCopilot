# Approvals: Fix: The e2e test's fake build still asks a question, which a real build can't

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-13 12:51:19 UTC | AskUserQuestion | `How should the e2e cover the spec-phase question and the build's command request (Bash outside the sandbox)? Today one test does both in the build, with 'Spec first' unchecked. / Should the test prove the answers reach the agent (e.g. the fake spec quotes the chosen answers, and the test checks the ` | answered ({"How should the e2e cover the spec-phase question and the build's command request (Bash outside the sandbox)? Today one test does both in the build, with 'Spec first' unchecked.":"One test, spec-first (Recommended)","Should the test prove the answers reach the agent (e.g. the fake spec quotes the c) |
