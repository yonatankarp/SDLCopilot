import { money } from "./format.js";
// Everything the agent produces is untrusted (it can echo repo files, web pages, prompt injections),
// and this page can approve shell commands. So agent text is set via textContent, never as HTML, with one
// exception: md() (markdown.js) renders Markdown through DOMPurify, which keeps only formatting tags and https links.

export const $ = (id) => document.getElementById(id);

/** A feature's own stylesheet: it brings it, the page doesn't list it. */
export const stylesheet = (href) => document.head.append(el("link", { rel: "stylesheet", href }));

/** An icon: SVG path data drawn as strokes in a 20×20 box; CSS sets its size, stroke width and colour. */
export function icon(paths) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", width: 18, height: 18, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, String(v));
  for (const d of paths) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

/** A link to GitHub that opens in a new tab; null for any other address (a URL the server stored, not ours to trust). */
export const githubLink = (url, text = url, props = {}) => (/^https:\/\/github\.com\//.test(url ?? "") ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer", ...props }, text) : null);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  for (const c of children) if (c != null) node.append(c instanceof Node ? c : String(c));
  return node;
}

// The server prints http://localhost:PORT/#token=…; keep the token and drop it from the address bar.
// localStorage is per origin (port included), so a dev server an agent starts on another port can't read it.
const fromLink = new URLSearchParams(location.hash.slice(1)).get("token");
if (fromLink) {
  localStorage.setItem("token", fromLink);
  history.replaceState(null, "", location.pathname);
}
// Read at each request: a new link (npm run link) opened in another tab changes the key while this page is open.
export const token = () => localStorage.getItem("token") ?? "";

// The button you just pressed (or the one that sent a form): the request it starts locks it, and the buttons beside it,
// until the lab answers, so a slow answer can't be sent twice. Set while the click or submit is handled, then cleared.
let pressed = null;
const press = (b) => {
  pressed = b;
  setTimeout(() => (pressed = null));
};
document.addEventListener("click", (e) => press(e.target.closest?.("button") ?? null), true);
document.addEventListener("submit", (e) => press(e.submitter ?? e.target.querySelector("button[type=submit], button:not([type])")), true);

/** Disables the pressed button and the enabled buttons in its row or form; returns them, to enable again. */
function lock(button) {
  if (!button || button.disabled) return [];
  const row = button.closest(".actions, form") ?? button.parentElement;
  const all = [button, ...[...row.querySelectorAll("button")].filter((b) => b !== button && !b.disabled)];
  for (const b of all) b.disabled = true;
  button.setAttribute("aria-busy", "true");
  noteOf(row)?.remove(); // the last try's error goes when you try again
  return all;
}

export async function api(method, url, body) {
  const from = method === "GET" ? null : pressed; // its error shows under this button's row (report)
  const locked = lock(from);
  try {
    const res = await fetch(url, {
      method,
      headers: { "X-SDLCopilot-Token": token(), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) noKey();
    if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { near: from });
    return data;
  } finally {
    for (const b of locked) b.disabled = false; // a screen redrawn meanwhile has new buttons: these are gone
    locked[0]?.removeAttribute("aria-busy");
  }
}

let keyless = false;
/** Without the key every call fails: say so where the tickets would be, once, instead of an empty page. */
function noKey() {
  if (keyless) return;
  keyless = true;
  $("new-open").hidden = true; // nothing works without the key
  const cmd = el("code", {}, "npm run link");
  $("board").replaceChildren(el("section", { className: "no-key", role: "alert" },
    el("h2", {}, "This browser has no key for SDLCopilot"),
    el("p", {}, "SDLCopilot only answers a browser that has its key. In SDLCopilot's folder, run ", cmd,
      ": it makes a new key and opens SDLCopilot with it. Browsers with the old key need the new link too.")));
}

/** A part waiting for its data: a spinner and what it waits for, read out once. */
export const loading = (text = "Loading…") => el("p", { className: "loading", role: "status" }, text);
/** A part whose data didn't come: says so in place, instead of loading forever. */
export const loadFailed = (what, err) => el("p", { className: "load-failed", role: "alert" }, `Couldn't load ${what}: ${err.message}`);

/** A failed action, in the page: under the row of the button that started it (err.near), else at the foot of the page. */
export const report = (err) => keyless || say(err.message, err.near); // no key: the page already says so

const rowOf = (b) => b?.closest(".actions, form") ?? b?.parentElement;
const noteOf = (row) => (row?.nextElementSibling?.classList.contains("inline-note") ? row.nextElementSibling : null);
/** A message under a button's row; with no row on the page any more, at the foot of the page until you close it. */
export function say(text, near, tone = "danger") {
  const row = near?.isConnected ? rowOf(near) : null;
  if (row) {
    noteOf(row)?.remove();
    return row.after(el("p", { className: `inline-note tone-${tone}`, role: "alert" }, text));
  }
  $("page-note")?.remove();
  const close = el("button", { type: "button", className: "icon", ariaLabel: "Close" }, "✕");
  const note = el("div", { id: "page-note", className: `inline-note tone-${tone}`, role: "alert" }, el("span", {}, text), close);
  close.onclick = () => note.remove();
  document.body.append(note);
}

/**
 * Asks before an action you can't take back, in the page under `after`: what it does, then the action and Keep.
 * run(): the action; its error shows in the box. Resolves true once it ran, false on Keep (or Escape).
 */
export function ask(after, { title, text, yes, no = "Keep it", run, danger = true }) {
  after.parentElement.querySelector(":scope > .ask")?.remove();
  return new Promise((done) => {
    const go = el("button", { type: "button", className: danger ? "danger-fill" : "primary" }, yes);
    const keep = el("button", { type: "button" }, no);
    const box = el("div", { className: "ask", role: "alertdialog", ariaLabel: title }, el("strong", {}, title), el("p", {}, text), el("div", { className: "actions" }, go, keep));
    const end = (ran) => {
      box.remove();
      done(ran);
    };
    go.onclick = async () => {
      try {
        await run();
        end(true);
      } catch (err) {
        report(err);
      }
    };
    keep.onclick = () => end(false);
    box.onkeydown = (e) => void (e.key === "Escape" && (e.stopPropagation(), end(false))); // void: a false return would cancel every other key
    after.after(box);
    keep.focus();
  });
}
export { duration, money } from "./format.js"; // the one formatter of each, for the modules that draw
/** A ticket's cost, against the cost cap when there is one; attention styling at or over it. */
export const costSpan = (t) =>
  el("span", { className: t.capUsd != null && t.costUsd >= t.capUsd ? "cost over" : "cost" },
    t.capUsd != null ? `${money(t.costUsd)} / ${money(t.capUsd)}` : money(t.costUsd));
