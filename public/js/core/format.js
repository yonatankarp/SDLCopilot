// Pure formatting shared by every screen and the server's report: one way to write a duration and an amount. No DOM.

/** "" (not known), 0s, 120ms, 1s, 4.5s, 3m 4s, 2h 5m. */
export function duration(ms) {
  if (ms == null) return "";
  if (ms <= 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 59_950) return `${Math.round(ms / 100) / 10}s`; // 1s, 4.5s: no ".0"
  // Rounded once, to the unit shown last, so a minute never reads "1m 60s".
  if (ms < 3_599_500) return ((s) => `${Math.floor(s / 60)}m ${s % 60}s`)(Math.round(ms / 1000));
  return ((m) => `${Math.floor(m / 60)}h ${m % 60}m`)(Math.round(ms / 60_000));
}

/** $1.23 */
export const money = (n) => `$${(n || 0).toFixed(2)}`;
