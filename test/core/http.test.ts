import { test } from "node:test";
import assert from "node:assert/strict";
import type http from "node:http";
import { HttpError, or, sendError } from "../../src/core/http.ts";

function fake(headersSent = false) {
  const r = { headersSent, status: 0, body: "", calls: 0, writeHead(s: number) { this.calls++; this.status = s; }, end(b: string) { this.calls++; this.body = b; } };
  return r;
}
const asRes = (r: object) => r as unknown as http.ServerResponse;
function capture(fn: (logged: unknown[][]) => void | Promise<void>) {
  const orig = console.error;
  const logged: unknown[][] = [];
  console.error = (...a: unknown[]) => void logged.push(a);
  return Promise.resolve(fn(logged)).finally(() => { console.error = orig; });
}

test("an HttpError sends its status and message", () => capture((logged) => {
  const r = fake();
  sendError(asRes(r), new HttpError(404, "No such ticket"));
  assert.equal(r.status, 404);
  assert.equal(r.body, '{"error":"No such ticket"}');
  assert.equal(logged.length, 0);
}));

test("an unexpected Error sends its message, never its stack, and logs it in full", () => capture((logged) => {
  const r = fake();
  const err = new Error("git failed");
  sendError(asRes(r), err);
  assert.equal(r.status, 500);
  assert.equal(r.body, '{"error":"git failed"}');
  assert.doesNotMatch(r.body, /\bat |\.ts:/);
  assert.equal(logged[0]![0], err);
  assert.match(err.stack!, /\n\s+at /);
}));

test("a non-Error or an empty message sends the generic message", () => capture(() => {
  for (const e of ["boom", { secret: 1 }, new Error("")]) {
    const r = fake();
    sendError(asRes(r), e);
    assert.equal(r.status, 500);
    assert.equal(r.body, '{"error":"Internal error: see the server log"}');
    assert.ok(!r.body.includes("boom") && !r.body.includes("secret"));
  }
}));

test("or() turns a thrown Error into its status with the message only", async () => {
  const err = await or(400, () => { throw new Error("bad input"); }).then(() => null, (e) => e);
  assert.ok(err instanceof HttpError);
  assert.equal(err.status, 400);
  assert.equal(err.message, "bad input");
  const r = fake();
  sendError(asRes(r), err);
  assert.equal(r.status, 400);
  assert.equal(r.body, '{"error":"bad input"}');
});

test("nothing is sent when headers are already out", () => capture(() => {
  const r = fake(true);
  sendError(asRes(r), new HttpError(400, "x"));
  assert.equal(r.calls, 0);
}));
