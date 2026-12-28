import { claimText, graphLayout } from "./deps.js";

// The backlog as a graph: a card per issue (one with no link sits in the first column), in columns by how deep it waits, with an
// arrow from each blocker to what it blocks. Cards are HTML (the board's own look), arrows an SVG under them.
// Pointing at a card lights its arrows and dims the rest. A card without a ticket has Start, as in the list.

const W = 240, H = 64, GAP_X = 72, GAP_Y = 16, HEAD = 28, LOOP = 44; // LOOP: room on the right for a cycle's arrows
const NS = "http://www.w3.org/2000/svg";

function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  node.append(...children);
  return node;
}

function div(className, ...children) {
  const node = document.createElement("div");
  node.className = className;
  for (const c of children) if (c != null) node.append(c);
  return node;
}

const caption = (col, last) => (col === last ? "Stuck on a cycle" : col === 0 ? "Start here" : col === 1 ? "Next" : `Step ${col + 1}`);

/**
 * list: issues from orderBacklog. label(i): its short name, like #12. taken(i): a ticket came from it. start(i): opens
 * the new-ticket dialog on it. Null if there's nothing to place.
 */
export function dependencyGraph(list, { label, taken, start }) {
  const { nodes, edges, cols, rows } = graphLayout(list, taken); // an issue a ticket took shows only while it blocks something
  if (!nodes.length) return null;
  const hasCycle = nodes.some((n) => n.cycle);
  const at = new Map(nodes.map((n) => [n.key, { n, x: n.col * (W + GAP_X), y: HEAD + n.row * (H + GAP_Y) }]));
  const width = cols * W + (cols - 1) * GAP_X + LOOP;
  const height = HEAD + rows * H + (rows - 1) * GAP_Y;
  const name = (key) => { const i = list.find((x) => x.key === key); return i ? label(i) : key; };

  const arrows = edges.map(({ from, to }) => {
    const a = at.get(from), b = at.get(to);
    const ya = a.y + H / 2, yb = b.y + H / 2;
    // Same column (a cycle): out of the right side and back in, downward arrows wider so a pair doesn't overlap;
    // otherwise right side to left side.
    const loop = yb > ya ? LOOP : LOOP / 2;
    const d = a.n.col === b.n.col
      ? `M${a.x + W},${ya} C${a.x + W + loop},${ya} ${b.x + W + loop},${yb} ${b.x + W + 4},${yb}`
      : `M${a.x + W},${ya} C${a.x + W + GAP_X / 2},${ya} ${b.x - GAP_X / 2},${yb} ${b.x - 4},${yb}`;
    return svg("path", { d, "data-from": from, "data-to": to, class: `edge${a.n.cycle && b.n.cycle ? " cycle" : ""}`, "marker-end": "url(#dep-arrow)" });
  });
  const marker = svg("defs", {}, svg("marker", { id: "dep-arrow", viewBox: "0 0 10 10", refX: 6, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" },
    svg("path", { d: "M1,1.5 L8,5 L1,8.5", fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-width": 1.6 })));
  const lines = svg("svg", { width, height, "aria-hidden": "true" }, marker, ...arrows);

  const heads = [...new Set(nodes.map((n) => n.col))].map((col) => {
    const h = div(`dep-col${hasCycle && col === cols - 1 ? " cycle" : ""}`, caption(col, hasCycle ? cols - 1 : -1));
    h.style.left = `${col * (W + GAP_X)}px`;
    h.style.width = `${W}px`;
    return h;
  });

  const graph = div("dep-canvas", lines, ...heads);
  graph.setAttribute("role", "group");
  graph.setAttribute("aria-label", "Dependency graph");
  graph.style.width = `${width}px`;
  graph.style.height = `${height}px`;
  const light = (key) => {
    graph.classList.toggle("focused", !!key);
    for (const p of arrows) p.classList.toggle("lit", p.dataset.from === key || p.dataset.to === key);
  };
  for (const n of nodes) {
    const { x, y } = at.get(n.key);
    const [repo, num] = n.key.split("#");
    const [tone, status] = n.cycle ? ["cycle", "In a cycle"] : taken(n) ? ["taken", "Ticket started"] : n.claim ? ["claimed", claimText(n)] : n.ready ? ["ready", "Ready"]
      : ["waits", `Waits on ${n.blockers.map(name).join(", ")}`];
    // The link covers the card (CSS), so the whole card opens the issue; Start sits above it. A link can't hold a button.
    const link = document.createElement("a");
    Object.assign(link, { href: `https://github.com/${repo}/issues/${num}`, target: "_blank", rel: "noopener noreferrer", className: "dep-title", title: `${label(n)} ${n.title}` });
    link.setAttribute("aria-label", `${label(n)} ${n.title}: ${status}`);
    const ref = document.createElement("span");
    ref.className = "dep-ref";
    ref.textContent = label(n);
    link.append(ref, ` ${n.title}`);
    const badge = div(`dep-status ${tone}`, status);
    badge.title = status; // a long "Waits on" list is cut short on the card
    const foot = div("dep-foot", badge);
    if (tone !== "taken") {
      const go = document.createElement("button");
      Object.assign(go, { type: "button", className: "dep-start", textContent: "Start" });
      go.setAttribute("aria-label", `Start ${label(n)}`);
      go.onclick = () => start(n);
      foot.append(go);
    }
    const card = div(`dep-card ${tone}`, link, foot);
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.onmouseenter = () => light(n.key);
    card.onmouseleave = () => light(null);
    card.addEventListener("focusin", () => light(n.key));
    card.addEventListener("focusout", () => light(null));
    graph.append(card);
  }
  return div("dep-graph", graph);
}
