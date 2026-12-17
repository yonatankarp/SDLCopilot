import { $, api, el, loadFailed, loading, money, report as showError, stylesheet } from "../core/dom.js";
import { select } from "../core/drawer.js";
import { duration } from "../core/format.js";

// The Report screen: the same measures as each ticket's report.md, totalled across tickets.
stylesheet("/css/features/report.css");

const filters = { repo: "", from: "", to: "" };
let showing = false;

const td = (...c) => el("td", {}, ...c);
const th = (t) => el("th", {}, t);
const pill = (text, title = "") => el("span", { className: "pill", title }, text);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const pct = (share) => `${Math.round(share * 100)}%`;
const card = (title, ...body) => el("section", { className: "report-card" }, el("h3", {}, title), ...body);
const table = (head, rows) => el("table", {}, el("thead", {}, el("tr", {}, ...head.map(th))), el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((c) => td(c))))));
const groupsTable = (groups) => (groups.length ? table(["Reason", "Count"], groups.map((g) => [g.reason, String(g.count)])) : el("p", { className: "muted" }, "None."));

function render(data) {
  const root = $("report");
  const repoSelect = el("select", { id: "report-repo", "aria-label": "Repository" }, el("option", { value: "" }, "All repos"), ...data.repos.map((r) => el("option", { value: r }, r)));
  repoSelect.value = filters.repo;
  const from = el("input", { type: "date", value: filters.from, "aria-label": "From" });
  const to = el("input", { type: "date", value: filters.to, "aria-label": "To" });
  const refresh = el("button", { type: "button" }, "Refresh");
  repoSelect.onchange = () => ((filters.repo = repoSelect.value), loadReport());
  from.onchange = () => ((filters.from = from.value), loadReport());
  to.onchange = () => ((filters.to = to.value), loadReport());
  refresh.onclick = () => loadReport();
  const bar = el("div", { className: "report-filters" }, el("label", {}, "Repo ", repoSelect), el("label", {}, "From ", from), el("label", {}, "To ", to), refresh);
  const asOf = el("p", { className: "muted" }, `As of ${new Date(data.asOf).toLocaleString()}`);
  const s = data.summary;
  if (!s.count) return root.replaceChildren(bar, asOf, el("p", {}, "No tickets match these filters."));

  const head = ["Title", "Repo", "Status", "Created", "Agent", "Lab", "You", "CI", "Queued", "Asks", "Runs", "Cost"];
  const rows = data.rows.map((r) => {
    const tr = el("tr", { className: "report-row", tabIndex: 0 },
      td(r.title, ...(r.active ? [" ", pill("in progress")] : []), ...(r.partial ? [" ", pill("partial data", "Started before the lab recorded all of this")] : [])),
      td(r.repo), td(r.statusLabel), td(day(r.createdAt)), td(duration(r.agent)), td(duration(r.lab)), td(duration(r.you)), td(duration(r.ci)), td(duration(r.queued)), td(String(r.asks)), td(String(r.runs)), td(money(r.cost)));
    tr.onclick = () => select(r.id);
    tr.onkeydown = (e) => e.key === "Enter" && select(r.id);
    return tr;
  });
  const t = s.totals;
  const foot = el("tfoot", {}, el("tr", {}, td(`Total (${s.count} tickets)`), td(""), td(""), td(""), td(duration(t.agent)), td(duration(t.lab)), td(duration(t.you)), td(duration(t.ci)), td(duration(t.queued)), td(String(t.asks)), td(String(t.runs)), td(money(t.cost))));
  const main = el("table", { className: "report-table" }, el("thead", {}, el("tr", {}, ...head.map(th))), el("tbody", {}, ...rows), foot);
  const note = s.partial > 0 ? el("p", { className: "muted" }, `Includes ${s.partial} ticket(s) with partial data.`) : null;

  root.replaceChildren(bar, asOf, main, ...(note ? [note] : []),
    el("div", { className: "report-cards" },
      card("Where the time went", table(["", "Time", "Share"], [...s.split.rows.map((r) => [r.label, duration(r.ms), pct(r.share)]), ["Total", duration(s.split.total), ""]])),
      card("Asks", el("h4", {}, "Tool asks"), groupsTable(s.asks.tool), el("h4", {}, "Gates"), groupsTable(s.asks.gates)),
      card("Runs and cost per phase", s.phases.length ? table(["Phase", "Runs", "Failed", "Models", "Cost"], s.phases.map((p) => [p.phase, String(p.runs), String(p.failed), p.models.join("; "), money(p.cost)])) : el("p", { className: "muted" }, "No agent runs recorded."))));
}

export async function loadReport() {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  try {
    render(await api("GET", `/api/report?${params}`));
  } catch (err) {
    // The first load says so in place; a refresh that fails keeps the report you have and alerts.
    if ($("report").querySelector(".loading")) $("report").replaceChildren(loadFailed("the report", err));
    else showError(err);
  }
}

$("report-open").onclick = () => {
  showing = !showing;
  $("report").hidden = !showing;
  $("board").hidden = showing;
  $("report-open").textContent = showing ? "Back to tickets" : "Report";
  if (showing && !$("report").childElementCount) $("report").replaceChildren(loading());
  if (showing) loadReport();
};
