import type { CheckResult } from "./sandbox.ts";

/** How much check output goes back to the agent: the end, where the failures usually are. */
const FIX_OUTPUT = 8_000;

export function fixPrompt(command: string, r: CheckResult): string {
  const why = r.timedOut ? "timed out" : `failed with exit code ${r.exitCode}`;
  return `The checks (\`${command}\`) ${why}. The end of the output:

\`\`\`
${r.output.slice(-FIX_OUTPUT)}
\`\`\`

Fix the code so the checks pass, then summarize what you changed. Fix the cause, not the checks.

You can't ask the person during this run. Fix every one you can. A missing test goes in a new test file: creating one never asks. Changing an existing test asks the person first, so do it only if the test itself is wrong. A choice the spec and plan leave open: decide, and say so in your summary. Only if something truly needs the person (a decision the spec contradicts, access, a secret), end your summary with a \`## Needs you\` section listing each: the lab then stops for them instead of starting the checks and review again. Check each item again in this run before you list it (run the command, read the file): a blocker an earlier round reported may be fixed by now, and one you didn't check is left out.`;
}
