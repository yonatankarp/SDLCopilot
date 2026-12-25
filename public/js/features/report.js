import { $, api, el, loadFailed, loading, money, report as showError, stylesheet } from "../core/dom.js";
import { select } from "../core/drawer.js";
import { duration } from "../core/format.js";
import { columns, hbars, legend, stack, tiles } from "../core/charts.js";
import { repoName } from "../core/state.js";
import { registerScreen } from "../core/screens.js";
import { tierCells } from "../shared/report.js";

// The Report screen: the same measures as each ticket's report.md, totalled across tickets.
stylesheet("/css/features/report.css");

const filters = { repo: "", from: "", to: "" };

const td = (...c) => el("td", {}, ...c);
const th = (t) => el("th", {}, t);
const pill = (text, title = "") => el("span", { className: "pill", title }, text);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const pct = (share) => `${Math.round(share * 100)}%`;
const card = (title, ...body) => el("section", { className: "report-card" }, el("h3", {}, title), ...body);
const none = (text) => el("p", { className: "muted" }, text);
const countBars = (groups) => (groups.length ? hbars(groups.map((g) => ({ label: g.reason, value: g.count, text: String(g.count) }))) : none("None."));
const KEYS = [["agent", "Agent working"], ["lab", "SDLCopilot working"], ["you", "Waiting for you"], ["ci", "Waiting for CI"], ["queued", "Queued"]];
const rowSplit = (r) => KEYS.map(([key, label]) => ({ key, label, ms: r[key] }));

/** Cost of the tickets created each day, oldest first, with the empty days between. */
function costPerDay(rows) {
  const by = new Map();
  for (const r of rows) by.set(day(r.createdAt), (by.get(day(r.createdAt)) ?? 0) + r.cost);
  const days = [...by.keys()].sort();
  const out = [];
  for (let t = Date.parse(days[0]); t <= Date.parse(days.at(-1)); t += 86_400_000) out.push({ label: day(t), value: by.get(day(t)) ?? 0, text: money(by.get(day(t)) ?? 0) });
  return out;
}

/** The "Tiers per phase" section: one card per phase, one row per tier. */
function tierSection(groups) {
  const heading = el("h3", { className: "report-heading" }, "Tiers per phase");
  const note = el("p", { className: "muted" }, "How each tier's work went, so you can set the TIER_* defaults on the Settings screen from data.");
  if (!groups?.length) return [heading, note, none("No agent runs match these filters.")];
  const cell = (text) => (text === "not applicable" ? el("td", { className: "muted" }, text) : td(text));
  const table = (g) => el("table", {}, el("thead", {}, el("tr", {}, ...["Tier", "Runs", "First pass", "Fix rounds (avg)", "Cost", "Per run"].map(th))),
    el("tbody", {}, ...g.rows.map((row) => {
      const c = tierCells(row);
      return el("tr", {}, td(el("strong", {}, row.tierLabel), el("div", { className: "report-tier-detail" }, c.detail)), td(String(row.runs)),
        el("td", { className: c.firstPass === "not applicable" ? "muted" : "" }, c.firstPass, ...c.notes.map((n) => pill(n))), cell(c.fixRounds), td(c.cost), td(c.perRun));
    })));
  return [heading, note, el("div", { className: "report-cards report-tiers" }, ...groups.map((g) => card(g.label, table(g))))];
}

function render(data) {
  const root = $("report");
  const repoSelect = el("select", { id: "report-repo", "aria-label": "Repository" }, el("option", { value: "" }, "All repos"), ...data.repos.map((r) => el("option", { value: r, title: r }, repoName(r))));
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

  const head = ["Title", "Repo", "Status", "Created", "Time split", "Agent", "SDLCopilot", "You", "CI", "Queued", "Asks", "Runs", "Cost"];
  const rows = data.rows.map((r) => {
    const tr = el("tr", { className: "report-row", tabIndex: 0 },
      td(r.title, ...(r.active ? [" ", pill("in progress")] : []), ...(r.partial ? [" ", pill("partial data", "Started before SDLCopilot recorded all of this")] : [])),
      el("td", { title: r.repo }, repoName(r.repo)), td(r.statusLabel), td(day(r.createdAt)), td(stack(rowSplit(r), duration, undefined, "mini")),
      td(duration(r.agent)), td(duration(r.lab)), td(duration(r.you)), td(duration(r.ci)), td(duration(r.queued)), td(String(r.asks)), td(String(r.runs)), td(money(r.cost)));
    tr.onclick = () => select(r.id);
    tr.onkeydown = (e) => void (e.key === "Enter" && select(r.id)); // void: a false return would cancel every other key
    return tr;
  });
  const t = s.totals;
  const foot = el("tfoot", {}, el("tr", {}, td(`Total (${s.count} tickets)`), td(""), td(""), td(""), td(""), td(duration(t.agent)), td(duration(t.lab)), td(duration(t.you)), td(duration(t.ci)), td(duration(t.queued)), td(String(t.asks)), td(String(t.runs)), td(money(t.cost))));
  const main = el("div", { className: "report-scroll" }, el("table", { className: "report-table" }, el("thead", {}, el("tr", {}, ...head.map(th))), el("tbody", {}, ...rows), foot));
  const note = s.partial > 0 ? el("p", { className: "muted" }, `Includes ${s.partial} ticket(s) with partial data.`) : null;
  const failed = s.phases.reduce((n, p) => n + p.failed, 0);
  const share = (key) => s.split.rows.find((r) => r.key === key)?.share ?? 0;
  const days = costPerDay(data.rows);

  root.replaceChildren(bar, asOf,
    tiles([
      { label: "Tickets", value: String(s.count), sub: `${s.active} in progress` },
      { label: "Cost", value: money(t.cost), sub: `${money(t.cost / s.count)} per ticket` },
      { label: "Time", value: duration(s.split.total), sub: `${pct(share("agent"))} agent working` },
      { label: "Waiting for you", value: duration(t.you), sub: `${pct(share("you"))} of the time` },
      { label: "Asks", value: String(t.asks), sub: `${(t.asks / s.count).toFixed(1)} per ticket` },
      { label: "Runs", value: String(t.runs), sub: failed ? `${failed} failed` : "none failed" },
    ]),
    el("div", { className: "report-cards" },
      card("Where the time went", stack(s.split.rows, duration, s.split.total), legend(s.split.rows, duration, s.split.total)),
      card("Cost per phase", s.phases.length
        ? hbars(s.phases.map((p) => ({ label: p.phase ?? "no phase recorded", sub: `${p.runs} run${p.runs === 1 ? "" : "s"}${p.failed ? `, ${p.failed} failed` : ""} · ${p.models.join("; ")}`, value: p.cost, text: money(p.cost) })))
        : none("No agent runs recorded.")),
      card("Cost by day created", days.length > 1 ? columns(days, "Cost by day created") : none(`All on ${days[0]?.label}: ${money(t.cost)}.`)),
      card("Asks", el("h4", {}, "Tool asks"), countBars(s.asks.tool), el("h4", {}, "Gates"), countBars(s.asks.gates))),
    ...tierSection(s.tiers),
    el("h3", { className: "report-heading" }, "Tickets"), main, ...(note ? [note] : []));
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

registerScreen({
  id: "report", label: "Report", paths: ["M3 17h14", "M5.5 14V9", "M10 14V4", "M14.5 14v-7"],
  onShow: () => {
    if (!$("report").childElementCount) $("report").replaceChildren(loading());
    loadReport();
  },
});
