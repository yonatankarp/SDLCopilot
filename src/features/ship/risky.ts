/** Risky paths: changes to these files wait for you instead of merging on their own. Pure functions. */

/** What decides what the lab's agents may do: CI and its secrets, the list itself, and this repo's own guards. */
export const RISKY_DEFAULTS = [
  ".github/**", "src/features/ship/risky.ts",
  "src/core/permissions.ts", "src/core/sandbox.ts", "src/features/checks/sandbox.ts", "src/core/runner.ts", "src/core/agent.ts", "src/agents/**", "src/core/web/guard.ts", "src/core/git.ts",
];

/** The RISKY_PATHS setting: unset gives the defaults; set (even empty) replaces them. */
export function parseRiskyPaths(env: string | undefined): string[] {
  if (env === undefined) return RISKY_DEFAULTS;
  return env.split(",").map((s) => s.trim()).filter(Boolean);
}

/** A glob as an anchored regex: `**` + `/` spans folders, `*` stays in one, `?` is one character. */
export function globRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (glob.startsWith("**/", i)) {
      re += "(?:.*/)?";
      i += 2;
    } else if (glob.startsWith("**", i)) {
      re += ".*";
      i += 1;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\/-]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** The distinct changed paths that match a glob (a rename counts by either path). */
export function riskyFiles(files: { path: string; previous?: string }[], globs: string[]): string[] {
  const res = globs.map(globRegExp);
  const hit = (p: string) => res.some((r) => r.test(p));
  const out: string[] = [];
  for (const f of files) {
    const found = hit(f.path) ? f.path : f.previous && hit(f.previous) ? f.previous : null;
    if (found && !out.includes(found)) out.push(found);
  }
  return out;
}

/** gh arguments listing a PR's own changed files, as `path<TAB>previous`. */
export function filesArgs(ref: { owner: string; name: string; number: string }): string[] {
  return ["api", `repos/${ref.owner}/${ref.name}/pulls/${ref.number}/files?per_page=100`, "--paginate", "--jq", '.[] | [.filename, (.previous_filename // "")] | @tsv'];
}

export function parseFiles(out: string): { path: string; previous?: string }[] {
  return out.split("\n").filter((l) => l.trim()).map((l) => {
    const [path, previous] = l.replace(/\r$/, "").split("\t");
    return previous ? { path, previous } : { path };
  });
}

/** "`a`, `b`, `c` and 2 more" */
export function heldLine(files: string[]): string {
  const shown = files.slice(0, 3).map((f) => `\`${f}\``).join(", ");
  return files.length > 3 ? `${shown} and ${files.length - 3} more` : shown;
}
