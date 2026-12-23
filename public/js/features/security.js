import { el } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, registerNow } from "../core/drawer.js";
import { reviewCard } from "../core/review-card.js";

registerItem("security", reviewCard("Security review"));

// Why the security review ran or was skipped.
registerItem("securitytrigger", (it) => el("div", { className: "item" }, it.text));

registerNow("security_reviewing", activityNow("Security review"));
