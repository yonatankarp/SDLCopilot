import { execFile } from "node:child_process";
import type { IncomingHttpHeaders } from "node:http";
import fs from "node:fs";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * This server can approve shell commands, so only the local browser tab may talk to it.
 * - Host must be localhost: blocks DNS rebinding (an attacker's domain resolving to 127.0.0.1), GETs included.
 * - Origin, when present, must be ours: blocks other websites POSTing from your browser.
 * A missing Origin is allowed for non-browser clients such as curl; hasApiToken is what stops those.
 */
export function isAllowedRequest(headers: IncomingHttpHeaders, port: number): boolean {
  const local = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!local.includes(headers.host ?? "")) return false;
  const origin = headers.origin;
  return origin === undefined || local.some((h) => origin === `http://${h}`);
}

/**
 * The API token is made once and only its SHA-256 is kept, in `file`. The token itself lives in
 * your browser. So an agent that reads the file (one approved `cat`) still can't call the API.
 * A plain hash is enough: the token is 32 random bytes, there is nothing to guess.
 * `token` is returned only when the file was just created: show it to the user once.
 */
export function loadOrCreateTokenHash(file: string): { hash: Buffer; token?: string } {
  if (!fs.existsSync(file)) return newToken(file, "wx");
  const hash = Buffer.from(fs.readFileSync(file, "utf8").trim(), "hex");
  if (hash.length !== 32) throw new Error(`${file} is not a token hash: delete it and restart for a new link`);
  return { hash };
}

/**
 * Every /api call must carry the token. An agent's approved `curl localhost:…` passes
 * isAllowedRequest, but it doesn't have the token.
 * EventSource can't set headers, so the event stream alone may pass it as ?token=.
 */
export function hasApiToken(headers: IncomingHttpHeaders, url: URL, hash: Buffer): boolean {
  const header = headers["x-sdlcopilot-token"];
  const given = typeof header === "string" ? header : url.pathname === "/api/events" ? url.searchParams.get("token") : null;
  return !!given && timingSafeEqual(sha256(given), hash); // both 32 bytes, whatever was sent
}

/**
 * A new token, replacing the old one (`npm run link`): for a new browser, or one that lost its token. The running
 * server reads the file again when a token doesn't match, so no restart. Whoever can write the data folder can
 * already change the lab's database, so this gives a process nothing it didn't have.
 */
export function newToken(file: string, flag = "w"): { hash: Buffer; token: string } {
  const token = randomBytes(32).toString("base64url");
  fs.writeFileSync(file, sha256(token).toString("hex") + "\n", { mode: 0o600, flag });
  fs.chmodSync(file, 0o600); // an existing file keeps its mode on write
  return { hash: sha256(token), token };
}

/** The link that hands a browser its token: after #, which browsers never send to a server. */
export const tokenLink = (port: number, token: string) => `http://localhost:${port}/#token=${token}`;

/** Each OS's own "open with the default app"; the link goes as one argument, no shell (on macOS and Linux). */
export function openInBrowser(link: string, done: (err: Error | null) => void = () => {}): void {
  // On Windows, start is a cmd builtin ("" is the window title); cmd re-parses its arguments, which is safe
  // here: the link is localhost plus a base64url token.
  const [opener, ...args] = ({ darwin: ["open"], win32: ["cmd", "/c", "start", '""'] } as Record<string, string[]>)[process.platform] ?? ["xdg-open"];
  execFile(opener, [...args, link], done);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest();
