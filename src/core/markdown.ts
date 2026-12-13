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
