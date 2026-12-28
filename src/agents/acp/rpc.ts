import readline from "node:readline";
import type { Readable, Writable } from "node:stream";

// JSON-RPC 2.0, one message a line, both ways: what ACP and MCP both speak over a program's stdin and stdout.

/** A refusal from the other side, or ours to it. */
export class RpcError extends Error {
  readonly code: number;
  constructor(message: string, code = -32603) {
    super(message);
    this.code = code;
  }
}

/** handle: the other side's requests and notifications (whose answer is dropped). Throw an RpcError to refuse one. */
export function rpc(input: Readable, output: Writable, handle: (method: string, params: any) => unknown) {
  const waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  let ids = 0;
  let closed: Error | null = null;
  const send = (m: object) => { if (!closed && output.writable) output.write(`${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`); };
  output.on("error", () => {}); // the other side is gone: close() says so to whoever waits
  readline.createInterface({ input }).on("line", (line) => {
    let m: any;
    try { m = JSON.parse(line); } catch { return; } // a program's stray print
    if (typeof m !== "object" || m === null) return;
    if (m.method === undefined) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      return m.error ? w?.reject(new RpcError(String(m.error.message), m.error.code)) : w?.resolve(m.result);
    }
    // Called now, not in a promise's turn: updates are handled in the order they came, before the answer after them.
    const answer = (async () => handle(m.method, m.params))();
    answer.then(
      (result) => m.id !== undefined && send({ id: m.id, result: result ?? null }),
      (e: Error) => m.id !== undefined && send({ id: m.id, error: { code: e instanceof RpcError ? e.code : -32603, message: e.message } }),
    );
  });
  return {
    request: (method: string, params: object): Promise<any> =>
      new Promise((resolve, reject) => {
        if (closed) return reject(closed);
        waiting.set(++ids, { resolve, reject });
        send({ id: ids, method, params });
      }),
    notify: (method: string, params: object) => send({ method, params }),
    /** The other side ended: nothing more is sent, and every open request fails with this. */
    close: (why: Error) => {
      closed ??= why;
      for (const w of waiting.values()) w.reject(closed);
      waiting.clear();
    },
  };
}
