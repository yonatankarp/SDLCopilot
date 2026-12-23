// Markdown helpers for what the server writes (the audit trail, intent.md).

/** A time as the audit trail writes it. */
export const when = (ms: number) => new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";

/** Text for a markdown table cell: newlines become spaces, then backslashes and then `|` are escaped, so the text can't split the row. */
export const tableCell = (s: string): string =>
  s.replace(/\r\n|\r|\n/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|");

/** A fence longer than any backtick run inside, so agent output can't close it early. */
export function fenced(text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  return `${fence}\n${text.replace(/\n$/, "")}\n${fence}`;
}

/** For the build, item runs and the code and security reviews: decisions you made in messages after the spec win over it, or every round reports the same findings again (ticket 7629). */
export function decisionsBlock(decisions: string[] | undefined): string {
  if (!decisions?.length) return "";
  return `
<decisions>
${decisions.map((d, i) => `${i + 1}. ${d}`).join("\n\n")}
</decisions>

The person sent these messages to the agent after the spec was written, oldest first. Where one settles or changes something in the spec or plan, it wins: judge the change against the decision, not the older text, and don't report a finding the decision has settled. A criterion done the way a decision says is met.
`;
}
