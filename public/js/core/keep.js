// Cards that wait for you survive a redraw: the same item, still waiting, keeps its node (what you entered, its step).

/**
 * kept: Map<itemId, { sig: string, node }> from the last render.
 * shown: the items rendered, in order; nodes: their freshly rendered nodes (same order).
 * Returns { nodes, kept }: nodes with each fresh decision card swapped for the kept node when the item is unchanged,
 * and the new map (only today's decision cards).
 */
export function keepDecisions(kept, shown, nodes) {
  const next = new Map();
  const out = nodes.map((fresh, i) => {
    if (!fresh.classList.contains("decision")) return fresh;
    const id = shown[i].id;
    const sig = JSON.stringify(shown[i]);
    const prev = kept.get(id);
    const used = prev && prev.sig === sig ? prev.node : fresh;
    next.set(id, { sig, node: used });
    return used;
  });
  return { nodes: out, kept: next };
}
