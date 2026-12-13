# Approvals: UI: the new-ticket dialog asks only what it needs

What the agent asked to do that needed a human, and the answer.

| Time | Tool | Request | Answer |
|---|---|---|---|
| 2026-12-13 06:47:55 UTC | AskUserQuestion | `The "subtracting numbers" example is not in the dialog's code. It is the placeholder in the lab's own Feature form (templates/intent/feature.yml), and bug.yml has similar add(2, 3) examples. What should the placeholders be? / In the dialog, where should the form choice (Feature / Bug / … / Blank, a ` | answered ({"The \"subtracting numbers\" example is not in the dialog's code. It is the placeholder in the lab's own Feature form (templates/intent/feature.yml), and bug.yml has similar add(2, 3) examples. What should the placeholders be?":"Neutral in lab forms (Recommended)","In the dialog, where should the f) |
| 2026-12-13 06:52:05 UTC | AskUserQuestion | `test/features/issues/issues.test.ts requires the lab's built-in forms (templates/intent/feature.yml and bug.yml) to be identical to .github/ISSUE_TEMPLATE/feature.yml and bug.yml, except for comment lines. The spec makes the built-in placeholders neutral but leaves .github/ISSUE_TEMPLATE out of scop` | answered ({"test/features/issues/issues.test.ts requires the lab's built-in forms (templates/intent/feature.yml and bug.yml) to be identical to .github/ISSUE_TEMPLATE/feature.yml and bug.yml, except for comment lines. The spec makes the built-in placeholders neutral but leaves .github/ISSUE_TEMPLATE out of sc) |
