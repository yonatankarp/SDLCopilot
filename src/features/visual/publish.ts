import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GIT, labGit, labGitAsync } from "../../core/git.ts";
import type { Ticket } from "../../core/store.ts";
import type { VisualMeta, VisualShot } from "./index.ts";

/**
 * The images of a PR live on a branch only the lab writes, one per ticket: never the PR's branch, so they never
 * reach the base branch. The PR description links to them (blob/<sha>/<file>?raw=true), so GitHub shows them inline.
 */

export const SECTION_START = "<!-- lab:screenshots -->";
export const SECTION_END = "<!-- /lab:screenshots -->";

export const imageBranch = (t: Pick<Ticket, "id">): string => `lab-screenshots/${t.id}`;

const KINDS: Record<string, string> = { web: "web", desktop: "desktop", android: "Android", ios: "iOS", terminal: "terminal" };

/** The files of an item that go to the branch, by the name they have there. */
function filesOf(item: VisualMeta): Map<string, string> {
  const files = new Map<string, string>();
  for (const s of item.shots) for (const f of [s.before, s.after]) if (f && fs.existsSync(f)) files.set(path.basename(f), f);
  return files;
}

/**
 * Commit the item's images on refs/heads/lab-screenshots/<ticket> (a tree of only these files, on top of what GitHub
 * has of that branch) and push it. Never forced: a rejected push throws. Returns the commit's sha.
 */
export async function publishImages(t: Pick<Ticket, "id" | "repo">, item: VisualMeta): Promise<string> {
  const ref = `refs/heads/${imageBranch(t)}`;
  const files = filesOf(item);
  if (!files.size) throw new Error("no image files to publish");
  const git = labGit(t.repo);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lab-shots-"));
  try {
    const index = path.join(tmp, "index");
    const env = { ...process.env, GIT_INDEX_FILE: index };
    const raw = (...args: string[]) => execFileSync("git", [...GIT, ...args], { cwd: t.repo, env, encoding: "utf8", stdio: "pipe" }).trim();
    for (const [name, file] of files) raw("update-index", "--add", "--cacheinfo", `100644,${git("hash-object", "-w", file).trim()},${name}`);
    const tree = raw("write-tree");
    // On top of the branch's tip on GitHub (a fast-forward), else our own, else a first commit.
    let parent = "";
    try {
      const net = await labGitAsync(t.repo); // the fetch and push take seconds: the server answers meanwhile
      await net("fetch", "--no-tags", "origin", ref);
      parent = git("rev-parse", "FETCH_HEAD").trim();
    } catch {
      try {
        parent = git("rev-parse", "--verify", "--quiet", ref).trim();
      } catch {}
    }
    const sha = git("commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", `Screenshots for ticket ${t.id}`).trim();
    git("update-ref", ref, sha);
    await (await labGitAsync(t.repo))("push", "--no-verify", "origin", `${ref}:${ref}`); // no force
    return sha;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** The "Screenshots" section of the PR description, between markers (replaceSection finds it again). */
export function section(item: VisualMeta, owner: string, name: string, sha: string): string {
  const url = (file?: string) => (file ? `https://github.com/${owner}/${name}/blob/${sha}/${encodeURIComponent(path.basename(file))}?raw=true` : "");
  const lines = [SECTION_START, "## Screenshots", ""];
  const by = new Map<string, VisualShot[]>();
  for (const s of item.shots) by.set(`${s.surface}\u0000${s.view}`, [...(by.get(`${s.surface}\u0000${s.view}`) ?? []), s]);
  for (const rows of by.values()) {
    const kind = KINDS[rows[0].surface] ?? rows[0].surface;
    lines.push(`### ${rows[0].view} (${kind})`, "", "| Scheme | Before | After |", "| --- | --- | --- |");
    for (const s of rows) {
      const alt = `${s.view}, ${kind}, ${s.scheme}`;
      const before = s.before ? `![${alt}, before](${url(s.before)})` : s.status === "new" ? "new view" : "not captured";
      const after = s.after ? `![${alt}, after](${url(s.after)})` : s.status === "removed" ? "removed" : "not captured";
      lines.push(`| ${s.scheme} | ${before} | ${after} |`);
    }
    lines.push("");
  }
  for (const n of item.notes) lines.push(n.replace(/\r?\n/g, "\n> ").replace(/^/, "> "), "");
  lines.push(SECTION_END);
  return lines.join("\n");
}

/** The body with its Screenshots section replaced by `sec` (added before the "---" if it had none); "" removes it. */
export function replaceSection(body: string, sec: string): string {
  const a = body.indexOf(SECTION_START);
  const b = body.indexOf(SECTION_END);
  if (a >= 0 && b > a) {
    const rest = body.slice(b + SECTION_END.length);
    return sec ? body.slice(0, a) + sec + rest : (body.slice(0, a).replace(/\n+$/, "") + (rest.startsWith("\n") ? rest : `\n${rest}`));
  }
  if (!sec) return body;
  const rule = body.lastIndexOf("\n---\n");
  return rule >= 0 ? `${body.slice(0, rule)}\n\n${sec}\n${body.slice(rule)}` : `${body}\n\n${sec}`;
}

/** The ticket's image branch, here and on GitHub. Each step ignores "not found". shortcut: its push still blocks the server (once per closed PR with screenshots); make it async if that shows. */
export function deleteImageBranch(t: Pick<Ticket, "id" | "repo">): void {
  const git = labGit(t.repo);
  for (const args of [["push", "--no-verify", "origin", "--delete", imageBranch(t)], ["branch", "-D", imageBranch(t)]]) {
    try {
      git(...args);
    } catch {}
  }
}
