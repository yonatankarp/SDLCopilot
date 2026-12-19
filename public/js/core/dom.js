// Everything the agent produces is untrusted (it can echo repo files, web pages, prompt injections),
// and this page can approve shell commands. So agent text is set via textContent, never as HTML, with one
// exception: md() (markdown.js) renders Markdown through DOMPurify, which keeps only formatting tags and https links.

export const $ = (id) => document.getElementById(id);

/** A feature's own stylesheet: it brings it, the page doesn't list it. */
export const stylesheet = (href) => document.head.append(el("link", { rel: "stylesheet", href }));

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
export const TOKEN = localStorage.getItem("token") ?? "";

export async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { "X-SDLCopilot-Token": TOKEN, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) noKey();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

let keyless = false;
/** Without the key every call fails: say so where the tickets would be, once, instead of an empty page. */
function noKey() {
  if (keyless) return;
  keyless = true;
  $("new-open").hidden = true; // nothing works without the key
  const cmd = el("code", {}, "npm run link");
  $("board").replaceChildren(el("section", { className: "no-key", role: "alert" },
    el("h2", {}, "This browser has no key for the lab"),
    el("p", {}, "The lab only answers a browser that has its key. In the lab's folder, run ", cmd,
      ": it makes a new key and opens the lab with it. Browsers with the old key need the new link too.")));
}

/** A part waiting for its data: a spinner and what it waits for, read out once. */
export const loading = (text = "Loading…") => el("p", { className: "loading", role: "status" }, text);
/** A part whose data didn't come: says so in place, instead of loading forever. */
export const loadFailed = (what, err) => el("p", { className: "load-failed", role: "alert" }, `Couldn't load ${what}: ${err.message}`);

export const report = (err) => keyless || alert(err.message); // no key: the page already says so
export const money = (n) => `$${(n || 0).toFixed(2)}`;
/** A ticket's cost, against the cost cap when there is one; attention styling at or over it. */
export const costSpan = (t) =>
  el("span", { className: t.capUsd != null && t.costUsd >= t.capUsd ? "cost over" : "cost" },
    t.capUsd != null ? `${money(t.costUsd)} / ${money(t.capUsd)}` : money(t.costUsd));
export const duration = (ms) => (ms == null ? "" : ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`);
