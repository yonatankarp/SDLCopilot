import type { CheckResult } from "../../core/sandbox.ts";
import { FIX_CONTRACT } from "../../core/findings.ts";

/** How much check output goes back to the agent: the end, where the failures usually are. */
const FIX_OUTPUT = 8_000;

export function fixPrompt(command: string, r: CheckResult): string {
  const why = r.timedOut ? "timed out" : `failed with exit code ${r.exitCode}`;
  return `The checks (\`${command}\`) ${why}. The end of the output:

\`\`\`
${r.output.slice(-FIX_OUTPUT)}
\`\`\`

Fix the code so the checks pass, then summarize what you changed. Fix the cause, not the checks.

${FIX_CONTRACT}`;
}
