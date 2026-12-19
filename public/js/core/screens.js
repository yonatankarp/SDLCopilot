import { $, el } from "./dom.js";

// The side menu: a link per screen (Tickets, Backlog, Report…), the current one marked. A screen is a section of
// <main> shown alone under the header; its address is #id, so a reload or a bookmark lands on it. Features add
// their screen with registerScreen; the first one registered is the home screen.

const NS = "http://www.w3.org/2000/svg";
const screens = [];

/** paths: the icon's SVG path data, drawn as 1.6px strokes in a 20×20 box. */
function icon(paths) {
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", width: 18, height: 18, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, String(v));
  for (const d of paths) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

/**
 * id: the address (#id). section: the element's id, if not id. count(repo): a number for the badge, or nothing, in
 * one repo or ("") all: the menu shows all, the repo filter each repo's.
 * tone: the badge's tone ("attention" for things waiting on you). onShow: runs each time it's shown.
 */
export function registerScreen({ id, section = id, label, paths, count = () => 0, tone = "", onShow = () => {} }) {
  const badge = el("span", { className: `nav-count${tone ? ` tone-${tone}` : ""}`, hidden: true });
  const link = el("a", { href: `#${id}`, title: label }, icon(paths), el("span", { className: "nav-label" }, label), badge);
  screens.push({ id, section, label, count, onShow, link, badge });
  $("nav-items").append(link);
}

export const current = () => screens.find((s) => `#${s.id}` === location.hash) ?? screens[0];

/** The badges, from each screen's count. */
export function renderNav() {
  for (const s of screens) {
    const n = s.count("");
    s.badge.textContent = n ? String(n) : "";
    s.badge.hidden = !n;
  }
}

/** Shows the screen the address names (the home screen for any other). */
export function showScreen() {
  const shown = current();
  for (const s of screens) {
    $(s.section).hidden = s !== shown;
    if (s === shown) s.link.setAttribute("aria-current", "page");
    else s.link.removeAttribute("aria-current");
  }
  document.body.dataset.screen = shown.id;
  shown.onShow();
}
addEventListener("hashchange", showScreen);
