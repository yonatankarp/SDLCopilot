import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

// Each run's e2e servers get a free port and a new temp folder, removed when the run ends, so two checkouts can run
// the e2e tests at the same time. Playwright loads its config again in every worker: the first load (the runner)
// picks, and the workers and specs read its choice from E2E_SERVERS, which they inherit.
type Servers = Record<string, { port: number; dir: string }>;

export async function servers(names: string[]): Promise<Servers> {
  if (process.env.E2E_SERVERS) return JSON.parse(process.env.E2E_SERVERS);
  // All listening at once, so no two get the same port.
  const held = await Promise.all(names.map(() => new Promise<net.Server>((resolve, reject) => {
    const s = net.createServer().once("error", reject);
    s.listen(0, "127.0.0.1", () => resolve(s));
  })));
  const out: Servers = Object.fromEntries(names.map((n, i) => [n, { port: (held[i].address() as net.AddressInfo).port, dir: fs.mkdtempSync(path.join(os.tmpdir(), `sdlcopilot-e2e-${n}-`)) }]));
  await Promise.all(held.map((s) => new Promise((r) => s.close(r))));
  process.env.E2E_SERVERS = JSON.stringify(out);
  process.on("exit", () => {
    for (const { dir } of Object.values(out)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  return out;
}

/** The temp folder of a server the config started, for a spec to read (its token, gh calls, repos). */
export const serverDir = (name: string): string => (JSON.parse(process.env.E2E_SERVERS!) as Servers)[name].dir;
