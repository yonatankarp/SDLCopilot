import { execFileSync } from "node:child_process";
import path from "node:path";

export interface Instructions {
  files: { path: string; text: string }[];
  hasClaudeMd: boolean;
  /** Names of the repo's skills (.claude/skills/<name>/). */
  skills: string[];
}

const show = (repo: string, ref: string, file: string): string | undefined => {
  try {
    return execFileSync("git", ["-C", repo, "show", `${ref}:${file}`], { encoding: "utf8", stdio: "pipe", maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return undefined; // absent
  }
};

/** The repo's own instructions at a ref: CLAUDE.md, what it @imports (one level, from the repo root), and its skills. */
export function readInstructions(repo: string, ref: string): Instructions {
  const files: Instructions["files"] = [];
  const claude = show(repo, ref, "CLAUDE.md");
  if (claude !== undefined) {
    files.push({ path: "CLAUDE.md", text: claude });
    for (const line of claude.split("\n")) {
      const m = /^\s*@(\S+)\s*$/.exec(line);
      if (!m) continue;
      const p = path.posix.normalize(m[1]);
      if (path.posix.isAbsolute(p) || p.startsWith("~") || p.startsWith("..") || files.some((f) => f.path === p)) continue;
      const text = show(repo, ref, p);
      if (text !== undefined) files.push({ path: p, text });
    }
  }
  let listed: string[] = [];
  try {
    listed = execFileSync("git", ["-C", repo, "ls-tree", "-r", "--name-only", ref, ".claude/skills"], { encoding: "utf8", stdio: "pipe" }).split("\n").filter(Boolean);
  } catch {} // no skills
  const skills = new Set<string>();
  for (const f of listed) {
    const name = f.split("/")[2];
    if (!name) continue;
    skills.add(name);
    const text = show(repo, ref, f);
    if (text !== undefined) files.push({ path: f, text });
  }
  return { files, hasClaudeMd: claude !== undefined, skills: [...skills] };
}

/** Whether a proposal may change this path: CLAUDE.md, a file it imports, or a file of an existing skill. */
export function allowedTarget(file: string, inst: Instructions): boolean {
  if (typeof file !== "string" || !file || file.startsWith("~") || file.startsWith("/") || /^[A-Za-z]:/.test(file) || file.includes("\\")) return false;
  if (file.split("/").includes("..") || file.split("/").includes(".")) return false;
  if (file === "CLAUDE.md") return true;
  return inst.files.some((f) => f.path === file);
}
