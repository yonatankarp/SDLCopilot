## Acceptance criteria
- If code does not meet a named AC or plan test (for example a specific status), fix the code. Do not change the test to accept the current behaviour.

## Reuse
- When the plan says to import a helper or type from another module (for example followUp from ../review/prompts.ts), import it. Do not paste a copy. Put imports at the top of the file. If the import is really not allowed, say so in the handoff.

## E2E
- When you add a new review-like phase or output schema, update the e2e fake model so it answers that schema. Do this in the same change, or CI e2e fails.
