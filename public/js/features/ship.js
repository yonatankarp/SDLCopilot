import { api, ask, el, loadFailed, loading, report, stylesheet, $ } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, costLine, registerHead, registerNow, select } from "../core/drawer.js";
import { ago } from "../core/ui.js";
import { md } from "../core/markdown.js";
import { setTicket, state, status } from "../core/state.js";

// Ship: a PR when the repo's origin is on GitHub (the detail's `github`), otherwise a merge into its branch.
// The PR screen, the list of changed files, and the full coloured diff (loaded when opened: a diff can be large).
stylesheet("/css/features/ship.css");
document.body.append(el("dialog", { id: "diff-dialog", ariaLabel: "Changes" }, el("pre"), el("button", { type: "button", id: "diff-close" }, "Close")));
$("diff-close").onclick = () => $("diff-dialog").close();

const prLink = (url, text = url) => (/^https:\/\/github\.com\//.test(url ?? "") ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, text) : null);

registerHead((t) => [prLink(t.prUrl, "Pull request ↗")].filter(Boolean));

registerItem("ship", (it) => el("div", { className: "item ship" }, it.text, ...(it.meta.url ? [" ", prLink(it.meta.url) ?? it.meta.url] : [])));

async function openDiff() {
  const box = $("diff-dialog").querySelector("pre");
  box.replaceChildren(loading("Loading the diff…"));
  $("diff-dialog").showModal();
  try {
    const { diff } = await api("GET", `/api/tickets/${state.selectedId}/diff`);
    box.replaceChildren(...(diff ? diff.split("\n").map((l) => el("span", { className: /^\+(?!\+\+)/.test(l) ? "add" : /^-(?!--)/.test(l) ? "del" : /^@@/.test(l) ? "hunk" : "" }, l + "\n")) : ["No changes."]));
  } catch (err) {
    box.replaceChildren(loadFailed("the diff", err));
  }
}

// The changed files of the open ticket, asked for once per ticket and status (a status change can mean new commits).
let changesOf = { key: null, load: null };
const loadChanges = (t) => {
  const key = `${t.id}:${t.status}`;
  if (changesOf.key !== key) changesOf = { key, load: api("GET", `/api/tickets/${t.id}/changes`) };
  return changesOf.load;
};

/** The changed files with their line counts, and the two ways to the full diff. */
function changesList(t) {
  const box = el("div", { className: "changes" }, loading("Loading the changes…"));
  loadChanges(t).then(({ changes, changesError }) => {
    box.replaceChildren();
    if (changes) box.append(changes.length ? el("ul", { className: "changes-list" }, ...changes.map((c) => el("li", {}, el("code", {}, c.file), " ", el("span", { className: "add" }, `+${c.added}`), " ", el("span", { className: "del" }, `−${c.removed}`)))) : el("p", { className: "muted" }, "No changes."));
    if (changesError) box.append(el("p", { className: "muted" }, `The changes can't be loaded: ${changesError}`));
    const links = el("p", {}, ...[prLink(t.prUrl ? `${t.prUrl}/files` : null, "Open on GitHub ↗")].filter(Boolean));
    if (changes) {
      const open = el("button", { type: "button", className: "link" }, "Open diff");
      open.onclick = openDiff;
      links.append(" ", open);
    }
    box.append(links);
  }, (err) => box.replaceChildren(loadFailed("the changes", err)));
  return box;
}

/** "X of Y criteria met" from the last review, or null. */
function criteriaMet() {
  const list = state.items.findLast((i) => i.kind === "review")?.meta.criteria;
  return Array.isArray(list) && list.length ? { met: list.filter((c) => c.status === "met").length, total: list.length } : null;
}

const ciText = (state_) => ({ pending: "pending", passed: "passed", failed: "failed", skipped: "skipped" })[state_] ?? state_;

function prRows() {
  const checkItem = state.items.findLast((i) => i.kind === "check");
  const review = state.items.findLast((i) => i.kind === "review");
  const met = criteriaMet();
  const reviewText = met ? `${met.met} of ${met.total} criteria met` : review ? (review.meta.blocking ? `${review.meta.blocking} blocking` : "passed") : "not reviewed";
  const ci = state.detail?.ci;
  const ciCell = !ci ? "not checked yet"
    : !ci.checks.length ? "No CI: SDLCopilot won't merge; merge it on GitHub"
    : el("ul", { className: "ci" }, ...ci.checks.map((c) => el("li", {}, `${c.name} `, el("span", { className: `pill tone-${c.state === "passed" ? "success" : c.state === "failed" ? "danger" : c.state === "pending" ? "active" : "neutral"}` }, ciText(c.state)))), el("li", { className: "muted" }, `read ${ago(ci.readAt)} ago`));
  const row = (k, v) => [el("dt", {}, k), el("dd", {}, v)];
  return el("dl", { className: "pr-rows" }, ...row("Checks", checkItem ? (checkItem.meta.passed ? "passed" : "failed") : "no checks"), ...row("Review", reviewText), ...row("CI", ciCell));
}

registerNow(["pr_open", "pr_needs_you"], (t) => {
  const { held, ci, decided } = state.detail ?? {};
  const noCi = ci && !ci.checks.length;
  const body = [];
  if (t.status === "pr_needs_you") {
    const ships = state.items.filter((i) => i.kind === "ship");
    const why = ships.findLast((i) => ["stuck", "merge", "conflict"].includes(i.meta.watch)) ?? ships.at(-1);
    if (why) body.push(el("p", { className: "reason" }, why.text));
  }
  if (held) body.push(el("p", { className: "reason" }, "The merge is held: the pull request is a draft."));
  body.push(prRows(), el("h3", {}, "Decided without you"), decided ? md(decided) : el("p", {}, "none"), el("h3", {}, "Changes"), changesList(t));
  const hold = el("button", { type: "button" }, held ? "Release hold" : "Hold the merge");
  hold.onclick = async () => {
    hold.disabled = true;
    try {
      await api("POST", `/api/tickets/${t.id}/${held ? "release" : "hold"}`);
      await select(t.id);
    } catch (err) {
      report(err);
      hold.disabled = false;
    }
  };
  body.push(costLine(t));
  const next = held ? "held, it won't merge until you release it" : noCi ? "merge it on GitHub when you're ready" : t.status === "pr_open" ? (state.detail?.riskyFlag ? "it waits for you when CI is green" : "it merges when CI is green") : "the pull request needs you";
  const lab = held || t.status === "pr_open";
  return { turn: lab ? "lab" : "you", say: lab ? next : "the pull request needs you", next: "", body, bar: el("div", { className: "actions" }, hold) };
}, { reads: ["check", "review", "ship", "run"] });

registerNow(["done", "ship_failed"], (t) => {
  const github = state.detail?.github;
  const failed = t.status === "ship_failed";
  const body = [];
  if (failed) body.push(el("p", { className: "reason" }, state.items.findLast((i) => i.kind === "error")?.text ?? "Shipping failed."));
  body.push(el("h3", {}, "Changes"), changesList(t));
  const ship = el("button", { className: "primary", type: "button" }, github ? (failed ? "Retry pull request" : "Open pull request") : `Merge into ${t.baseBranch ?? "its branch"}`);
  const send = async () => {
    setTicket(await api("POST", `/api/tickets/${t.id}/ship`));
    await select(t.id);
  };
  ship.onclick = () => (github ? send().catch(report) : ask(ship.parentElement, {
    title: `Merge into ${t.baseBranch ?? "its branch"}?`,
    text: `This merges ${t.branch} into ${t.baseBranch ?? "its branch"} in ${t.repo}: it changes your checkout.`,
    yes: "Merge", no: "Not yet", run: send, danger: false,
  }));
  return { turn: "you", say: failed ? "shipping failed" : github ? "open the pull request" : "merge it", next: "", body, bar: el("div", { className: "actions" }, ship) };
}, { reads: ["error"] });

registerNow(["pr_held"], (t) => {
  const { riskyHeld, decided } = state.detail ?? {};
  const body = [el("p", { className: "reason" }, "It changes risky paths, so SDLCopilot waits for you:"), el("ul", {}, ...(riskyHeld?.files ?? []).map((f) => el("li", {}, f)))];
  if (riskyHeld?.pausedBy) body.push(el("p", { className: "reason" }, `Merges into this branch are paused: CI failed there after an SDLCopilot merge (ticket ${riskyHeld.pausedBy}). Merging is still up to you.`));
  body.push(prRows(), el("h3", {}, "Decided without you"), decided ? md(decided) : el("p", {}, "none"), el("h3", {}, "Changes"), changesList(t), costLine(t));
  const merge = el("button", { type: "button", className: "primary" }, "Merge");
  merge.onclick = async () => {
    merge.disabled = true;
    try {
      await api("POST", `/api/tickets/${t.id}/merge`);
      await select(t.id);
    } catch (err) {
      report(err);
      merge.disabled = false;
    }
  };
  return { turn: "you", say: "it changes risky paths: merge it when you're ready", next: "", body, bar: el("div", { className: "actions" }, merge) };
}, { reads: ["check", "review", "run"] });

registerNow("shipping", activityNow("Ship"));

for (const [s, text, label] of [["merged", "Merged.", "merged"], ["pr_closed", "The pull request was closed without merging.", "closed"]])
  registerNow(s, (t) => ({ turn: "lab", say: label, next: "", body: [el("p", {}, text, " ", ...[prLink(t.prUrl, "Pull request ↗")].filter(Boolean)), changesList(t), costLine(t)] }), { reads: ["run"] });

$("drawer").addEventListener("select", () => $("diff-dialog").open && $("diff-dialog").close());
