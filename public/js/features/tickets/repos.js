import { $, api, el, loadFailed, report } from "../../core/dom.js";
import { renderBoard } from "../../core/board.js";
import { repoName, state } from "../../core/state.js";
import { loadForms, noForms } from "./forms.js";

// Repositories: found in REPO_ROOTS on the server, or cloned from GitHub; each ticket names its own.


const ADD = "__add__";
let current = ""; // the repo that is really chosen ("Add a repo…" is an action, not a choice)

function renderRepos(selected) {
  const f = $("new");
  const opt = (r) => el("option", { value: r.path, title: r.path }, r.source === "github" ? `${r.name} (GitHub)` : r.name);
  f.repo.replaceChildren(el("option", { value: "", disabled: true }, state.repos.length ? "Choose a repository" : "No repositories yet"), ...state.repos.map(opt), el("option", { value: ADD }, "Add a repo…"));
  f.repo.value = state.repos.some((r) => r.path === selected) ? selected : "";
  current = f.repo.value;
}

async function fetchRepos(selected) {
  const { repos: list, selected: serverSelected, roots } = await api("GET", "/api/repos");
  state.repos = list;
  renderBoard(); // a gone folder's note lists them
  renderRepos(selected ?? localStorage.getItem("repo") ?? serverSelected);
  $("repo-hint").textContent = state.repos.length ? "" : `No git repositories in ${roots.join(", ") || "REPO_ROOTS"}: choose "Add a repo…" in the menu, or set REPO_ROOTS.`;
}

export async function loadRepos() {
  try {
    await fetchRepos();
  } catch (err) {
    $("new").repo.firstChild.textContent = "No repositories";
    noForms();
    return $("repo-hint").replaceChildren(loadFailed("the repositories", err));
  }
  await formsFor();
}

// The chosen repo's forms; a repo the server refuses (no commit yet…) says why next to the picker, not in an alert.
const formsFor = () =>
  loadForms().then(() => $("repo-hint").classList.remove("needs"), (err) => {
    const repo = $("new").repo.value;
    $("repo-hint").textContent = err.message.replace(repo, repoName(repo));
    $("repo-hint").classList.add("needs");
  });

const openAdd = () => {
  const f = $("new");
  f.repo.hidden = true;
  $("repo-add").hidden = false;
  f.github.focus();
};

const closeAdd = ({ clear }) => {
  const f = $("new");
  $("repo-add").hidden = true;
  f.repo.hidden = false;
  if (clear) f.github.value = "";
  f.repo.focus();
};

// Capture phase: "Add a repo…" is not a choice, so the other change listeners (issues.js) must not see it.
$("new").addEventListener("change", (e) => {
  const f = $("new");
  if (e.target !== f.repo) return;
  if (f.repo.value === ADD) {
    e.stopPropagation();
    f.repo.value = current;
    openAdd();
    return;
  }
  current = f.repo.value;
  localStorage.setItem("repo", current);
  $("repo-hint").textContent = "";
  formsFor();
}, true);

$("clone-cancel").onclick = () => closeAdd({ clear: true });

$("repo-add").addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault(); // keeps the dialog open
    e.stopPropagation();
    closeAdd({ clear: true });
  } else if (e.key === "Enter" && e.target === $("new").github) {
    e.preventDefault(); // not a submit of the ticket
    $("clone").click();
  }
});

$("clone").onclick = async () => {
  const f = $("new");
  const button = $("clone");
  const cancel = $("clone-cancel");
  button.disabled = cancel.disabled = true;
  button.textContent = "Adding…";
  try {
    const repo = await api("POST", "/api/repos", { github: f.github.value });
    localStorage.setItem("repo", repo.path);
    await fetchRepos(repo.path);
    closeAdd({ clear: true });
    f.repo.dispatchEvent(new Event("change", { bubbles: true })); // saves it, loads its forms and issues
  } catch (err) {
    report(err);
  } finally {
    button.disabled = cancel.disabled = false;
    button.textContent = "Add";
  }
};
