import type { Item, Ticket } from "../../core/store.ts";

/** One piece of friction in a ticket's record: something that went wrong or that you had to say. */
export interface Signal {
  kind: "review" | "check" | "ci" | "comments" | "conflict" | "question" | "followup" | "sentback";
  /** How a proposal's evidence names it. */
  ref: string;
  text: string;
  /** The record item it came from (renderRecord shows what came next). */
  at: number;
}

const ITEM_CHARS = 2_000;
const RECORD_CHARS = 40_000;

/** The friction in a merged ticket's record, in order. None: nothing to learn from, and the retro costs nothing. */
export function frictionOf(items: Item[]): Signal[] {
  const out: Signal[] = [];
  const feedbacks = new Set(items.filter((i) => (i.kind === "spec" || i.kind === "plan") && i.meta.state === "changes_requested").map((i) => String(i.meta.feedback ?? "")));
  let firstUser = true;
  items.forEach((it, at) => {
    const m = it.meta;
    if (it.kind === "review" && Array.isArray(m.findings)) {
      (m.findings as { severity?: string; file?: string; title?: string; detail?: string }[]).forEach((f, n) =>
        out.push({ kind: "review", ref: `review round ${m.round ?? "?"} finding ${n + 1}`, text: `${f.severity ?? ""} ${f.file ?? ""}: ${f.title ?? ""}\n${f.detail ?? ""}`.trim(), at }));
    } else if (it.kind === "check" && m.passed === false) {
      out.push({ kind: "check", ref: `check (fix round ${m.fixRound ?? 0})`, text: `${m.command ?? ""}\n${it.text}`.trim(), at });
    } else if (it.kind === "ship" && m.run) {
      if (m.watch === "ci") out.push({ kind: "ci", ref: `CI failure on ${m.sha ?? "?"}`, text: it.text, at });
      else if (m.watch === "comments") out.push({ kind: "comments", ref: "PR comments", text: it.text, at });
      else if (m.watch === "conflict") out.push({ kind: "conflict", ref: "conflict resolution", text: it.text, at });
    } else if (it.kind === "request" && m.tool === "AskUserQuestion" && m.state !== "pending") {
      out.push({ kind: "question", ref: "question", text: `${it.text}\nAnswer state: ${String(m.state)}`, at });
    } else if ((it.kind === "spec" || it.kind === "plan") && m.state === "changes_requested") {
      out.push({ kind: "sentback", ref: `${it.kind} sent back`, text: String(m.feedback ?? ""), at });
    } else if (it.kind === "user") {
      if (firstUser) firstUser = false;
      else if (!it.text.startsWith("Approved the ") && !feedbacks.has(it.text)) out.push({ kind: "followup", ref: "follow-up", text: it.text, at });
    }
  });
  return out;
}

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

const SECRETS: RegExp[] = [
  /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bsk-[A-Za-z0-9_-]{16,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bxox[abprs]-[\w-]+/g,
  /\bBearer\s+[\w.~+/-]+/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
];

/** Replaces what looks like a credential with [redacted]. Pattern-based: a best effort, so nothing sent on is trusted blindly. */
export function redact(text: string): string {
  let out = text;
  for (const re of SECRETS) out = out.replace(re, "[redacted]");
  out = out.replace(/((?:password|passwd|secret|token|api[_-]?key)\s*[:=]\s*)(?:"[^"\n]*"|'[^'\n]*'|[^\s"',;]+)/gi, "$1[redacted]");
  // A long mixed-case run with a digit: a key. A 40-hex SHA has no uppercase, so it stays.
  return out.replace(/[A-Za-z0-9_-]{32,}/g, (m) => (/[A-Z]/.test(m) && /[a-z]/.test(m) && /\d/.test(m) ? "[redacted]" : m));
}
