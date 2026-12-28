// The backlog's order, from the issues' dependencies. Plain data in, plain data out, so a test can run it.

/**
 * Orders issues ({ key: "owner/name#n", blockedBy: [key], labels, createdAt }) so each comes after the issues it waits
 * for. Among the issues free to go next: the one that unblocks the most, then a bug, then the oldest.
 * Returns each issue with blockers (the open issues it waits for, from this list), ready (none), and cycle (it's in a
 * loop of issues waiting on each other). Those can't be ordered, nor what waits on them: they go after the rest.
 * An issue someone works on outside the lab (claim) goes last of all, even when others wait for it.
 * shortcut: a blocker outside the list (closed, another repo the lab doesn't offer, or past the 100 newest open issues
 * of its repo) is ignored; fetch blockers by number if that turns out to hide real ones.
 */
export function orderBacklog(list) {
  // GitHub names repos case-insensitively, and a remote URL may not use GitHub's case.
  const issues = list.map((i) => ({ ...i, key: i.key.toLowerCase(), blockedBy: i.blockedBy.map((b) => b.toLowerCase()) }));
  const byKey = new Map(issues.map((i) => [i.key, i]));
  const blockers = new Map(issues.map((i) => [i.key, [...new Set(i.blockedBy)].filter((b) => b !== i.key && byKey.has(b))]));
  const dependents = new Map(issues.map((i) => [i.key, []]));
  for (const [key, bs] of blockers) for (const b of bs) dependents.get(b).push(key);
  const bug = (i) => i.labels.some((l) => /bug/i.test(l));
  const claimed = (i) => Number(!!i.claim);
  const first = (a, b) => claimed(a) - claimed(b) || dependents.get(b.key).length - dependents.get(a.key).length || bug(b) - bug(a) || a.createdAt.localeCompare(b.createdAt);
  const waiting = new Map([...blockers].map(([k, bs]) => [k, bs.length]));
  const free = issues.filter((i) => !waiting.get(i.key));
  const out = [];
  while (free.length) {
    free.sort(first);
    const next = free.shift();
    out.push(next);
    for (const d of dependents.get(next.key)) if (waiting.set(d, waiting.get(d) - 1).get(d) === 0) free.push(byKey.get(d));
  }
  const placed = new Set(out.map((i) => i.key));
  const inCycle = (key) => { // it waits, through its blockers, on itself
    const seen = new Set();
    const walk = (k) => blockers.get(k).some((b) => b === key || (!seen.has(b) && seen.add(b) && walk(b)));
    return walk(key);
  };
  const rest = issues.filter((i) => !placed.has(i.key)).sort(first);
  return [...out, ...rest].sort((a, b) => claimed(a) - claimed(b)).map((i) => ({ ...i, blockers: blockers.get(i.key), ready: !blockers.get(i.key).length, cycle: !placed.has(i.key) && inCycle(i.key) }));
}

/** Who is on an issue outside the lab, in words: "PR #12 open", "Assigned to bo"; "" for nobody known. */
export const claimText = ({ claim }) => [claim?.pr && `PR #${claim.pr.number} open`, claim?.assignees.length && `Assigned to ${claim.assignees.join(", ")}`].filter(Boolean).join(" · ");

/**
 * Where each issue sits in the dependency graph: issues from orderBacklog, in its order. Every issue is placed, except
 * one hide(i) says to leave out that has no link (it waits on nothing, and nothing waits on it). col: how many issues deep it waits (0: on nothing), and an
 * issue in or behind a cycle goes in a last column of its own; row: its place in that column, in backlog order.
 * edges: blocker → issue.
 */
export function graphLayout(list, hide = () => false) {
  const keys = new Set(list.map((i) => i.key));
  const blockers = new Map(list.map((i) => [i.key, i.blockers.filter((b) => keys.has(b))]));
  const linked = new Set();
  for (const [k, bs] of blockers) if (bs.length) [k, ...bs].forEach((x) => linked.add(x));
  const depth = new Map();
  const visiting = new Set();
  const col = (k) => {
    if (depth.has(k)) return depth.get(k);
    if (visiting.has(k)) return Infinity; // back to itself: a cycle
    visiting.add(k);
    const d = Math.max(0, ...blockers.get(k).map((b) => col(b) + 1));
    visiting.delete(k);
    depth.set(k, d);
    return d;
  };
  const placed = list.filter((i) => linked.has(i.key) || !hide(i)).map((i) => ({ ...i, col: col(i.key) }));
  const last = Math.max(-1, ...placed.map((n) => n.col).filter(Number.isFinite)) + 1;
  const rows = [];
  const nodes = placed.map((n) => {
    const c = Number.isFinite(n.col) ? n.col : last;
    rows[c] = (rows[c] ?? 0) + 1;
    return { ...n, col: c, row: rows[c] - 1 };
  });
  const edges = nodes.flatMap((n) => blockers.get(n.key).map((b) => ({ from: b, to: n.key })));
  return { nodes, edges, cols: rows.length, rows: Math.max(0, ...rows.map((r) => r ?? 0)) };
}
