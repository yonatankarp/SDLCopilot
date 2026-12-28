import { $, api, duration, el, githubLink, money, report, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, costLine, registerHead, registerNow } from "../core/drawer.js";
import { blocks, sections } from "../core/doc.js";
import { md } from "../core/markdown.js";
import { registerTicketPart } from "../core/new-ticket.js";
import { state } from "../core/state.js";

// The spec and the plan: approve, or send back with feedback (the server's gates feature).
stylesheet("/css/features/gates.css");

// The per-ticket run settings, one section above the footer: what stops for you, and what the agent decides.
// Each is a block: name, its meaning in one line, then its switch. Sent by name (the server's gates feature and
// the tickets feature read specFirst, plannerDecides and autoApprove); fixed when the ticket is made.
function runSetting(name, label, meaning, on) {
  const box = el("input", { type: "checkbox", id: "run-" + name, name, role: "switch", className: "switch", checked: on, defaultChecked: on });
  box.setAttribute("aria-describedby", "run-" + name + "-note");
  const text = el("div", { className: "run-setting-text" },
    el("label", { htmlFor: "run-" + name }, label),
    el("p", { className: "muted", id: "run-" + name + "-note" }, meaning));
  return { row: el("div", { className: "run-setting" }, text, box), box, text };
}
const spec = runSetting("specFirst", "Spec first", "You agree on what and why before the plan. Turn off for small fixes.", true);
const planner = runSetting("plannerDecides", "Planner decides", "The planner doesn't stop to ask: it decides, and lists its choices in the plan.", true);
const auto = runSetting("autoApprove", "Auto-approve", "Nothing stops for you: the spec and plan are approved for you, and the agent never asks.", false);
const lockNote = el("p", { className: "run-setting-lock", hidden: true }, "Auto-approve: nobody is asked");
planner.text.append(lockNote);
const section = el("section", { className: "run-settings" },
  el("h3", { id: "run-settings-heading" }, "How this ticket runs"),
  el("p", { className: "muted" }, "What stops for you, and what the agent decides on its own."),
  spec.row, planner.row, auto.row);
section.setAttribute("aria-labelledby", "run-settings-heading");
// Auto-approve asks nobody, so Planner decides shows on and is locked; turned off again, it returns to what it was.
let before = planner.box.checked;
function lock() {
  if (auto.box.checked) {
    if (!planner.box.disabled) before = planner.box.checked;
    planner.box.checked = true;
    planner.box.disabled = true;
    lockNote.hidden = false;
  } else {
    if (planner.box.disabled) planner.box.checked = before;
    planner.box.disabled = false;
    lockNote.hidden = true;
  }
}
auto.box.addEventListener("change", lock);
registerTicketPart({
  node: section,
  value: () => ({ specFirst: spec.box.checked, plannerDecides: planner.box.checked, autoApprove: auto.box.checked }),
  // The form's reset put the switches back to their defaults; Planner decides is unlocked too.
  onReset: () => {
    planner.box.disabled = false;
    planner.box.checked = planner.box.defaultChecked;
    before = planner.box.checked;
    lockNote.hidden = true;
  },
});
registerHead((t) => [
  // The setting and what it means, both in view (not in a tooltip).
  ...(t.autoApprove ? [el("span", {}, el("span", { className: "pill tone-neutral" }, "Auto-approve"), " nothing stops for you")] : []),
  ...(t.plannerAsks ? [el("span", {}, el("span", { className: "pill tone-neutral" }, "Planner asks"), " it may stop to ask you")] : []),
]);

// The spec and the plan in History: always a record. Earlier versions are folded under a one-line summary.
/** The plan's task list, with each item's check command: you approve the plan and the list together. */
function taskList(it) {
  const tasks = Array.isArray(it.meta.tasks) ? it.meta.tasks : [];
  if (!tasks.length) return [];
  const list = el("ol", { className: "task-list" }, ...tasks.map((t) => el("li", {},
    el("strong", {}, t.title), `: ${t.does}`, t.criteria?.length ? ` (${t.criteria.join(", ")})` : "", " Check: ", t.checkCommand ? el("code", {}, t.checkCommand) : "none")));
  return ["\n\n", el("strong", {}, `Task list (${tasks.length})`), list];
}

function renderDoc(it) {
  const isPlan = it.kind === "plan";
  const all = state.items.filter((i) => i.kind === it.kind);
  const box = el("div", { className: `item ${it.kind}` }, el("strong", {}, isPlan ? "Plan" : "Spec"), ` (${it.meta.state.replace("_", " ")})\n\n`, md(it.text));
  if (it.meta.feedback) box.append(`\n\nReviewer: ${it.meta.feedback}`);
  if (isPlan) box.append(...taskList(it));
  if (isPlan) box.append("\n\n", el("strong", {}, "Checks: "), it.meta.checkCommand ? el("code", {}, it.meta.checkCommand) : "none");
  if (all.at(-1) === it) return box;
  return el("details", { className: "item old-doc" }, el("summary", {}, `${isPlan ? "Plan" : "Spec"} v${all.indexOf(it) + 1} · sent back: ${it.meta.feedback || "replaced"}`), box);
}

/** The Now screen of a document waiting for review: a readable page, the actions pinned below. */
function docNow(kind) {
  return (t) => {
    const isPlan = kind === "plan";
    const idx = state.items.findLastIndex((i) => i.kind === kind);
    const it = state.items[idx];
    const say = isPlan ? "approve the plan" : "approve the spec";
    const next = isPlan ? "then the build starts" : "then the plan is written";
    if (!it) return { turn: "you", say, next, body: [] };
    const body = [el("h3", {}, isPlan ? "The plan" : "The spec")];
    const parts = sections(it.text);
    for (const sec of parts) {
      if (it.meta.blocker && sec.title === "Blocked") continue; // shown first, with what to do about it
      if (/acceptance criteria/i.test(sec.title)) {
        const parts = blocks(sec.text);
        const total = parts.filter((c) => c.id).length;
        body.push(el("h3", {}, sec.title));
        if (!total) {
          body.push(md(sec.text)); // no ids found: the section as written
          continue;
        }
        const hideFrom = total > 8 ? 5 : Infinity;
        let ol = null;
        let n = 0;
        let hidden = 0;
        for (const part of parts) {
          if (!part.id) {
            ol = null;
            body.push(md(part.other)); // whatever isn't a criterion stays, in its place
            continue;
          }
          if (!ol) body.push((ol = el("ol", { className: "criteria", start: n + 1 })));
          const hide = n++ >= hideFrom;
          if (hide) hidden++;
          ol.append(el("li", { hidden: hide }, el("code", {}, part.id), " ", md(part.text)));
        }
        if (hidden) {
          const btn = el("button", { type: "button", className: "link" }, `Show ${hidden} more`);
          btn.onclick = () => {
            $("now-body").querySelectorAll("ol.criteria li[hidden]").forEach((li) => (li.hidden = false));
            btn.remove();
          };
          body.push(btn);
        }
        continue;
      }
      const short = /^problem$|non-goals|out of scope/i.test(sec.title);
      body.push(el("section", { className: short ? "short" : "" }, ...(sec.title ? [el("h3", {}, sec.title)] : []), md(sec.text)));
    }
    const run = state.items.slice(0, idx).findLast((i) => i.kind === "run");
    if (run) body.push(el("details", { className: "run-details" }, el("summary", {}, "Run details"), `${run.meta.model ?? "?"} · ${money(run.meta.costUsd)} · ${duration(run.meta.durationMs)}`));
    // The task list goes with the plan: you approve both.
    if (isPlan) body.push(el("section", {}, ...taskList(it).slice(1)));
    const docState = it.meta.state;
    const command = it.meta.checkCommand ?? "";
    const cmd = isPlan && el("input", { className: "cmd", value: command, placeholder: "No checks", ariaLabel: "Check command" });
    if (cmd) {
      body.push(el("label", { className: "cmd-label" }, el("strong", {}, "Checks"), " run after every build, sandboxed (empty: none)", cmd));
      const check = state.items.findLast((i) => i.kind === "plancheck");
      if (check && !check.meta.approved && !check.meta.passed) body.push(el("div", { className: "plancheck-findings" }, el("strong", {}, "Plan check: needs you"), md(check.text)));
    }
    // Not waiting for you (yet): the plan check still reads it.
    if (!["pending", "checking"].includes(docState)) return { turn: "lab", say: "the plan check is reading the plan", next: "the plan comes to you if it finds problems", item: it, body };
    const blocker = isPlan ? (it.meta.blocker ?? "") : "";
    // Moving the ticket to another branch: the answer to a blocked plan, and tucked away otherwise.
    const branch = el("input", { className: "cmd", placeholder: "Branch name, e.g. feature/kotlin", ariaLabel: "Branch to start from" });
    const move = el("button", { type: "button", className: blocker ? "primary" : "" }, "Start from this branch");
    move.onclick = () => {
      if (!branch.value.trim()) {
        branch.setCustomValidity("Name the branch");
        return branch.reportValidity();
      }
      api("POST", `/api/tickets/${it.ticketId}/base`, { branch: branch.value.trim() }).catch(report);
    };
    branch.oninput = () => branch.setCustomValidity("");
    const where = `Starts from ${t.baseBranch ?? "your checkout's branch"}. The ${kind} is written again on the branch you name.`;
    const mover = el("div", { className: "move-base" }, el("p", { className: "muted" }, where), branch, move);
    if (blocker) body.unshift(el("section", { className: "blocked" }, el("h3", {}, "Blocked: this plan can't be built as it is"), md(blocker), el("p", {}, "Start the ticket from the branch that has the code, or send the plan back with an answer."), mover));
    else body.push(el("details", { className: "move-base-fold" }, el("summary", {}, "Wrong branch? Start from another one"), mover));
    const note = el("textarea", { placeholder: blocker ? "Your answer (sends the plan back to be written again)" : "Feedback (required to send back, optional note when approving)", ariaLabel: `${isPlan ? "Plan" : "Spec"} feedback` });
    // The plan check found problems: sending them back is the main action, one click (fbd2 was built past them).
    const flagged = cmd && state.items.findLast((i) => i.kind === "plancheck");
    const findings = flagged && !flagged.meta.approved && !flagged.meta.passed ? flagged.text : "";
    const approve = el("button", { className: findings ? "" : "primary", type: "button" }, isPlan ? "Approve and build" : "Approve and plan");
    const revise = el("button", { type: "button" }, "Send back");
    const sendFindings = findings && el("button", { className: "primary", type: "button" }, "Send back with these findings");
    const send = (yes) => api("POST", `/api/tickets/${it.ticketId}/${kind}`, { approve: yes, feedback: note.value, ...(cmd && { checkCommand: cmd.value }) }).catch(report);
    approve.onclick = () => send(true);
    // Sending it back needs a reason: say so at the box, instead of the server's error.
    revise.onclick = () => {
      if (note.value.trim()) return send(false);
      note.setCustomValidity("Say what to change");
      note.reportValidity();
    };
    note.oninput = () => note.setCustomValidity("");
    if (sendFindings) sendFindings.onclick = () => api("POST", `/api/tickets/${it.ticketId}/${kind}`, { approve: false, feedback: `A fresh reader checked the plan against the approved spec and found this:\n\n${findings}${note.value.trim() ? `\n\n${note.value.trim()}` : ""}` }).catch(report);
    // A blocked plan can't be approved: the server refuses it too.
    if (blocker) return { turn: "you", say: "unblock the plan", next: "then it is planned again", item: it, body, bar: el("div", { className: "actions" }, note, revise) };
    return { turn: "you", say, next, item: it, body, bar: el("div", { className: "actions" }, note, ...(sendFindings ? [sendFindings] : []), approve, revise, whatNext(isPlan, t)) };
  };
}
/** One line under Approve: what it starts, up to the merge, so approving never surprises you. */
function whatNext(isPlan, t) {
  const github = state.detail?.github;
  const merge = github
    ? "A pull request opens and merges by itself once CI is green (a change to a risky path waits for your Merge; Hold the merge on the pull request stops it)."
    : `Then it waits for you to merge it into ${t.baseBranch ?? "its branch"}.`;
  const text = isPlan
    ? `Approve and build: the agent builds it, then the checks and reviews run. ${merge}`
    : "Approve and plan: the plan is written next. When the plan check finds nothing wrong, the build starts without stopping for you.";
  return el("p", { className: "muted action-note what-next" }, el("strong", {}, "What happens next: "), text);
}

/** A spec that says the ticket is too big: the parts it proposes, which one this ticket keeps, and your two answers. */
function splitNow(t) {
  const it = state.items.findLast((i) => i.kind === "spec");
  const split = it?.meta.split;
  const say = "split the ticket, or keep it as one";
  if (!split) return { turn: "you", say, next: "", body: [] };
  const where = t.issue ? "new GitHub issues, linked to this one" : "new tickets in SDLCopilot";
  const card = (p, kept) => el("li", { className: `split-part${kept ? " kept" : ""}` },
    el("h4", {}, p.title), kept ? el("span", { className: "pill tone-success" }, "This ticket") : p.needsKept ? el("span", { className: "pill tone-attention" }, "After this ticket") : "", md(p.body || "(no description)"));
  const kept = split.parts[split.keep];
  const others = split.parts.filter((_, i) => i !== split.keep);
  const made = split.made ?? [];
  const body = [
    el("section", { className: "split-why" }, el("h3", {}, "This ticket looks too big"), el("p", {}, split.reason || "The spec proposes doing it as separate pieces of work."),
      el("p", { className: "muted" }, "Smaller tickets cost less and loop less in review. Each part is built and merged as a ticket of its own.")),
    el("section", {}, el("h3", {}, "This ticket keeps"), el("p", { className: "muted" }, "The spec below is written for this part only."), el("ul", { className: "split-parts" }, card(kept, true))),
    el("section", {}, el("h3", {}, `Split out: ${others.length} ${t.issue ? "issues" : "tickets"}`), el("p", { className: "muted" }, `Each becomes one of ${where}.${made.length ? ` ${made.length} already made: Split again makes the rest.` : ""}`),
      el("ul", { className: "split-parts" }, ...others.map((p) => card(p, false)))),
    el("details", { className: "split-spec" }, el("summary", {}, `The spec of the kept part: ${kept.title}`), md(it.text)),
  ];
  const yes = el("button", { className: "primary", type: "button" }, `Split into ${split.parts.length}`);
  const no = el("button", { type: "button" }, "Keep as one");
  const send = (answer, btn) => {
    const label = btn.textContent;
    yes.disabled = no.disabled = true;
    btn.textContent = answer ? "Splitting…" : "Keeping…";
    api("POST", `/api/tickets/${it.ticketId}/split`, { split: answer }).catch((e) => { yes.disabled = no.disabled = false; btn.textContent = label; report(e); });
  };
  yes.onclick = () => send(true, yes);
  no.onclick = () => send(false, no);
  const hint = el("p", { className: "muted" }, "Keep as one: the spec is written again for the whole request.");
  return { turn: "you", say, next: "then the spec waits for you", item: it, body, bar: el("div", { className: "actions" }, yes, no, hint) };
}
registerNow("split_review", splitNow, { reads: ["spec"], keeps: ["spec"] });

registerNow(["spec_review", "plan_review"], (t) => docNow(t.status === "spec_review" ? "spec" : "plan")(t), { reads: ["spec", "plan", "plancheck", "run"], keeps: ["spec", "plan"] });

// The document repeats the agent's last message: the conversation shows it once, as the document.
registerItem("spec", renderDoc, { repeatsAssistant: true });
registerItem("plan", renderDoc, { repeatsAssistant: true });

// The plan check (step 09): approved the plan for you, or handed it to you with what it found.
registerItem("plancheck", (it) => {
  if (it.meta.approved) return el("div", { className: "item plancheck pass" }, it.text);
  const verdict = it.meta.passed ? "Plan check: passed"
    : it.meta.next === "revise" ? "Plan check: sent back to the planner"
    : it.meta.next === "approve" ? "Plan check: problems remain, built anyway"
    : "Plan check: needs you";
  return el("div", { className: `item plancheck ${it.meta.passed ? "pass" : "fail"}` }, el("strong", {}, verdict), md(it.text));
});

// Auto-approve's decisions: what it approved without you, and why.
registerItem("auto", (it) => el("div", { className: "item plancheck pass" }, it.text));

registerNow("plan_checking", activityNow("The plan check"));

// Waiting for the issues that block this one (a recorded state, not a history line; the setup items say what happened).
registerItem("wait", null);
registerNow("blocked_by", (t) => {
  const b = t.blockers ?? { open: [], unreadable: [], error: "" };
  const say = (t.summary?.phase ?? "Waiting for blockers").replace(/^./, (c) => c.toLowerCase());
  const body = [el("section", { className: "waiting-for" },
    el("h3", {}, "Waiting for"),
    el("p", { className: "muted" }, "The plan starts when these close. The lab checks again on each PR poll and when a PR merges in the lab."),
    ...b.open.map((o) => el("div", { className: "blocker" }, githubLink(o.url, o.label) ?? o.label, o.title ? ` ${o.title}` : "")))];
  if (b.error) body.push(el("p", { className: "check-failed" }, `The last check failed: ${b.error}. The next look tries again.`));
  if (b.unreadable?.length) body.push(el("p", { className: "muted" }, `Couldn't read: ${b.unreadable.map((u) => u.label).join(", ")}`));
  body.push(el("p", { className: "spec-approved" }, "Spec approved: your approval is recorded."), costLine(t));
  return { turn: "lab", say, next: "the plan starts when they close", body };
});
registerNow("blockers_checking", () => ({ turn: "lab", say: "checking what blocks it", next: "the plan starts when nothing does", body: [] }));
// Blockers the lab couldn't read when the plan started: it didn't wait, and says so.
registerHead((t) => (t.blockerNote ? [el("p", { className: "blocker-note" }, md(t.blockerNote))] : []));
