import { el, stylesheet } from "./dom.js";

// Small charts in plain HTML for the Report screen and the Debug tab. Every chart states its numbers in text too
// (a legend, a value beside each bar, or an aria-label), so colour never carries the meaning alone.
stylesheet("/css/core/charts.css");

const div = (cls, ...c) => el("div", { className: cls }, ...c);
const share = (part, total) => (total > 0 ? `${Math.round((part / total) * 100)}%` : "0%");

/** Headline numbers in a row of tiles: [{ label, value, sub?, tone?, title? }]. A tone colours the tile's top edge and number. */
export const tiles = (items) => div("viz-tiles", ...items.map((t) =>
  el("div", { className: `viz-tile${t.tone ? ` toned tone-${t.tone}` : ""}`, title: t.title ?? "" }, div("viz-tile-label", t.label), div("viz-tile-value", t.value), t.sub ? div("viz-tile-sub", t.sub) : null)));

/** One bar split into parts, coloured by key (s-<key> in charts.css): [{ key, label, ms }]. `fmt` formats a value. */
export function stack(rows, fmt, total = rows.reduce((s, r) => s + r.ms, 0), cls = "") {
  const shown = rows.filter((r) => r.ms > 0);
  const text = shown.map((r) => `${r.label} ${fmt(r.ms)} (${share(r.ms, total)})`).join(", ") || "nothing recorded";
  return el("div", { className: `viz-stack ${cls}`, role: "img", ariaLabel: text, title: text },
    ...shown.map((r) => el("span", { className: `s-${r.key}`, style: `flex-grow:${r.ms}` })));
}

/** The stack's key: a swatch, the label, the value and its share. */
export const legend = (rows, fmt, total = rows.reduce((s, r) => s + r.ms, 0)) =>
  div("viz-legend", ...rows.map((r) => div("viz-legend-row", el("span", { className: `viz-swatch s-${r.key}` }), el("span", { className: "viz-grow" }, r.label), el("span", { className: "viz-num" }, fmt(r.ms)), el("span", { className: "viz-share" }, share(r.ms, total)))));

/** Horizontal bars on one scale: [{ label, value, text, sub?, tone? }]. `text` is the value as written beside the bar. */
export function hbars(rows) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return div("viz-hbars", ...rows.map((r) => div(`viz-hbar ${r.tone ?? ""}`,
    div("viz-hbar-label", el("span", {}, r.label), r.sub ? el("span", { className: "viz-sub" }, r.sub) : null),
    div("viz-track", el("span", { style: `width:${max > 0 ? Math.max(1, (r.value / max) * 100) : 0}%` })),
    el("span", { className: "viz-num" }, r.text))));
}

/** Vertical bars over time: [{ label, value, text }], oldest first. Only the first and last labels are written. */
export function columns(points, name) {
  const max = Math.max(0, ...points.map((p) => p.value));
  const text = points.map((p) => `${p.label}: ${p.text}`).join(", ");
  return div("viz-cols-wrap",
    el("div", { className: "viz-cols", role: "img", ariaLabel: `${name}: ${text}` },
      ...points.map((p) => el("span", { className: "viz-col", title: `${p.label}: ${p.text}` }, el("span", { style: `height:${max > 0 ? Math.max(2, (p.value / max) * 100) : 0}%` })))),
    div("viz-cols-axis", el("span", {}, points[0]?.label ?? ""), el("span", {}, points.length > 1 ? points.at(-1).label : "")));
}

/**
 * Lanes on one time axis: [{ label, spans: [{ start, end, tone?, title }] }] between `from` and `to` (ms).
 * shortcut: a span shorter than 0.5% of the axis is drawn at that width, so it stays visible; fine at ticket scale.
 */
export function lanes(rows, from, to, fmt) {
  const len = Math.max(1, to - from);
  const at = (t) => ((t - from) / len) * 100;
  return div("viz-lanes",
    ...rows.map((r) => div("viz-lane", div("viz-lane-label", r.label),
      el("div", { className: "viz-lane-track", role: "img", ariaLabel: `${r.label}: ${r.spans.map((s) => s.title).join("; ")}` },
        ...r.spans.map((s) => el("span", { className: `viz-span ${s.tone ?? ""}`, title: s.title, style: `left:${at(s.start)}%;width:${Math.max(0.5, at(s.end) - at(s.start))}%` }))))),
    div("viz-lane", div("viz-lane-label", ""), div("viz-cols-axis", el("span", {}, "start"), el("span", {}, fmt(len)))));
}
