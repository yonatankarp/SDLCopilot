import { el, icon } from "./dom.js";
import { state, status, stepLabel } from "./state.js";

// Small parts every screen draws the same way: the steps track, a tone's icon, how long ago. Features use them
// without depending on the board.

// spec → plan → build → review → ship: the phases, then the steps statuses add after them (ship), as the server lists them.
const allSteps = () => [...new Set([...state.phases, ...Object.values(state.statuses).map((s) => s.step).filter((s) => s && s !== "finished")])];
const stepOf = (t, all) => (status(t).step === "finished" ? all.length : all.indexOf(status(t).step ?? t.phase));

/** The phases as a track: done, the current one, to come. Its words are for the eye; the label says where it is. */
export function stepper(t) {
  const all = allSteps();
  const i = stepOf(t, all);
  const failed = status(t).tone === "danger";
  return el("ol", { className: "phase-track", ariaLabel: i < 0 ? "Not started" : i >= all.length ? "All steps done" : `Step ${i + 1} of ${all.length}: ${stepLabel(all[i])}` },
    ...all.map((s, k) => el("li", { className: k < i ? "done" : k === i ? (failed ? "now failed" : "now") : "", ariaHidden: "true" }, stepLabel(s))));
}

/** Each tone's icon, on a tile of its colour. */
const ICONS = {
  danger: ["M10 3.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13z", "M10 6.8v3.7", "M10 13.2v.1"],
  attention: ["M4 4.5h12v8.5H9.5L6 16v-3H4z", "M7.5 8.75h5"],
  success: ["M4.5 10.5l3.5 3.5 7.5-8"],
  active: ["M6.5 4.5v11l9-5.5z"],
  neutral: ["M10 3.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13z", "M10 6.5V10l2.5 1.5"],
  merged: ["M6 3.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M6 13.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M14 13.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M6 6.6v6.8", "M14 13.4V8.5A2.5 2.5 0 0 0 11.5 6H9", "M10.5 4.5L9 6l1.5 1.5"],
};
// Waiting for you is not a failure: the attention icon in the accent, so red and orange only ever mean something failed.
/** The colour a tone is drawn in. */
export const toneColour = (tone) => (tone === "attention" ? "active" : tone);
export const toneIcon = (tone) => el("span", { className: `tone-icon tone-${toneColour(tone)}`, ariaHidden: "true" }, icon(ICONS[tone] ?? ICONS.neutral));

/**
 * Draws `root` again (`draw`) and puts the keyboard focus back on the same control in the new nodes: inside a
 * ticket's row or chip (data-ticket), the control at the same place in it; elsewhere, the control with the same text.
 */
export function keepFocus(root, draw) {
  const a = document.activeElement;
  if (!a || a === root || !root.contains(a)) return draw();
  const FOCUSABLE = "button, a[href], input, select, textarea, [tabindex]";
  const owner = a.closest("[data-ticket]");
  const at = owner && (owner === a ? -1 : [...owner.querySelectorAll(FOCUSABLE)].indexOf(a));
  const text = a.textContent;
  draw();
  if (a.isConnected) return;
  const scope = owner ? root.querySelector(`[data-ticket="${CSS.escape(owner.dataset.ticket)}"]`) : root;
  const same = !scope ? null : owner ? (at < 0 ? scope : scope.querySelectorAll(FOCUSABLE)[at]) : [...scope.querySelectorAll(FOCUSABLE)].find((n) => n.textContent === text);
  same?.focus({ preventScroll: true });
}

/**
 * Arrow keys (down and up in a vertical list), Home and End move between a tablist's tabs and open the one they
 * reach; only the open tab is in the Tab order. Returns sync(), to call after the selected tab changes.
 */
export function roveTabs(list) {
  const all = () => [...list.querySelectorAll('[role="tab"]')];
  const usable = () => all().filter((t) => !t.hidden && !t.disabled);
  const sync = () => {
    const on = usable().find((t) => t.ariaSelected === "true") ?? usable()[0];
    for (const t of all()) t.tabIndex = t === on ? 0 : -1;
  };
  list.addEventListener("keydown", (e) => {
    const tabs = usable();
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const [next, prev] = list.ariaOrientation === "vertical" ? ["ArrowDown", "ArrowUp"] : ["ArrowRight", "ArrowLeft"];
    const j = { [next]: i + 1, [prev]: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    const t = tabs[(j + tabs.length) % tabs.length];
    t.focus();
    t.click();
  });
  sync();
  return sync;
}

/** How long ago, in plain words. */
export const ago = (ts) => {
  const m = Math.floor((Date.now() - ts) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
};
