import { userRegExp } from "../../core/pattern.ts";
/** Built-in security patterns: permissions and tool access, shell and processes, file paths, auth and secrets, network. */
export const SECURITY_PATTERNS: RegExp[] = [
  /permission|sandbox|allowedTools|canUseTool|allowedDomains|disallowedTools|labTools|\babilities\b/i,
  /child_process|\bspawn(Sync)?\(|\bexec(File)?(Sync)?\(|shell:\s*true|\bBash\b/,
  // Traversal and the lab's own path guard; not ordinary path.join, a relative import or a Markdown link, which nearly every change has.
  /^(?!.*(?:\b(?:import|from|require)\b|\]\()).*(?:\.\.[/\\]|%2e%2e)|relativeInside/i,
  // Auth and secrets; not "author" or the model's token counts.
  /\b(?:(?:auth|access|refresh|bearer|session|csrf|api|gh|github|npm)[_-]?tokens?\b|bearer\b|authoriz|authenticat|secrets?\b|passw(?:or)?d|credentials?\b|api[_-]?key|private[_-]?key|\w+_TOKEN\b)/i,
  /\bfetch\(|\bhttps?\.(request|get)\(|\bnet\.(connect|createServer)|WebSocket|\bcurl\b|\bwget\b/,
];

export interface PatternMatch {
  pattern: string;
  where: string;
}

const MAX_MATCHES = 10;

/** The paths a diff changes, in order, without duplicates. */
export function changedPaths(diff: string): string[] {
  const out: string[] = [];
  let idx = -1;
  const add = (p: string) => {
    const i = out.indexOf(p);
    if (i === -1) out.push(p);
  };
  for (const line of diff.split("\n")) {
    const head = /^diff --git a\/(.*?) b\/(.*)$/.exec(line);
    if (head) {
      add(head[2]);
      idx = out.indexOf(head[2]);
      continue;
    }
    const plus = /^\+\+\+ b\/(.*)$/.exec(line);
    if (plus && idx >= 0 && out[idx] !== plus[1]) {
      const old = out[idx];
      const dup = out.indexOf(plus[1]);
      if (dup === -1) out[idx] = plus[1];
      else out.splice(idx, 1);
      void old;
      idx = out.indexOf(plus[1]);
    }
  }
  return out;
}

/** Where the diff matches a pattern: changed paths, then added or removed lines. */
export function securityMatches(diff: string, patterns: RegExp[]): PatternMatch[] {
  const out: PatternMatch[] = [];
  const first = (s: string) => patterns.find((re) => re.test(s));
  for (const p of changedPaths(diff)) {
    const re = first(p);
    if (re) out.push({ pattern: re.source, where: "path " + p });
    if (out.length >= MAX_MATCHES) return out;
  }
  let current = "";
  for (const line of diff.split("\n")) {
    const head = /^diff --git a\/(.*?) b\/(.*)$/.exec(line);
    if (head) {
      current = head[2];
      continue;
    }
    const plus = /^\+\+\+ b\/(.*)$/.exec(line);
    if (plus) {
      current = plus[1];
      continue;
    }
    if (!/^[+-]/.test(line) || line.startsWith("+++ ") || line.startsWith("--- ")) continue;
    const re = first(line);
    if (re) out.push({ pattern: re.source, where: `${current}: ${line.slice(0, 120)}` });
    if (out.length >= MAX_MATCHES) break;
  }
  return out;
}

/** The pattern list from configuration: unset gives the built-in list, a set value (even empty) replaces it. */
export function parsePatterns(env: string | undefined): RegExp[] {
  if (env === undefined) return SECURITY_PATTERNS;
  return env.split(",").map((p) => p.trim()).filter(Boolean).map((p) => userRegExp(p, "SECURITY_PATTERNS"));
}
