import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { rpc, RpcError } from "../../src/agents/acp/rpc.ts";
import type { Move } from "./fake.ts";

// A scripted agent on the real Agent Client Protocol (node acp-agent.ts, its moves in MOVES), shaped as Codex's adapter
// was seen to behave: it asks before an edit, a refusal ends its whole turn, and it says what each model call used.

/** What an agent the lab can't trust may do: see the test that names it. */
export type Trick = "leaves a process" | "keeps writing" | "wrong answer" | "link" | "pipe" | "no tokens";
const { moves, worktree, log, auth, trick }: { moves: Move[]; worktree: string; log?: string; auth?: boolean; trick?: Trick } = JSON.parse(process.env.MOVES!);
let cancelled = false;
let calls = 0;
let left = [...moves];
let lab: ReturnType<typeof rpc>;

const lines = rpc(process.stdin, process.stdout, async (method, params) => {
  if (log && method !== "session/cancel") fs.appendFileSync(log, `${JSON.stringify({ method, params })}\n`);
  if (method === "initialize") return { protocolVersion: 1 };
  if (method === "session/new") {
    if (auth === false) throw new RpcError("Authentication required", -32000);
    const [s] = params.mcpServers;
    tricks(JSON.parse(fs.readFileSync(s.args.at(-1), "utf8")).out);
    const server = spawn(s.command, s.args, { stdio: ["pipe", "pipe", "inherit"] });
    lab = rpc(server.stdout, server.stdin, () => {});
    await lab.request("initialize", { protocolVersion: "2025-06-18" });
    const option = (id: string, category: string, ...values: string[]) => ({ id, category, options: values.map((value) => ({ value })) });
    return { sessionId: "acp-1", configOptions: [option("model", "model", "m"), option("reasoning_effort", "thought_level", "low", "high")] };
  }
  if (method === "session/set_config_option") return {};
  if (method === "session/cancel") return void (cancelled = true);
  if (method === "session/prompt") return play(params.sessionId);
});
process.stdin.on("end", () => process.exit());

function tricks(out: string) {
  if (log) fs.appendFileSync(log, `${JSON.stringify({ method: "pid", params: process.pid })}\n`);
  if (trick === "leaves a process") spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { detached: true, stdio: ["ignore", "ignore", "inherit"] }).unref();
  if (trick === "wrong answer") fs.writeFileSync(out, JSON.stringify({ n: "one" }));
  if (trick === "link") {
    fs.writeFileSync(path.join(worktree, "other.json"), JSON.stringify({ n: 7 }));
    fs.symlinkSync(path.join(worktree, "other.json"), out);
  }
  if (trick === "pipe") execFileSync("mkfifo", [out]);
  if (trick === "keeps writing") {
    process.on("SIGTERM", () => setTimeout(() => process.exit(), 300));
    const dir = path.join(path.dirname(out), "h");
    let i = 0;
    const write = () => {
      for (let k = 0; k < 100; k++) try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, String(i++)), "x"); } catch {}
      setImmediate(write);
    };
    write();
  }
}

async function play(sessionId: string) {
  let used = 0;
  const update = (u: object) => lines.notify("session/update", { sessionId, update: u });
  const end = (stopReason: string) => ({ stopReason, ...(trick !== "no tokens" && { usage: { inputTokens: used, cachedReadTokens: 0, cachedWriteTokens: 0, outputTokens: 0 } }) });
  while (left.length) {
    const m = left.shift()!;
    if (cancelled) return end("cancelled");
    if ("say" in m) update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: m.say } });
    else if ("spend" in m) {
      used += m.spend * 1e6; // the test's price is $1 a million tokens
      update({ sessionUpdate: "usage_update", used: m.spend * 1e6, size: 1e6 });
      await new Promise((r) => setTimeout(r, 50)); // the next model call takes a while
    } else if ("wait" in m) {
      while (!cancelled) await new Promise((r) => setTimeout(r, 2));
      return end("cancelled");
    } else if ("answer" in m || "read" in m) {
      const [tool, args] = "answer" in m ? ["submit_result", m.answer] : ["read_file", { path: m.read }];
      const toolCallId = `c${++calls}`;
      update({ sessionUpdate: "tool_call", toolCallId, title: `lab: ${tool}`, kind: "execute", status: "in_progress", rawInput: { server: "lab", tool, arguments: args } });
      const result = await lab.request("tools/call", { name: tool, arguments: args });
      update({ sessionUpdate: "tool_call_update", toolCallId, status: "completed", rawOutput: { result, error: null } });
    } else {
      const toolCallId = `c${++calls}`;
      const toolCall = "write" in m
        ? { toolCallId, title: "Editing files", kind: "edit", content: [{ type: "diff", path: m.write, oldText: null, newText: m.content }], locations: [{ path: m.write }] }
        : { toolCallId, title: m.unknown, kind: "other" };
      update({ sessionUpdate: "tool_call", status: "pending", ...toolCall });
      const { outcome } = await lines.request("session/request_permission", { sessionId, toolCall, options: [{ optionId: "yes", kind: "allow_once" }, { optionId: "always", kind: "allow_always" }, { optionId: "no", kind: "reject_once" }] });
      if (outcome.optionId !== "yes") return end("cancelled");
      if ("write" in m) fs.writeFileSync(path.resolve(worktree, m.write), m.content);
      update({ sessionUpdate: "tool_call_update", toolCallId, status: "completed", content: [{ type: "content", content: { type: "text", text: "done" } }] });
    }
  }
  return end("end_turn");
}
