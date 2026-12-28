import { $, api, el, icon, loadFailed, loading, stylesheet } from "./dom.js";
import { registerScreen } from "./screens.js";
import { stepLabel } from "./state.js";
import { keepFocus, roveTabs } from "./ui.js";

// The Settings screen: a value saved here beats an npm start flag, which beats the environment variable. Changes
// apply at once, except PORT and OPEN_BROWSER, which show "Restart to apply".
// Sections down the side, a short title and the right control for each setting; the server's list says which exist,
// what they mean and where each value comes from. A setting not described here still shows, as text, under Other.
stylesheet("/css/core/settings.css");

// kind: text, number (unit), money, list (comma-separated), toggle (on/off values), choice (options), agent (the server's), model, tier.
const SECTIONS = [
  { id: "general", title: "General", blurb: "Where SDLCopilot finds repos, and how it starts.", tone: "--series-1", icon: ["M3 6.5h5l1.5 2H17v7.5H3z"], settings: {
    REPO_ROOTS: { title: "Repo folders", kind: "list", hint: "Folders searched for git repos you can pick." },
    TARGET_REPO: { title: "Extra repo", kind: "text", hint: "One more repo to offer, picked first in the new-ticket form." },
    PORT: { title: "Port", kind: "number", hint: "SDLCopilot listens on 127.0.0.1 at this port." },
    OPEN_BROWSER: { title: "Open the browser on first start", kind: "toggle", on: "1", off: "0", fallback: "0", hint: "Opens the link with the page's key when SDLCopilot starts." },
  } },
  { id: "runs", title: "Agent runs", blurb: "How many agents work at once, and how far each may go.", tone: "--series-3", icon: ["M6 4.5v11l9-5.5z"], settings: {
    MAX_PARALLEL: { title: "Tickets at once", kind: "number", unit: "tickets", hint: "Tickets whose agent runs at the same time." },
    MAX_TURNS: { title: "Turns per run", kind: "number", unit: "turns", hint: "A run stops after this many turns." },
    LOOP_LIMIT: { title: "Loop breaker", kind: "number", unit: "repeats", hint: "A run that repeats the same failing command, or undoes the same edit, this many times stops and waits for you. 0 turns it off." },
    VERIFY_ALLOWED_DOMAINS: { title: "Network allowlist", kind: "list", empty: "None: add a host", hint: "Hosts that checks and the agent's sandboxed commands may reach. None by default." },
  } },
  { id: "budget", title: "Budget", blurb: "Dollar caps, per run and per ticket.", tone: "--series-4", icon: ["M10 3v14", "M13.5 6.5c-.6-1-1.9-1.5-3.5-1.5-2 0-3.5 1-3.5 2.5 0 3.5 7 2 7 5.5 0 1.5-1.5 2.5-3.5 2.5-1.7 0-3-.6-3.6-1.7"] , settings: {
    MAX_BUDGET_USD: { title: "Per run", kind: "money", hint: "What one run may spend, except the build's." },
    MAX_BUILD_BUDGET_USD: { title: "Per build run", kind: "money", placeholder: "same as per run", hint: "What one run in the build's session may spend. Same as per run unless set." },
    MAX_TICKET_USD: { title: "Per ticket", kind: "money", hint: "What one ticket may spend in all." },
  } },
  { id: "checks", title: "Checks and review", blurb: "Time limits and how many times the agent may try again.", tone: "--series-2", icon: ["M4 10.5l3.5 3.5L16 5.5"], settings: {
    CHECK_TIMEOUT_MIN: { title: "Check time limit", kind: "number", unit: "min", hint: "A check run is stopped after this long." },
    MAX_FIX_ROUNDS: { title: "Fixes after failing checks", kind: "number", unit: "rounds", hint: "Times the agent may fix and run the checks again before the ticket waits for you." },
    MAX_REVIEW_ROUNDS: { title: "Fixes after a blocking review", kind: "number", unit: "rounds", hint: "Times the agent may answer a review that blocks the change." },
    MAX_SECURITY_ROUNDS: { title: "Fixes after a blocking security review", kind: "number", unit: "rounds", hint: "Times the agent may answer a security review that blocks the change." },
    TEST_PATTERNS: { title: "Test file patterns", kind: "list", mono: true, hint: "Regular expressions for test files. Built-in ones unless set." },
    SECURITY_PATTERNS: { title: "Security patterns", kind: "list", mono: true, hint: "Regular expressions the security review flags in a diff. Built-in ones unless set." },
  } },
  { id: "prs", title: "Pull requests", blurb: "Watching PRs, and what waits for you before a merge.", tone: "--tone-merged", icon: ["M7.5 5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z", "M7.5 15a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z", "M15.5 5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z", "M6 6.5v7", "M14 6.5c0 4-8 3-8 7"], settings: {
    RISKY_PATHS: { title: "Risky paths", kind: "list", mono: true, hint: "Globs: a PR changing one waits for you before it merges. Built-in ones unless set; remove them all to turn it off." },
    MERGE_METHOD: { title: "Merge method", kind: "choice", options: ["merge", "squash", "rebase"], fallback: "merge", hint: "How SDLCopilot merges a pull request: a merge commit, one squashed commit, or the commits rebased. Pick one the repository allows." },
    PR_POLL_MIN: { title: "Look at open PRs every", kind: "number", unit: "min", hint: "How often SDLCopilot reads CI, reviews and comments on its pull requests." },
    MAX_PR_RUNS: { title: "Agent runs per PR", kind: "number", unit: "runs", hint: "Runs on one open PR since your last message." },
    MAIN_CI_WATCH_MIN: { title: "Wait for CI to start after a merge", kind: "number", unit: "min", hint: "How long SDLCopilot waits for CI to start on the merge commit. Checks still running are followed for up to 24 hours, to catch a merge that breaks the base branch." },
    RETRO: { title: "Retro after a merge", kind: "toggle", on: "on", off: "off", fallback: "on", hint: "The agent looks back at the ticket and proposes instruction changes." },
    MEMORY: { title: "Repo memory", kind: "toggle", on: "on", off: "off", fallback: "on", hint: "Remembers review findings and fixes from merged tickets, and shows matching ones to later tickets in the same repo." },
  } },
  { id: "issues", title: "Issues", blurb: "Starting GitHub issues without you.", tone: "--series-5", icon: ["M4 4.5h12v8H11l-3 3v-3H4z"], settings: {
    AUTO_START: { title: "Start ready issues", kind: "toggle", on: "on", off: "off", fallback: "off", hint: "Starts open issues labelled \u201cagent: ready\u201d by owners, members and collaborators, in the GitHub repos you can pick." },
    ISSUE_POLL_MIN: { title: "Look for ready issues every", kind: "number", unit: "min", hint: "How often SDLCopilot looks for issues to start, while Start ready issues is on." },
  } },
  { id: "agents", title: "Agents", blurb: "Which agent does each phase. Claude can do them all; Codex can do the reviews.", tone: "--tone-success", icon: ["M4 7h12v9H4z", "M10 4v3M7.5 11h.01M12.5 11h.01"], settings: {
    AGENT_REVIEW: {},
    AGENT_SECURITY: {},
    CODEX_MODEL: { title: "Codex's model", kind: "text", hint: "What Codex runs on, whatever the phase's tier. Only models the lab knows the price of, so it can stop a run at its budget." },
  } },
  { id: "models", title: "Models", blurb: "Which model each tier is, and each phase's tier and effort.", tone: "--tone-active", icon: ["M6 6h8v8H6z", "M8 3v3M12 3v3M8 14v3M12 14v3M3 8h3M3 12h3M14 8h3M14 12h3"], settings: {
    MODEL_STRONG: { title: "Strong tier", kind: "model", hint: "The model behind the strong tier: any name the agent SDK accepts." },
    MODEL_BALANCED: { title: "Balanced tier", kind: "model", hint: "The model behind the balanced tier: any name the agent SDK accepts." },
    MODEL_FAST: { title: "Fast tier", kind: "model", hint: "The model behind the fast tier: any name the agent SDK accepts." },
  } },
];
// Settings name the security phase in full ("Security phase" reads like the lab's own security).
const PHASES = { security: "Security review" };
const OTHER = { id: "other", title: "Other", blurb: "Settings without a section yet.", tone: "--tone-neutral", icon: ["M5 10h.01M10 10h.01M15 10h.01"], settings: {} };

function describe(s) {
  const phase = /^(TIER|AGENT)_(.+)$/.exec(s.name);
  if (phase) {
    const p = phase[2].toLowerCase();
    const title = PHASES[p] ?? stepLabel(p);
    const why = Object.values(s.cannot ?? {}).join(". ");
    if (phase[1] === "AGENT") return { sec: SECTIONS.find((x) => x.id === "agents"), meta: { title: `${title} phase`, kind: "agent", hint: why ? `${why}.` : `Who does the ${title.toLowerCase()}, from the next run on.` } };
    return { sec: SECTIONS.at(-1), meta: { title: `${title} phase`, kind: "tier", phase: p, hint: `The tier and effort a new ticket's ${title.toLowerCase()} phase starts with. The new-ticket form can change them.` } };
  }
  for (const sec of SECTIONS) if (sec.settings[s.name]) return { sec, meta: sec.settings[s.name] };
  return { sec: OTHER, meta: { title: s.name, kind: "text" } };
}
const defaultOf = (s) => /\(default ([^)]*)\)/.exec(s.meaning)?.[1] ?? null;

const FROM = { saved: ["Saved", "tone-active"], flag: ["Flag", "tone-merged"], env: ["Environment", "tone-success"] };
let ui = { tab: "general", query: "", errors: new Map(), drafts: new Map(), saved: null, focus: null };
let models = null;
let last = null;
/** A list setting's value still on its way to the server, by name. */
const sending = new Map();

async function post(name, value) {
  ui.errors.delete(name);
  ui.drafts.delete(name);
  try {
    const data = await api("POST", "/api/settings", { name, value });
    ui.saved = name;
    if (/^(MODEL|TIER)_/.test(name)) models = await api("GET", "/api/models").catch(() => models);
    render(data);
    setTimeout(() => ui.saved === name && ((ui.saved = null), last && render(last)), 1600);
  } catch (err) {
    ui.errors.set(name, err.message);
    if (typeof value === "string") ui.drafts.set(name, value); // the box keeps what was refused, to fix it
    render(last);
  }
}

function control(s, meta) {
  const id = `set-${s.name}`;
  const current = s.saved ?? "";
  if (meta.kind === "toggle") {
    const on = (s.effective ?? meta.fallback) === meta.on;
    const box = el("input", { type: "checkbox", id, checked: on, role: "switch", className: "switch" });
    box.onchange = () => post(s.name, box.checked ? meta.on : meta.off);
    return box;
  }
  if (meta.kind === "choice" || meta.kind === "agent") {
    const agents = Object.fromEntries((last?.agents ?? []).map((a) => [a.name, a.label]));
    const options = meta.options ?? Object.keys(agents).filter((a) => !s.cannot?.[a]);
    const now = s.effective ?? meta.fallback ?? options[0];
    if (options.length === 1) return el("span", { id, className: "setting-only" }, `${agents[options[0]]} only`);
    return el("div", { className: "segmented", role: "group", ariaLabel: meta.title, id },
      ...options.map((o) => {
        const b = el("button", { type: "button", ariaPressed: String(o === now) }, agents[o] ?? o[0].toUpperCase() + o.slice(1));
        b.onclick = () => o !== now && post(s.name, o);
        return b;
      }));
  }
  if (meta.kind === "list") {
    const split = (v) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    const items = split(s.effective);
    // The add box can outlive this render (render keeps the box you type in), and a second Enter can come before the
    // first save answers: its keys build on the list last sent, else the list as saved now.
    const now = () => sending.get(s.name) ?? split((last?.settings?.find((x) => x.name === s.name) ?? s).effective);
    const save = (list) => {
      sending.set(s.name, list);
      post(s.name, list.join(",")).finally(() => sending.get(s.name) === list && sending.delete(s.name));
    };
    const add = el("input", { id, placeholder: items.length ? "Add…" : s.effective === "" ? "None: add one" : meta.empty ?? "Built-in defaults: add to replace them", spellcheck: false });
    add.onkeydown = (e) => {
      if ((e.key === "Enter" || e.key === ",") && add.value.trim()) {
        e.preventDefault();
        ui.focus = id;
        save([...now(), ...split(add.value)]);
      } else if (e.key === "Backspace" && !add.value && now().length) save(now().slice(0, -1));
    };
    add.onblur = () => add.value.trim() && save([...now(), add.value.trim()]);
    return el("div", { className: `chips${meta.mono ? " mono" : ""}`, onclick: () => add.focus() },
      ...items.map((v, i) => {
        const x = el("button", { type: "button", className: "chip-x", ariaLabel: `Remove ${v}`, title: "Remove" }, "×");
        x.onclick = (e) => (e.stopPropagation(), save(items.filter((_, j) => j !== i)));
        return el("span", { className: "chip", title: v }, el("span", { className: "chip-text" }, v), x);
      }),
      add);
  }
  if (meta.kind === "tier") {
    const d = models?.defaults?.[meta.phase];
    const [tier, effort] = (s.saved ?? "").split(":");
    const pick = (label, list, value, def) => {
      const sel = el("select", { ariaLabel: `${meta.title} ${label}` }, el("option", { value: "" }, `${def ?? "default"} (default)`), ...list.map((v) => el("option", { value: v, selected: v === value }, v)));
      return sel;
    };
    const t = pick("tier", models?.tiers ?? ["strong", "balanced", "fast"], tier, s.saved ? null : d?.tier);
    const e = pick("effort", models?.efforts ?? ["low", "medium", "high", "xhigh", "max"], effort, s.saved ? null : d?.effort);
    t.id = id;
    const save = () => (t.value || e.value ? post(s.name, `${t.value || d?.tier || "balanced"}:${e.value || d?.effort || "medium"}`) : post(s.name, null));
    t.onchange = save;
    e.onchange = save;
    return el("div", { className: "tier-pick" }, t, e);
  }
  const input = el("input", { id, value: ui.drafts.get(s.name) ?? current, placeholder: s.flag ?? s.env ?? meta.placeholder ?? defaultOf(s) ?? (meta.kind === "money" ? "no cap" : "not set"), spellcheck: false, autocomplete: "off" });
  if (meta.kind === "number" || meta.kind === "money") Object.assign(input, { type: "number", min: 0, step: meta.kind === "money" ? "0.5" : "1", inputMode: "decimal" });
  if (meta.kind === "model") input.setAttribute("list", "settings-models");
  input.onchange = () => (input.value.trim() === current ? null : post(s.name, input.value.trim() === "" ? null : input.value));
  input.onkeydown = (e) => void (e.key === "Enter" && input.blur()); // void: a false return would cancel every other key
  return el("div", { className: `field ${meta.kind}` },
    ...(meta.kind === "money" ? [el("span", { className: "affix" }, "$")] : []),
    input,
    ...(meta.unit ? [el("span", { className: "affix" }, meta.unit)] : []));
}

function row(s) {
  const { meta } = describe(s);
  const [fromText, tone] = FROM[s.source] ?? ["Default", ""];
  const back = s.flag !== null ? "flag" : s.env !== null ? "environment" : "default";
  const reset = el("button", { type: "button", className: "link-button settings-reset", hidden: s.saved === null, title: `Remove the saved value and use the ${back}'s` }, `Use ${back}`);
  reset.onclick = () => post(s.name, null);
  const err = ui.errors.get(s.name);
  const hidden = s.saved !== null && (s.flag ?? s.env) !== null ? `${s.flag !== null ? "flag" : "environment"}: ${s.flag ?? s.env}` : null;
  return el("div", { className: `setting${err ? " has-error" : ""}${ui.saved === s.name ? " just-saved" : ""}` },
    el("div", { className: "setting-text" },
      el("label", { className: "setting-title", htmlFor: `set-${s.name}` }, meta.title),
      el("div", { className: "setting-hint" }, meta.hint ?? s.meaning),
      el("div", { className: "setting-meta" },
        el("code", {}, s.name),
        tone ? el("span", { className: `pill ${tone}` }, fromText) : el("span", { className: "setting-default" }, fromText),
        ...(hidden ? [el("span", { className: "setting-hidden", title: hidden }, `over ${hidden}`)] : []),
        ...(s.restart ? [el("span", { className: "pill tone-attention" }, "Restart to apply")] : []))),
    el("div", { className: "setting-control" },
      control(s, meta),
      el("div", { className: "setting-after" },
        ui.saved === s.name ? el("span", { className: "saved-note", role: "status" }, "Saved") : null,
        reset),
      err ? el("div", { className: "setting-error", role: "alert" }, err) : null));
}

const matches = (s, q) => {
  const { meta, sec } = describe(s);
  return [s.name, s.meaning, meta.title, meta.hint ?? "", sec.title].join(" ").toLowerCase().includes(q);
};

/** `root` drawn as `fresh`'s tree, except `old` and its parents, which stay in place where `fresh` and its parents are. */
function graft(root, old, fresh) {
  for (let o = old, n = fresh; o.parentNode !== root; o = o.parentNode, n = n.parentNode) {
    const kids = [...n.parentNode.childNodes];
    const at = kids.indexOf(n);
    for (const c of [...o.parentNode.childNodes]) if (c !== o) c.remove();
    o.before(...kids.slice(0, at));
    o.after(...kids.slice(at + 1));
    const [op, np] = [o.parentNode, n.parentNode];
    for (const { name } of [...op.attributes]) if (!np.hasAttribute(name)) op.removeAttribute(name);
    for (const { name, value } of np.attributes) op.setAttribute(name, value);
  }
}

function render(data) {
  last = data;
  const { file, settings } = data;
  const sections = [...SECTIONS, OTHER].map((sec) => {
    // In the order the section lists them; the phases' other TIER_* and AGENT_* after, in the server's order.
    const at = (s) => { const i = Object.keys(sec.settings).indexOf(s.name); return i < 0 ? Infinity : i; };
    return { sec, list: settings.filter((s) => describe(s).sec === sec).sort((a, b) => at(a) - at(b)) };
  }).filter((x) => x.list.length);
  if (!sections.some((x) => x.sec.id === ui.tab)) ui.tab = sections[0]?.sec.id;
  const q = ui.query.trim().toLowerCase();

  const search = el("input", { type: "search", className: "settings-search", placeholder: "Search settings", value: ui.query, ariaLabel: "Search settings" });
  search.oninput = () => ((ui.query = search.value), (ui.focus = "settings-search"), render(last));
  search.id = "settings-search";
  const tabs = sections.map(({ sec, list }) => {
    const changed = list.filter((s) => s.saved !== null).length;
    const hits = q ? list.filter((s) => matches(s, q)).length : null;
    const b = el("button", { type: "button", role: "tab", id: `settings-tab-${sec.id}`, className: "settings-tab", ariaSelected: String(!q && ui.tab === sec.id), disabled: q && !hits },
      el("span", { className: "tab-icon", style: `--tab: var(${sec.tone})` }, icon(sec.icon)),
      el("span", { className: "tab-title" }, sec.title),
      q ? el("span", { className: "tab-count" }, String(hits)) : changed ? el("span", { className: "tab-count changed", title: `${changed} saved here` }, String(changed)) : null);
    b.onclick = () => ((ui.tab = sec.id), (ui.query = ""), render(last));
    return b;
  });

  const shown = q ? sections.map(({ sec, list }) => ({ sec, list: list.filter((s) => matches(s, q)) })).filter((x) => x.list.length) : sections.filter((x) => x.sec.id === ui.tab);
  const restart = settings.filter((s) => s.restart).map((s) => s.name);
  const body = el("div", { className: "settings-body" },
    ...(restart.length ? [el("div", { className: "settings-banner", role: "status" }, el("strong", {}, "Restart SDLCopilot to apply "), restart.join(" and "), ". The rest of your changes already apply.")] : []),
    ...(shown.length ? shown.map(({ sec, list }) => el("section", { className: "settings-section", ariaLabel: sec.title, style: `--tab: var(${sec.tone})` },
      el("div", { className: "section-head" },
        el("span", { className: "tab-icon large" }, icon(sec.icon)),
        el("div", {}, el("h2", {}, sec.title), el("p", {}, sec.blurb))),
      el("div", { className: "settings-card" }, ...list.map(row)))) : [el("p", { className: "settings-empty" }, `No setting matches \u201c${ui.query}\u201d.`)]));

  const tablist = el("div", { role: "tablist", ariaOrientation: "vertical", ariaLabel: "Sections", className: "settings-tabs" }, ...tabs);
  roveTabs(tablist);
  const layout = el("div", { className: "settings-layout" },
    el("nav", { className: "settings-nav", ariaLabel: "Settings sections" },
      el("h1", {}, "Settings"),
      search,
      tablist,
      el("p", { className: "settings-order" }, "Saved here beats an ", el("code", {}, "npm start"), " flag, which beats the environment. A ticket's own tier and effort beat them all."),
      el("p", { className: "settings-file", title: file }, "Saved in ", el("code", {}, file))),
    body,
    el("datalist", { id: "settings-models" }, ...["opus", "sonnet", "haiku"].map((m) => el("option", { value: m }))));
  // A save draws the screen again, and again when "Saved" goes. The box you are typing in (the next one) is not
  // drawn again: it and the boxes around it stay in the page and the rest is new, so the focus and every key you
  // press stay with it (moving it would blur it, and the blur would save what you have typed so far).
  const a = $("settings").contains(document.activeElement) && !ui.focus ? document.activeElement : null;
  const fresh = a?.id && a.matches("input:not([type=checkbox]), textarea") ? layout.querySelector(`#${CSS.escape(a.id)}`) : null;
  if (fresh && fresh.tagName === a.tagName) graft($("settings"), a, fresh);
  else keepFocus($("settings"), () => $("settings").replaceChildren(layout));
  if (ui.focus) {
    const f = $(ui.focus);
    ui.focus = null;
    if (f) f.focus(), f.setSelectionRange?.(f.value.length, f.value.length);
  }
}

registerScreen({
  id: "settings", label: "Settings", paths: ["M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z", "M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8"],
  onShow: () => {
    if (!$("settings").childElementCount) $("settings").replaceChildren(loading());
    Promise.all([api("GET", "/api/settings"), api("GET", "/api/models").catch(() => null)])
      .then(([data, m]) => ((models = m), render(data)), (err) => $("settings").replaceChildren(loadFailed("the settings", err)));
  },
});
