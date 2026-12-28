import fs from "node:fs";
import path from "node:path";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { claude, type QueryFn } from "../../src/agents/claude/index.ts";
import { contract } from "./contract.ts";
import { fakeAgent, type Move, scriptedAcp } from "./fake.ts";

/** Claude Code as its SDK behaves, with a scripted model: only the offered tools exist, canUseTool rules, costs count per session. */
function scriptedClaude(moves: Move[]): QueryFn {
  const totals = new Map<string, number>();
  let sessions = 0;
  return ({ options }: { options: Options }) => {
    let interrupted = false;
    const signal = options.abortController!.signal;
    const session = options.resume ?? `s-${++sessions}`;
    const run = (async function* () {
      let cost = 0, n = 0, structured_output: unknown;
      const say = (content: unknown[], type = "assistant") => ({ type, message: { content }, session_id: session }) as unknown as SDKMessage;
      const end = (subtype: string) => {
        totals.set(session, (totals.get(session) ?? 0) + cost);
        return { type: "result", subtype, result: "ok", structured_output, total_cost_usd: totals.get(session), num_turns: 1, session_id: session } as unknown as SDKMessage;
      };
      for (const m of moves) {
        if ("say" in m) yield say([{ type: "text", text: m.say }]);
        else if ("spend" in m) {
          cost += m.spend;
          if (cost > options.maxBudgetUsd!) return void (yield end("error_max_budget_usd"));
        } else if ("answer" in m) structured_output = options.outputFormat && m.answer;
        else if ("read" in m) {
          const id = `toolu_${++n}`;
          yield say([{ type: "tool_use", id, name: "Read", input: { file_path: m.read } }]);
          yield say([{ type: "tool_result", tool_use_id: id, content: fs.readFileSync(path.resolve(options.cwd!, m.read), "utf8") }], "user");
        } else if ("wait" in m) {
          while (!interrupted && !signal.aborted) await new Promise((r) => setTimeout(r, 2));
          if (signal.aborted) throw new Error("aborted");
          return void (yield end("error_during_execution"));
        } else {
          const id = `toolu_${++n}`;
          const [name, input] = "write" in m ? ["Write", { file_path: m.write, content: m.content }] : [m.unknown, {}];
          yield say([{ type: "tool_use", id, name, input }]);
          const exists = !("write" in m) || (options.tools as string[]).includes(name);
          const res = exists ? await options.canUseTool!(name, input, { signal, toolUseID: id } as never) : { behavior: "deny" as const, message: `No such tool: ${name}` };
          if (res?.behavior === "allow" && "write" in m) fs.writeFileSync(path.resolve(options.cwd!, m.write), m.content);
          yield say([{ type: "tool_result", tool_use_id: id, content: res?.behavior === "allow" ? "ok" : res?.message, is_error: res?.behavior !== "allow" }], "user");
        }
      }
      yield end("success");
    })();
    return Object.assign(run, { interrupt: async () => void (interrupted = true) });
  };
}

contract("fake", (moves) => fakeAgent(moves));
contract("claude", (moves) => claude(scriptedClaude(moves)));
contract("acp", (moves) => scriptedAcp(moves));
