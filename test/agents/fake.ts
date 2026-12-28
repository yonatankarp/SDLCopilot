import type { Trick } from "./acp-agent.ts";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { type Action, type Agent, type AgentEvent, CAPABILITIES, type Capability, type AgentResult } from "../../src/core/agent.ts";
import { acp, type Vendor } from "../../src/agents/acp/index.ts";

/** What a scripted model does, one move after the other. Each adapter's test double plays the same moves its own way. */
export type Move =
  | { say: string }
  | { write: string; content: string }
  | { unknown: string }
  | { spend: number }
  | { answer: unknown }
  /** Read a file of the worktree. */
  | { read: string }
  /** Wait until the run is cancelled. */
  | { wait: true };

/** An agent with no vendor behind it: the contract in its simplest form, and a second agent for the lab's own tests. */
export function fakeAgent(moves: Move[], o: { name?: string; can?: Capability[]; seen?: Parameters<Agent["start"]>[0][] } = {}): Agent {
  const spent = new Map<string, number>(); // what each session has cost
  let sessions = 0;
  return {
    name: o.name ?? "fake",
    label: o.name ?? "The fake agent",
    can: o.can ?? (Object.keys(CAPABILITIES) as Capability[]),
    start(r) {
      o.seen?.push(r);
      let interrupted = false;
      const session = r.resume?.session ?? `${o.name ?? "fake"}-${++sessions}`;
      const run = (async function* (): AsyncGenerator<AgentEvent> {
        let cost = 0, n = 0, output: unknown, text = "";
        const end = (stop: AgentResult["stop"]): AgentEvent => {
          spent.set(session, (spent.get(session) ?? 0) + cost);
          return { type: "result", stop, text, output, costUsd: cost, turns: 1, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, detail: stop, errors: [] };
        };
        yield { type: "session", id: session };
        for (const m of moves) {
          if ("say" in m) yield { type: "text", kind: "assistant", text: (text = m.say), parent: null };
          else if ("spend" in m) {
            cost += m.spend;
            if (cost > r.maxBudgetUsd) return void (yield end("budget"));
          } else if ("answer" in m) output = m.answer;
          else if ("read" in m) {
            const action: Action = { tool: "read", input: { path: m.read }, type: "read", how: "file", path: m.read };
            yield { type: "action", id: `a${++n}`, action, parent: null };
            yield { type: "actionResult", id: `a${n}`, text: fs.readFileSync(path.resolve(r.cwd!, m.read), "utf8"), isError: false, parent: null };
          } else if ("wait" in m) {
            while (!interrupted && !r.signal.aborted) await new Promise((f) => setTimeout(f, 2));
            if (r.signal.aborted) throw new Error("aborted");
            return void (yield end("cancelled"));
          } else {
            const id = `a${++n}`;
            const action: Action = "write" in m
              ? { tool: "save", input: { path: m.write }, type: "change", how: "write", path: m.write, content: m.content }
              : { tool: m.unknown, input: {}, type: "other" };
            yield { type: "action", id, action, parent: null };
            const can = action.type === "other" || r.abilities.includes("change");
            const ruling = can ? await (r.rule?.(action, { id, signal: r.signal }) ?? { allow: false as const, message: "no rule" }) : { allow: false as const, message: "no such tool" };
            if (ruling.allow && "write" in m) fs.writeFileSync(path.resolve(r.cwd!, m.write), m.content);
            yield { type: "actionResult", id, text: ruling.allow ? "done" : ruling.message, isError: !ruling.allow, parent: null };
          }
        }
        yield end("finished");
      })();
      return Object.assign(run, { interrupt: async () => void (interrupted = true) });
    },
  };
}

/** The real ACP adapter over a scripted agent (acp-agent.ts), a process of its own but in no sandbox. A token costs $1 a million. */
export function scriptedAcp(moves: Move[], o: { vendor?: Partial<Vendor>; log?: string; auth?: boolean; trick?: Trick } = {}): Agent {
  return acp({
    name: "codex",
    label: "Codex",
    phases: ["review", "security"],
    ready: () => null,
    model: () => "m",
    price: () => ({ input: 1, cached: 1, cacheWrite: 1, output: 1 }),
    signIn: () => "Sign in first.",
    launch: ({ cwd, worktree }) =>
      spawn(process.execPath, [path.join(import.meta.dirname, "acp-agent.ts")], { cwd, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, MOVES: JSON.stringify({ moves, worktree, log: o.log, auth: o.auth, trick: o.trick }) } }),
    ...o.vendor,
  });
}
