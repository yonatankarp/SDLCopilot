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
 * Each browser has its own API token. Only their SHA-256s are kept, one per line in `file`; a token itself lives
 * in its browser. So an agent that reads the file (one approved `cat`) still can't call the API.
 * A plain hash is enough: the token is 32 random bytes, there is nothing to guess.
 * `token` is returned only when the file was just created: show it to the user once.
 */
export function loadOrCreateTokenHash(file: string): { hashes: Buffer[]; token?: string } {
  if (!fs.existsSync(file)) {
    const { hash, token } = newToken(file);
    return { hashes: [hash], token };
  }
  return { hashes: readHashes(file) };
}

function readHashes(file: string): Buffer[] {
  const hashes = fs.readFileSync(file, "utf8").trim().split(/\r?\n/).map((line) => Buffer.from(line, "hex"));
  if (hashes.some((h) => h.length !== 32)) throw new Error(`${file} is not a list of token hashes: delete it and restart for a new link`);
  return hashes;
}

/**
 * Every /api call must carry a token whose hash is in the list. An agent's approved `curl localhost:…` passes
 * isAllowedRequest, but it doesn't have one.
 * EventSource can't set headers, so the event stream alone may pass it as ?token=.
 */
export function hasApiToken(headers: IncomingHttpHeaders, url: URL, hashes: Buffer[]): boolean {
  const header = headers["x-sdlcopilot-token"];
  const given = typeof header === "string" ? header : url.pathname === "/api/events" ? url.searchParams.get("token") : null;
  if (!given) return false;
  const sent = sha256(given);
  return hashes.some((h) => timingSafeEqual(sent, h)); // both 32 bytes, whatever was sent
}

/**
 * One more token (`npm run link`): for a new browser, or one that lost its token. The others keep working; deleting
 * `file` and restarting signs every browser out. The running
 * server reads the file again when a token doesn't match, so no restart. Whoever can write the data folder can
 * already change the lab's database, so this gives a process nothing it didn't have.
 */
export function newToken(file: string): { hash: Buffer; token: string } {
  const exists = fs.existsSync(file);
  if (exists) readHashes(file); // a broken file would refuse the new link too: say so now
  const token = randomBytes(32).toString("base64url");
  fs.writeFileSync(file, sha256(token).toString("hex") + "\n", { mode: 0o600, flag: exists ? "a" : "wx" });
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
