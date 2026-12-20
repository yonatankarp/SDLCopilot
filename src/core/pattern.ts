/** The longest pattern a setting may hold: these are file-name and diff-line patterns, never essays. */
export const MAX_PATTERN_CHARS = 500;

/**
 * A regular expression from a setting (TEST_PATTERNS, SECURITY_PATTERNS). Patterns are the operator's own: they come
 * from the Settings screen, an `npm start` flag or the environment, which only whoever runs the lab can set. They are
 * compiled in this one place, so the length is capped and a bad one says which setting it is in.
 */
export function userRegExp(source: string, setting: string): RegExp {
  if (source.length > MAX_PATTERN_CHARS) throw new Error(`${setting}: a pattern is longer than ${MAX_PATTERN_CHARS} characters`);
  try {
    // codeql[js/regex-injection]: deliberate, see above (the pattern is a setting that only the operator can give)
    return new RegExp(source);
  } catch (e) {
    throw new Error(`${setting}: ${(e as Error).message}`);
  }
}
