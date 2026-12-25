import { createHash } from "node:crypto";
import path from "node:path";
import type { NewItem } from "../../core/feature.ts";

/** A loop the run was caught in: what repeated, how often, and the tool calls that counted. */
export type Trip =
  | { loop: "command"; command: string; exitCode: number | null; count: number; limit: number; toolUseIds: string[] }
  | { loop: "edit"; file: string; count: number; limit: number; toolUseIds: string[] };

/** The exit code Claude Code's Bash puts first in a failed call's result ("Exit code 1"); null when it isn't there. */
export function exitCodeOf(text: string): number | null {
  const m = /^Exit code (\d+)/.exec(text);
  return m ? Number(m[1]) : null;
}

/**
 * A failed command's output without what changes from one run to the next: durations, clock times and timestamps.
 * Everything else (counts such as "3 failed") stays, so output that changes in substance is a different failure.
 */
export function normalizeOutput(text: string): string {
  return text
    .replace(/^Exit code \d+[^\S\n]*(\n|$)/, "")
    .replace(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?/g, "<time>")
    .replace(/\b\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?(\s?[AaPp][Mm])?\b/g, "<time>")
    .replace(/\b\d+(\.\d+)?\s?(ns|µs|us|ms|s|sec|secs|seconds?|m|min|mins|minutes?|h|hrs?|hours?)\b/gi, "<dur>")
    .split("\n").map((l) => l.trimEnd()).join("\n").trim();
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

type Call = { tool: string; input: Record<string, unknown> };

/** Counts one run's repeated failures and undone edits; `item` returns the trip, once. Pure: no core state. */
export function loopWatch(limit: number) {
  const calls = new Map<string, Call>();
  const failures = new Map<string, string[]>();
  const lastWrite = new Map<string, string>();
  const pairs = new Map<string, { from: string; to: string; count: number; ids: string[] }>();
  let tripped = false;

  /** One edit's change on a file, as hashes of what it replaced and what it put there. */
  function change(file: string, from: string | undefined, to: string, id: string): Trip | null {
    if (from === undefined || from === to) return null;
    const key = `${file}\0${[from, to].sort().join("\0")}`;
    const entry = pairs.get(key);
    if (!entry) {
      pairs.set(key, { from, to, count: 0, ids: [id] });
      return null;
    }
    if (entry.from === to && entry.to === from) {
      entry.count++;
      entry.ids.push(id);
    }
    entry.from = from;
    entry.to = to;
    return entry.count >= limit ? { loop: "edit", file, count: entry.count, limit, toolUseIds: [...entry.ids] } : null;
  }

  function result(item: NewItem): Trip | null {
    const id = String(item.meta.toolUseId ?? "");
    const call = calls.get(id);
    if (!call) return null;
    const failed = !!item.meta.isError;
    const { input } = call;
    if (call.tool === "Bash") {
      if (!failed) return null;
      const command = String(input.command ?? "");
      const exitCode = exitCodeOf(item.text);
      const key = hash(`${command}\0${exitCode}\0${normalizeOutput(item.text)}`);
      const ids = [...(failures.get(key) ?? []), id];
      failures.set(key, ids);
      return ids.length >= limit ? { loop: "command", command, exitCode, count: ids.length, limit, toolUseIds: ids } : null;
    }
    if (failed) return null;
    const file = String(input.file_path ?? "");
    if (call.tool === "Edit") {
      lastWrite.delete(file); // the content is no longer known
      return change(file, hash(String(input.old_string ?? "")), hash(String(input.new_string ?? "")), id);
    }
    const now = hash(String(input.content ?? ""));
    const before = lastWrite.get(file);
    lastWrite.set(file, now);
    return change(file, before, now, id);
  }

  return {
    item(item: NewItem): Trip | null {
      if (tripped) return null;
      if (item.kind === "tool") {
        const tool = String(item.meta.tool ?? "");
        if (tool === "Bash" || tool === "Edit" || tool === "Write") {
          calls.set(String(item.meta.toolUseId ?? ""), { tool, input: (item.meta.input ?? {}) as Record<string, unknown> });
        }
        return null;
      }
      if (item.kind !== "tool_result") return null;
      const trip = result(item);
      if (trip) tripped = true;
      return trip;
    },
  };
}

/** The card's words, and the reason Debug shows. A long command is cut to its first line and 120 characters. */
export function describeTrip(t: Trip, worktree: string): { text: string; reason: string } {
  if (t.loop === "command") {
    const cmd = t.command.trim();
    const [first = "", ...rest] = cmd.split("\n");
    const short = (first.length > 120 ? `${first.slice(0, 120)}…` : first) + (rest.length ? " …" : "");
    const reason = `ran \`${short}\` ${t.count} times with the same failure${t.exitCode === null ? "" : ` (exit code ${t.exitCode})`}`;
    return { reason, text: `Stopped: ${reason}. Reply to send it back to work with new directions, or cancel.` };
  }
  const rel = path.relative(worktree, t.file);
  const shown = rel && !rel.startsWith("..") && !path.isAbsolute(rel) ? rel.split(path.sep).join("/") : t.file;
  const reason = `undid the same change to \`${shown}\` ${t.count} times`;
  return { reason, text: `Stopped: ${reason}. Reply to send it back to work, or cancel.` };
}
