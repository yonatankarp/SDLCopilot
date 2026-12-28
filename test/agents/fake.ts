import fs from "node:fs";
import path from "node:path";
import { type Action, type Agent, type AgentEvent, CAPABILITIES, type Capability, type AgentResult } from "../../src/core/agent.ts";

/** What a scripted model does, one move after the other. Each adapter's test double plays the same moves its own way. */
export type Move =
  | { say: string }
  | { write: string; content: string }
  | { unknown: string }
  | { spend: number }
  | { answer: unknown }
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
          else if ("wait" in m) {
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
