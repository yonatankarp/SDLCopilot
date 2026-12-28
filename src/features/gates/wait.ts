// The shapes the issues feature's `blockersOf` returns: a feature may not import another, so they are written here.
export type BlockerRef = { key: string; label: string; url: string; title: string };
export type Unreadable = { key: string; label: string; why: string };

/** "Waiting for #67 to merge", "…#67 and #68…", "…#67, #68 and #69…". */
export function waitingText(labels: string[]): string {
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : (labels[0] ?? "");
  return `Waiting for ${list} to merge`;
}

/** A ticket's wait, kept in its `wait` item: what the plan will start with, and what the last checks found. */
export type WaitMeta = {
  state: "checking" | "waiting" | "stopped" | "released";
  pending: { prompt: string; resume: boolean; byYou: boolean };
  open: BlockerRef[];
  unreadable: Unreadable[];
  error: string;
  waited: boolean;
  note: string;
  at: number;
};
