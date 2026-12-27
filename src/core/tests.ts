import fs from "node:fs";
import path from "node:path";
import { relativeInside } from "./permissions.ts";
import { userRegExp } from "./pattern.ts";

/**
 * What counts as a test, matched against the path inside the worktree with / separators: test folders, and the
 * usual names (a.test.ts, a_spec.rb, b_test.go, FooTest.kt, test_x.py). Case-sensitive on purpose: FooTest.kt
 * is a test, latest.ts isn't. TEST_PATTERNS (comma-separated regular expressions) replaces the list.
 */
export const TEST_PATTERNS = [
  /(^|\/)(test|tests|__tests__|spec|specs)\//,
  /[._-](test|spec)s?\.[^/.]+$/,
  /[a-z0-9](Test|Tests|Spec|IT)\.[^/.]+$/,
  /(^|\/)test_[^/]*\.py$/,
];

/**
 * True when a fix run's Edit or Write would change a test: then it asks you, so a fix can't make a check pass by
 * weakening it. Adding one changes no test, so a fix may add the test a review says is missing: a Write that creates a
 * new test file, or one that keeps the old content as its start, and an Edit at the file's end that keeps every old
 * character (new tests after the last one, or before its closing lines). `conflicts`: files the run may change anyway,
 * because its job is to resolve the merge conflict in them.
 */
export function changesTest(tool: string, input: Record<string, unknown>, worktree: string, patterns: RegExp[], conflicts: string[] = []): boolean {
  if (tool !== "Edit" && tool !== "Write") return false;
  const p = input.file_path;
  if (typeof p !== "string") return false;
  const rel = relativeInside(p, worktree);
  if (rel === null) return false;
  const file = rel.split(path.sep).join("/");
  if (conflicts.includes(file) || !patterns.some((re) => re.test(file))) return false;
  return !adds(tool, input, p);
}

/** An edit that only adds after the file's existing tests: what was there before still runs as it did. */
function adds(tool: string, input: Record<string, unknown>, file: string): boolean {
  let old: string;
  try {
    old = fs.readFileSync(file, "utf8");
  } catch {
    return tool === "Write"; // a new file
  }
  if (tool === "Write") return typeof input.content === "string" && input.content.startsWith(old);
  const { old_string: from, new_string: to, replace_all } = input;
  if (typeof from !== "string" || typeof to !== "string" || !from.trim() || replace_all) return false;
  // shortcut: only the file's last lines may be the anchor; an insert higher up (a new test inside an earlier describe) asks.
  if (!old.trimEnd().endsWith(from.trimEnd()) || old.indexOf(from) !== old.lastIndexOf(from)) return false;
  if (to.startsWith(from)) return true;
  // A tail of closing brackets only ("  });\n});"): lines added among them, the brackets kept in order, run after every old line.
  return /^[\s)\]};]*$/.test(from) && keepsInOrder(from.replace(/\s/g, ""), to);
}

const keepsInOrder = (chars: string, text: string) => [...text].reduce((i, c) => (c === chars[i] ? i + 1 : i), 0) === chars.length;

/** TEST_PATTERNS as regular expressions; unset: the built-in list. Throws on a bad one, naming the setting. */
export function testPatternsOf(raw: string | undefined): RegExp[] {
  return raw ? raw.split(",").map((p) => userRegExp(p.trim(), "TEST_PATTERNS")) : TEST_PATTERNS;
}
