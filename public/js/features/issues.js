import { $, api, el, report, stylesheet } from "../core/dom.js";
import { registerHead } from "../core/drawer.js";

// Issues: for a repo on GitHub, the new-ticket dialog offers its open issues. Picking one fills the request with
// the issue as the server renders it (you can still edit it), and the ticket is linked: the server comments on
// the issue and the PR closes it.

stylesheet("/css/features/issues.css");
const f = $("new");
const link = el("button", { type: "button", className: "link-button" }, "Start from an issue");
const label = el("span");
const unlinkButton = el("button", { type: "button", ariaLabel: "Unlink the issue" }, "✕");
const chip = el("span", { className: "issue-chip", hidden: true }, label, unlinkButton);
const list = el("div", { id: "issue-list", ariaLabel: "Open issues", hidden: true });
list.setAttribute("role", "group");
const issue = el("input", { type: "hidden", name: "issue" });
issue.dataset.option = ""; // sent with the ticket (forms.js)
const row = el("div", { id: "issue-row", hidden: true }, link, chip, issue, list);
$("repo-row").after(row);
let issues = [];
let pick = 0; // the latest issue pick; one that isn't, when its issue arrives, was taken back (another form, repo, reset, issue)

function unlink() {
  pick++;
  issue.value = "";
  chip.hidden = true;
  link.hidden = false;
  list.hidden = true;
}

async function load() {
  const repo = f.repo.value;
  row.hidden = true;
  list.hidden = true;
  list.replaceChildren(); // another repo's issue number must not go with the ticket, even while this one loads
  issues = [];
  if (!repo) return unlink();
  try {
    const { github, issues: open } = await api("GET", `/api/issues?repo=${encodeURIComponent(repo)}`);
    if (f.repo.value !== repo) return; // the repo changed meanwhile: that change unlinked and reloads
    if (!github) return unlink(); // not on GitHub: no row, so no hidden link either
    issues = open;
    list.replaceChildren(...issues.map((i) => {
      const b = el("button", { type: "button" }, `#${i.number} ${i.title}`);
      b.dataset.number = String(i.number);
      return b;
    }));
    link.disabled = !issues.length;
    link.textContent = issues.length ? "Start from an issue" : "No open issues";
    link.hidden = !!issue.value;
    chip.hidden = !issue.value;
    row.hidden = false;
  } catch (err) {
    unlink(); // the row stays hidden, so a link from before must not go with the ticket
    report(err);
  }
}

link.onclick = () => {
  list.hidden = false;
  list.querySelector("button")?.focus();
};

list.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault(); // keeps the dialog open
  e.stopPropagation();
  list.hidden = true;
  link.focus();
});

list.addEventListener("click", async (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const n = button.dataset.number;
  list.hidden = true;
  const mine = ++pick;
  try {
    const found = await api("GET", `/api/issues/${n}?repo=${encodeURIComponent(f.repo.value)}`);
    if (mine !== pick) return; // taken back meanwhile
    issue.value = n;
    label.textContent = `From #${n} ${found.title}`;
    chip.hidden = false;
    link.hidden = true;
    // Filed through an issue form: the server's match, filled in. Otherwise free text in Blank.
    f.dispatchEvent(new CustomEvent("prefill", { detail: { title: found.title, prompt: found.request, form: found.prefill?.form, answers: found.prefill?.answers, appendix: found.appendix } }));
    $("fields").querySelector("input, textarea, select")?.focus();
  } catch (err) {
    if (mine !== pick) return;
    unlink();
    report(err);
  }
});

unlinkButton.onclick = () => {
  unlink();
  link.focus();
};

f.repo.addEventListener("change", () => {
  unlink();
  load();
});
// Picking another form yourself is another request: the ticket is no longer that issue's (no comment, no Closes).
$("pick").addEventListener("click", (e) => e.target.closest("button") && unlink());
$("new-open").addEventListener("click", load);
f.addEventListener("reset", unlink);

// The drawer links the ticket's issue.
registerHead((t) => (t.issue ? [el("a", { href: t.issue.url, target: "_blank", rel: "noopener noreferrer", title: "The issue this ticket came from" }, `${t.issue.repo}#${t.issue.number} ↗`)] : []));
