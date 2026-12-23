import { $ } from "./dom.js";

// The new-ticket dialog belongs to the tickets feature (features/tickets). Other features add to it through here,
// never through its markup or events: a part (its node, what it sends, what it does when the dialog changes), and
// the dialog's two actions (open it on a repo, fill it in). The core holds the registry because a feature may import
// only the core.

const parts = [];
let lastRepoPart = null;
let owner = null;

/**
 * node: shown at `place`, in the order registered: "repo" (under the repository) or "foot" (above Create ticket).
 * value(): what it sends with the ticket, by name.
 * onRepo(repo): another repository was chosen. onOpen(repo): the dialog opened. onForm(): you picked another form.
 * onReset(): a ticket was created, the dialog is clean for the next one.
 */
export function registerTicketPart({ node, place = "foot", value, onRepo, onOpen, onForm, onReset }) {
  parts.push({ value, onRepo, onOpen, onForm, onReset });
  if (!node) return;
  if (place === "repo") {
    (lastRepoPart ?? $("repo-row")).after(node);
    lastRepoPart = node;
  } else $("new").querySelector(".dialog-foot").before(node);
}

/** What the parts send with a ticket. */
export const partValues = () => Object.assign({}, ...parts.map((p) => p.value?.() ?? {}));
/** The dialog's owner tells the parts what happened: tellParts("onRepo", repo). */
export const tellParts = (hook, ...args) => parts.forEach((p) => p[hook]?.(...args));

/** The tickets feature: open({ repo }): opens the dialog (on `repo`, its forms loaded); prefill(detail): fills it in. */
export const ownTicketDialog = (o) => (owner = o);
/** Opens the new-ticket dialog; on `repo` (its forms loaded first) when given. */
export const openNewTicket = (o = {}) => owner.open(o);
/** Fills the dialog: { title, prompt } in Blank, or { title, form, answers (by field id), appendix } in a form. */
export const prefillTicket = (detail) => owner.prefill(detail);
