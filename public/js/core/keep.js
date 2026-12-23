// The Now screen that waits for you survives a redraw: the same item, still waiting, keeps its nodes (what you
// entered, its step, the focus).

/**
 * kept: { sig, node } from the last render, or null. waiting: what the screen waits on (its item and status), or
 * null when it waits on nothing. fresh: the screen just rendered.
 * Returns { node, kept }: the kept node while `waiting` is unchanged, else `fresh`; and what to keep for next time.
 */
export function keepOne(kept, waiting, fresh) {
  if (!waiting) return { node: fresh, kept: null };
  const sig = JSON.stringify(waiting);
  const node = kept?.sig === sig ? kept.node : fresh;
  return { node, kept: { sig, node } };
}
