import { redact, type Signal } from "../../core/friction.ts";
import type { Item, Ticket } from "../../core/store.ts";

const ITEM_CHARS = 2_000;
const RECORD_CHARS = 40_000;

const cut = (s: string, n = ITEM_CHARS) => (s.length > n ? `${s.slice(0, n)}\n[cut]` : s);

/** What a model reads of the ticket: its request, spec and plan, then each friction with the step that came next. */
export function renderRecord(ticket: Pick<Ticket, "title" | "prompt">, items: Item[], signals: Signal[]): string {
  const doc = (kind: string) => items.findLast((i) => i.kind === kind && i.meta.state !== "changes_requested") ?? items.findLast((i) => i.kind === kind);
  const parts = [`# Ticket: ${ticket.title}\n\n${cut(ticket.prompt)}`];
  for (const k of ["spec", "plan"]) {
    const d = doc(k);
    if (d) parts.push(`## ${k}\n\n${cut(d.text)}`);
  }
  for (const s of signals) {
    const next = items.slice(s.at + 1).find((i) => ["build", "ship", "check", "assistant", "result"].includes(i.kind));
    parts.push(`## Friction: ${s.ref}\n\n${cut(s.text)}${next ? `\n\n### What came next (${next.kind})\n\n${cut(next.text)}` : ""}`);
  }
  return cut(redact(parts.join("\n\n")), RECORD_CHARS);
}
