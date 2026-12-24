import { frictionOf, redact } from "../../core/friction.ts";
import type { Item } from "../../core/store.ts";
import { ITEM_CHARS, normPath } from "./match.ts";

export type Memory = { kind: string; ref: string; text: string; key: string; file: string | null };

const clip = (s: string) => (s.length > ITEM_CHARS ? `${s.slice(0, ITEM_CHARS - 1)}…` : s);

/** What a merged ticket's record teaches: its review and security findings and the friction the retro knows, once each. */
export function memoriesOf(items: Item[], worktree: string): Memory[] {
  const found: { at: number; kind: string; ref: string; text: string; file: string | null }[] = [];
  for (const s of frictionOf(items)) found.push({ at: s.at, kind: s.kind, ref: s.ref, text: s.text, file: s.file ? normPath(s.file, worktree) : null });
  items.forEach((it, at) => {
    if (it.kind !== "security" || !Array.isArray(it.meta.findings)) return;
    (it.meta.findings as { severity?: string; file?: string; title?: string; exploit?: string }[]).forEach((f, n) =>
      found.push({
        at,
        kind: "security",
        ref: `security round ${it.meta.round ?? "?"} finding ${n + 1}`,
        text: `${f.severity ?? ""} ${f.file ?? ""}: ${f.title ?? ""}\n${f.exploit ?? ""}`.trim(),
        file: typeof f.file === "string" && f.file ? normPath(f.file, worktree) : null,
      }));
  });
  found.sort((a, b) => a.at - b.at); // stable
  const seen = new Set<string>();
  const out: Memory[] = [];
  for (const f of found) {
    const text = clip(redact(f.text));
    const key = text.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: f.kind, ref: f.ref, text, key, file: f.file });
  }
  return out;
}
