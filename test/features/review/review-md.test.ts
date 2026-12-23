import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item } from "../../../src/core/store.ts";
import { renderReviews } from "../../../src/features/review/index.ts";
import { testTicket } from "../../lab.ts";

const ticket = testTicket({ title: "Fix add", createdAt: Date.UTC(2026, 11, 11, 9, 30) });
const review = (n: number, text: string, meta: Record<string, unknown>) => ({ id: `i${n}`, ticketId: ticket.id, kind: "review", text, meta, ts: ticket.createdAt + n * 1000 }) as Item;
const ran = { tier: "strong", effort: "high", model: "opus" };

test("review.md: each round with its verdict and who reviewed", () => {
  assert.equal(renderReviews(ticket, []), null, "no review yet: no file");
  const md = renderReviews(ticket, [
    review(1, "Misses AC2.\n\n### Blocking\n\n- **No negatives**", { round: 1, blocking: 1, ...ran }),
    review(2, "Does what the spec says.\n\nNo findings.", { round: 2, blocking: 0, ...ran }),
  ])!;
  assert.match(md, /## Round 1: 1 blocking, sent back to the build\n\n.* · strong \(high\), opus\n\nMisses AC2\./);
  assert.match(md, /## Round 2: passed/);
});

test("review.md lists captured screens", () => {
  const md = renderReviews(ticket, [review(1, "Layout broken.", { round: 1, blocking: 1, ...ran, visual: "- web · Inbox · dark: before and after" })])!;
  assert.match(md, /### Screens captured\n\n- web · Inbox · dark: before and after/);
});
