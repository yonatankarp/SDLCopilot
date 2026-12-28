import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { z } from "zod";
import { relativeInside } from "../../core/permissions.ts";
import { rpc, RpcError } from "./rpc.ts";

// The lab's tools for an agent that reads a ticket's worktree and answers in a schema: an MCP server the agent starts
// (node tools.ts <config.json>), inside the same sandbox. It only reads the worktree; the answer goes to a file of the run's.

export interface ToolsConfig {
  /** The worktree. */
  root: string;
  /** The answer's schema; none: no submit_result. */
  schema?: Record<string, unknown>;
  /** Where a valid answer goes. */
  out: string;
  /** How long one search may take (default SEARCH_MS). */
  searchMs?: number;
}

/** The server's name to the agent. */
export const SERVER = "lab";
export const SUBMIT = "submit_result";
const MAX_CHARS = 60_000;
const MAX_FILE = 2_000_000;
/** Wrong answers the agent hears about in full; after that it is told to stop, and the run fails. */
const MAX_TRIES = 3;
/** The agent writes the pattern, and some take for ever. */
const SEARCH_MS = 10_000;

const str = (description: string) => ({ type: "string", description });
const TOOLS = [
  { name: "list_files", description: "List the files in a folder of the repository, with those in its subfolders.", inputSchema: { type: "object", properties: { path: str("Folder, relative to the repository's root; default: all of it") }, additionalProperties: false } },
  { name: "read_file", description: "Read a text file of the repository, with line numbers.", inputSchema: { type: "object", properties: { path: str("File, relative to the repository's root"), offset: { type: "integer", description: "First line (default 1)" }, limit: { type: "integer", description: "How many lines (default 1000)" } }, required: ["path"], additionalProperties: false } },
  { name: "search", description: "Search the repository's text files for a JavaScript regular expression, line by line.", inputSchema: { type: "object", properties: { pattern: str("Regular expression"), path: str("File or folder, relative to the repository's root; default: all of it") }, required: ["pattern"], additionalProperties: false } },
];

/** A path in the worktree, after symlinks; never `.git` (its config can hold a token). */
function inside(root: string, p: unknown): string {
  const rel = relativeInside(typeof p === "string" && p ? p : ".", root);
  if (rel === null || rel.split(path.sep).some((s) => s.toLowerCase() === ".git")) throw new Error(`${p} is outside the repository`);
  return path.join(root, rel);
}

/** Every file under a folder, without .git and node_modules. Links aren't followed: they may leave the worktree. */
function* walk(at: string): Generator<string> {
  if (!fs.statSync(at).isDirectory()) return void (yield at);
  for (const e of fs.readdirSync(at, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.name.toLowerCase() === ".git" || e.name === "node_modules") continue;
    if (e.isDirectory()) yield* walk(path.join(at, e.name));
    else if (e.isFile()) yield path.join(at, e.name);
  }
}

function text(file: string): string {
  if (fs.statSync(file).size > MAX_FILE) throw new Error("the file is over 2 MB");
  const s = fs.readFileSync(file, "utf8");
  if (s.includes("\0")) throw new Error("not a text file");
  return s;
}

/** Lines up to MAX_CHARS, and a note when more were left out. */
function capped(lines: Iterable<string>): string {
  const out: string[] = [];
  let size = 0;
  for (const l of lines) {
    if ((size += l.length + 1) > MAX_CHARS) return `${out.join("\n")}\n[cut here: ask for a smaller part]`;
    out.push(l);
  }
  return out.join("\n");
}

/** The answer's check. The lab checks again what the run's file holds: the agent can write there. */
export const answerSchema = (schema: Record<string, unknown>) => z.fromJSONSchema(schema as Parameters<typeof z.fromJSONSchema>[0]);

/** The tools as the MCP server calls them; a thrown error is what the agent hears. */
export function labTools(c: ToolsConfig) {
  const root = fs.realpathSync.native(c.root);
  const show = (f: string) => path.relative(root, f).split(path.sep).join("/");
  const answer = c.schema && answerSchema(c.schema);
  let tries = 0;
  const run: Record<string, (a: any) => string> = {
    list_files: ({ path: p }) => capped((function* () { for (const f of walk(inside(root, p))) yield show(f); })()) || "No files.",
    read_file: ({ path: p, offset = 1, limit = 1000 }) => {
      const from = Math.max(1, offset);
      return capped(text(inside(root, p)).split("\n").slice(from - 1, from - 1 + limit).map((l, i) => `${from + i}\t${l}`));
    },
    search: ({ pattern, path: p }) => {
      const re = new RegExp(pattern);
      const found = () => capped((function* () {
        for (const f of walk(inside(root, p))) {
          let s: string;
          try { s = text(f); } catch { continue; }
          for (const [i, l] of s.split("\n").entries()) if (re.test(l)) yield `${show(f)}:${i + 1}: ${l.slice(0, 300)}`;
        }
      })());
      return (vm.runInNewContext("found()", { found }, { timeout: c.searchMs ?? SEARCH_MS }) as string) || "No matches.";
    },
    ...(answer && {
      [SUBMIT]: (a) => {
        if (++tries > MAX_TRIES) throw new Error("Too many wrong answers. Stop here.");
        const r = answer.safeParse(a);
        if (!r.success) throw new Error(`Not accepted, fix it and submit again:\n${z.prettifyError(r.error)}`);
        fs.writeFileSync(c.out, JSON.stringify(r.data));
        return "Received. You are done.";
      },
    }),
  };
  const list = [...TOOLS, ...(c.schema ? [{ name: SUBMIT, description: "Give your final answer. Call it once, at the end.", inputSchema: c.schema }] : [])];
  return { list: list.map((t) => ({ ...t, annotations: { readOnlyHint: true } })), run };
}

if (import.meta.main) {
  const tools = labTools(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
  rpc(process.stdin, process.stdout, (method, params) => {
    if (method === "initialize") return { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: SERVER, version: "1" } };
    if (method === "ping") return {};
    if (method === "tools/list") return { tools: tools.list };
    if (method !== "tools/call") throw new RpcError(`no method ${method}`, -32601);
    const say = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], isError });
    if (!Object.hasOwn(tools.run, params.name)) return say(`There is no tool ${params.name}`, true);
    try {
      return say(tools.run[params.name](params.arguments ?? {}));
    } catch (e) {
      return say((e as Error).message, true);
    }
  });
}
