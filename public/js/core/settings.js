import { $, api, el, loadFailed, loading, report, stylesheet } from "./dom.js";
import { registerScreen } from "./screens.js";

// The Settings screen: a value saved here beats an npm start flag, which beats the environment variable. Changes
// apply at once, except PORT and OPEN_BROWSER, which show "Restart to apply".
stylesheet("/css/core/settings.css");

function row(s, redraw) {
  const input = el("input", { value: s.saved ?? "", placeholder: s.saved === "" ? "(empty)" : s.flag ?? s.env ?? "(default)", "aria-label": s.name, spellcheck: false });
  const save = el("button", { type: "button" }, "Save");
  const reset = el("button", { type: "button", hidden: s.saved === null, title: "Use the flag's or the environment's value" }, "Reset");
  const post = (value) => api("POST", "/api/settings", { name: s.name, value }).then(redraw, report);
  save.onclick = () => post(input.value);
  input.onkeydown = (e) => e.key === "Enter" && post(input.value);
  reset.onclick = () => post(null);
  const from = { saved: "saved here", flag: "npm start flag", env: "environment", default: "default" }[s.source];
  const show = (v) => (v === null ? "—" : v === "" ? "(empty)" : v);
  return el("tr", {},
    el("td", {}, el("code", {}, s.name), el("div", { className: "muted" }, s.meaning)),
    el("td", { className: "settings-value" }, input, save, reset),
    el("td", { className: "muted" }, show(s.env)),
    el("td", { className: "muted" }, show(s.flag)),
    el("td", { className: "muted" }, from, ...(s.restart ? [" ", el("span", { className: "pill settings-pending" }, "Restart to apply")] : [])),
  );
}

function render({ file, settings }) {
  const redraw = (data) => render(data);
  $("settings").replaceChildren(
    el("p", { className: "muted" }, `Order: a ticket's tier and effort, then a value saved here, then npm start -- --name=value, then the environment. Saved in ${file}; changes apply right away, except PORT and OPEN_BROWSER (restart).`),
    el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Setting"), el("th", {}, "Value"), el("th", {}, "Environment"), el("th", {}, "Flag"), el("th", {}, "From"))), el("tbody", {}, ...settings.map((s) => row(s, redraw)))),
  );
}

registerScreen({
  id: "settings", label: "Settings", paths: ["M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z", "M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8"],
  onShow: () => {
    if (!$("settings").childElementCount) $("settings").replaceChildren(loading());
    api("GET", "/api/settings").then(render, (err) => $("settings").replaceChildren(loadFailed("the settings", err)));
  },
});
