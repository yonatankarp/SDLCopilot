import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { serverDir } from "./servers.ts";
import { card, openDialog } from "./page.ts";

// The core loop through the real page: a ticket made in the dialog goes spec → plan → build → review → PR.
const dir = serverDir("lab"); // playwright.config.ts
const ghCalls = (): string[][] => fs.readFileSync(path.join(dir, "gh-calls.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

/** Cancel asks first, in the page: this says yes. */
const confirmCancel = (page: Page) => page.getByRole("alertdialog", { name: "Cancel this ticket?" }).getByRole("button", { name: "Cancel ticket" }).click();


/** Stopped tickets are chips that show on request. */
async function showStopped(page: Page) {
  const more = page.getByRole("button", { name: /^\d+ stopped$/ });
  if ((await more.count()) && (await more.getAttribute("aria-expanded")) === "false") await more.click();
}

/** The board, then the ticket's drawer (it opens on Now). */
async function open(page: Page, title: string) {
  if (!page.url().includes("localhost")) await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.locator("#board .inbox-section").first().waitFor(); // drawn: a card not there is in a folded section
  if (!(await card(page, title).count())) await showStopped(page);
  if (!(await card(page, title).count())) {
    const all = page.getByRole("button", { name: "Show all" });
    if (await all.count()) await all.click();
  }
  const c = card(page, title).first();
  const t = c.locator(".row-title");
  await ((await t.count()) ? t : c).click();
  await expect(page.locator("#d-title")).toHaveText(title);
}
// The tests share one board: a title of its own per run finds this run's card.
const home = (page: Page) => page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
const unique = (title: string) => `${title} ${Math.random().toString(36).slice(2, 7)}`;
// A redraw, as an item event makes one: a harmless item (a tool call, not shown on Now) arrives, so the screen's
// signature changes and Now is built again, through the page's own modules.
const drawer = "/js/core/drawer.js"; // variables, so tsc doesn't resolve them
const stateModule = "/js/core/state.js";
let tick = 0;
const redraw = (page: Page) =>
  page.evaluate(([d, s, n]) => Promise.all([import(d), import(s)]).then(([m, st]) => {
    st.state.items.push({ id: `redraw-${n}`, ticketId: st.state.selectedId, kind: "tool", ts: Date.now(), text: "noop", meta: { input: {} } });
    m.renderItems();
  }), [drawer, stateModule, String(++tick)]);

async function askedTicket(page: Page) {
  const title = unique("Asked, half-answered");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("[asks] add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  // The spec phase asks, on Now.
  await expect(page.locator("#now-body")).toContainText("Which operator?");
  await expect(page.getByText("1 of 2 ·")).toBeVisible();
  return title;
}

/** Holds issue n's response until the returned release() (a 500 "GitHub is down" if fail): a pick that lands late, without sleeping. */
async function holdIssue(page: Page, n: number, { fail = false } = {}) {
  const url = new RegExp(`/api/issues/${n}\\?`);
  let open!: () => void;
  const held = new Promise<void>((r) => (open = r));
  await page.route(url, async (route) => {
    await held;
    await (fail ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "GitHub is down" }) }) : route.continue());
  });
  return async () => {
    const done = page.waitForEvent("requestfinished", (r) => url.test(r.url()));
    open();
    await done;
    await page.evaluate(() => new Promise((r) => setTimeout(r, 0))); // the page has handled it
  };
}

test("board: titled SDLCopilot, a summary, Needs you by kind, the phases by name; a failure opens with the cursor in the reply box; axe passes", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await expect(page).toHaveTitle(/^(\(\d+\) )?SDLCopilot$/); // the count of tickets waiting for you comes first
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SDLCopilot");
  const summary = page.getByRole("group", { name: "Summary" });
  for (const label of ["Needs you", "Running", "On GitHub", "Spent today"]) await expect(summary).toContainText(label);
  await expect(summary).toContainText(/\d+ failed/);
  // What waits for you, by what it asks: failures, answers, merges, each under its own heading.
  const group = (name: string) => page.getByRole("region", { name: "Needs you" }).locator(".group", { has: page.locator("h3", { hasText: name }) });
  await expect(group("Something failed")).toContainText("Seed checks failed");
  await expect(group("Something failed")).not.toContainText("Seed ready to merge");
  await expect(group("Waiting for your answer")).toContainText("Long ticket");
  await expect(group("Ready to merge")).toContainText("Seed ready to merge");
  // A running ticket names its phase on a track, not "step 4 of 8"; a queued one has no track.
  await expect(card(page, "Seed running").getByRole("list", { name: /^Step \d+ of \d+: Build$/ })).toBeVisible();
  await expect(card(page, "Seed running")).not.toContainText(/step \d+ of/);
  await expect(card(page, "Seed queued").locator(".phase-track")).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).include("#board").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

  // A failure's button opens it with the cursor in the reply box: no Reply button, Retry and Cancel under the box.
  await card(page, "Seed checks failed").getByRole("button", { name: "See what failed" }).click();
  await expect(page.locator("#d-turn")).toContainText("Your turn: the checks failed");
  await expect(page.locator("#d-steps").getByRole("list")).toHaveAccessibleName(/^Step \d+ of \d+: Build$/);
  await expect(page.getByLabel("Follow-up message")).toBeFocused();
  await expect(page.getByRole("button", { name: "Reply", exact: true })).toHaveCount(0);
  await expect(page.locator("#now-bar").getByRole("button", { name: "Retry checks", exact: true })).toBeVisible();
  await page.locator("#d-close").click();
});

test("a browser without the key is told how to get one, not shown an empty page", async ({ page }) => {
  const alerts: string[] = [];
  page.on("dialog", (d) => (alerts.push(d.message()), d.dismiss()));
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("This browser has no key for SDLCopilot");
  await expect(page.getByRole("alert").locator("code")).toHaveText("npm run link");
  await expect(page.getByRole("button", { name: "New ticket" })).toBeHidden();
  expect(alerts).toEqual([]);
});

test("each part shows while its data loads, and says so in place when it fails", async ({ page }) => {
  let releaseList!: () => void;
  const listHeld = new Promise<void>((r) => (releaseList = r));
  await page.route(/\/api\/tickets$/, async (route) => (await listHeld, route.continue()));
  await page.route(/\/api\/models$/, (route) => route.fulfill({ status: 500, json: { error: "models down" } }));
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await expect(page.locator("#board").getByRole("status")).toHaveText("Loading tickets…");
  // The dialog works meanwhile; the models say why they're missing instead of an alert.
  await page.getByRole("button", { name: "New ticket" }).click();
  await page.locator("#models summary").click();
  await expect(page.locator("#model-rows").getByRole("alert")).toContainText("Couldn't load the models (tickets use the server's defaults): models down");
  await page.getByRole("button", { name: "Close" }).click();
  releaseList();
  const row = page.locator("#board .row").first();
  await expect(row).toBeVisible();
  // A ticket opens at once from the board's copy; its conversation loads, then fails in place.
  let failDetail!: () => void;
  const detailHeld = new Promise<void>((r) => (failDetail = r));
  await page.route(/\/api\/tickets\/[^/?]+$/, async (route) => (await detailHeld, route.fulfill({ status: 500, json: { error: "detail down" } })));
  await row.locator(".row-title").click();
  await expect(page.locator("#drawer")).toBeVisible();
  await expect(page.locator("#items").getByRole("status")).toHaveText("Loading the conversation…");
  failDetail();
  await expect(page.locator("#items").getByRole("alert")).toHaveText("Couldn't load the conversation: detail down");
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.locator("#debug").getByRole("alert")).toHaveText("Couldn't load the runs: detail down");
});

test("Blank, spec first: approve the spec and the plan, the ticket ends as an open PR; its change, its record, a follow-up", async ({ page }) => {
  const title = unique("Fix add from Blank");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts; it should add.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden(); // created: the dialog closes and the drawer opens on the ticket
  // The repo has a package-lock.json: its dependencies are installed into the worktree before the agent starts.
  await expect(page.locator(".item.setup").last()).toHaveText("Installed dependencies: npm ci --ignore-scripts --no-audit --no-fund");
  await page.getByRole("tab", { name: "Conversation" }).click();

  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
  await expect(page.getByRole("region", { name: "On GitHub" })).toContainText(title);
  await expect(page.locator("#board > section > h2").first()).toHaveText(/^Needs you/);
  await expect(page.locator(".lane, .board-head, .steps")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pull request ↗" })).toHaveAttribute("href", "https://github.com/octo/demo/pull/1");

  // The change, loaded when opened; the Debug tab's record of the runs.
  await expect(page.locator("#now-body")).toContainText("math.js");
  await page.getByRole("button", { name: "Open diff" }).click();
  await expect(page.locator("#diff-dialog pre")).toContainText("+export const add = (a, b) => a + b;");
  expect((await new AxeBuilder({ page }).include("#diff-dialog").withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => `${n.target.join(" ")} ${n.any.map((c) => c.message).join(" ")}`).join(", ")})`)).toEqual([]);
  await page.locator("#diff-close").click(); // the diff's own Close (the drawer has one too)
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("build");
  await page.getByRole("tab", { name: "Conversation" }).click();

  // A follow-up resumes the session; its commits go to the same pull request.
  await page.getByLabel("Follow-up message").fill("[also] add sub() too.");
  await page.getByLabel("Follow-up message").press("Enter"); // Enter sends
  await expect(page.locator("#items")).toContainText("Pushed the new commits to the pull request.", { timeout: 20_000 });
});

test("Send back on the spec: the feedback goes back, and the revised spec comes up for approval", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();

  // After a long spec, the feedback box is in view next to the buttons, without scrolling.
  await expect(page.getByLabel("Spec feedback")).toBeInViewport();
  // Sent back with no reason: the box asks for one, and nothing goes to the server.
  page.on("dialog", (d) => { throw new Error(`Unexpected alert: ${d.message()}`); });
  await page.getByRole("button", { name: "Send back" }).click();
  await expect(page.getByLabel("Spec feedback")).toBeFocused();
  expect(await page.getByLabel("Spec feedback").evaluate((t: HTMLTextAreaElement) => t.validationMessage)).toBe("Say what to change");

  await page.getByLabel("Spec feedback").fill("Shorter, please");
  await page.getByRole("button", { name: "Send back" }).click();
  await expect(page.locator("#now-body")).toContainText("add() subtracts (revised).");
  await expect(page.getByRole("button", { name: "Approve and plan" })).toHaveCount(1); // only the revision waits
});

test("the agent's requests: the spec asks questions, the build asks to run a command", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  const title = unique("Fix add, asking first");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("[asks] add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();

  // The spec phase asks, on Now.
  await expect(page.locator("#now-body")).toContainText("Which operator?");
  await expect(page.getByRole("radio", { name: "+" })).toBeInViewport();
  // One question at a time: picking a single choice moves on to the next one.
  await expect(page.getByText("1 of 2 ·")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "math.js" })).toBeHidden();
  await page.getByRole("radio", { name: "+" }).check();
  await expect(page.getByText("2 of 2 ·")).toBeVisible();
  await page.getByRole("checkbox", { name: "math.js" }).check(); // multi-select: checkboxes, more than one
  await page.getByRole("checkbox", { name: "README.md" }).check();
  await page.getByRole("button", { name: "Send answers" }).click();

  // The answers reached the agent: the spec waiting for approval (on Now) quotes them.
  const now = page.locator("#now-body");
  await expect(now).toContainText("Operator: +");
  await expect(now).toContainText("Files: math.js, README.md");
  await expect(page.locator("#items")).toContainText("→ +");
  await expect(page.locator("#items")).toContainText("→ math.js, README.md");
  await page.getByRole("tab", { name: "Conversation" }).click();

  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();

  // The build only asks to run a command; no question comes with it.
  await expect(page.locator("#now-body .request")).toContainText("touch built.txt");
  await expect(page.locator("#now-body")).not.toContainText("Which operator?");
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
  await expect(page.locator("#items .request", { hasText: "Which operator?" })).toHaveCount(1); // the spec's only
});

test("a pressed button is locked until the lab answers: a slow Create makes one ticket, not two", async ({ page }) => {
  const title = unique("Pressed once");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let posts = 0;
  await page.route(/\/api\/tickets$/, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts++;
    await held;
    await route.continue();
  });
  const create = dialog.getByRole("button", { name: "Create ticket" });
  await create.click();
  await expect(create).toBeDisabled();
  await expect(create).toHaveAttribute("aria-busy", "true");
  await create.click({ force: true }); // pressed again while it waits
  await create.press("Enter");
  release();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  expect(posts).toBe(1);
  await expect(card(page, title)).toHaveCount(1);
});

test("Cancel on a ticket waiting for you closes it", async ({ page }) => {
  const title = unique("Cancel me");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();

  // The ticket waits in "Needs you", with what is waiting; its button opens it with the decision in view.
  const needs = page.getByRole("region", { name: "Needs you" });
  await expect(needs).toContainText(title);
  await expect(card(page, title)).toContainText(/waiting (just now|\d+ min)/);
  await card(page, title).getByRole("button", { name: "Approve spec" }).click();
  // The drawer opens on Now, with what waits for you in view.
  await expect(page.getByRole("tab", { name: "Conversation" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeInViewport();
  await expect(page.getByLabel("Spec feedback")).toBeInViewport();

  // The repo filter keeps its choice across a reload.
  await page.getByRole("button", { name: "demo", exact: true }).click();
  await expect(page.getByRole("button", { name: "demo", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "demo", exact: true })).toHaveAttribute("aria-pressed", "true");
  await card(page, title).locator(".row-title").click(); // the reload closed the drawer

  await page.locator("#d-menu summary").click();
  await page.locator("#d-cancel").click();
  await confirmCancel(page);
  await page.getByRole("button", { name: /^\d+ stopped$/ }).click(); // stopped tickets show as chips on request
  await expect(card(page, title)).toHaveClass(/stopped/);
  await expect(page.getByRole("button", { name: "Approve and plan" })).toHaveCount(0);
});

test("Mark done on a ticket whose build changed nothing closes it as done, not cancelled", async ({ page }) => {
  const title = unique("Nothing to change");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  // The page as it is when a build changed no code: the ticket waits for your decision (the fake build always changes code).
  await page.route(/\/api\/tickets\/[^/?]+$/, async (route) => {
    const res = await route.fetch();
    const json = await res.json();
    if (route.request().method() === "GET" && json.ticket?.title === title) json.ticket.status = "needs_decision";
    await route.fulfill({ response: res, json });
  });
  await page.locator("#d-close").click();
  await card(page, title).locator(".row-title").click();
  const done = page.getByRole("button", { name: "Mark done" });
  await expect(done).toBeVisible();
  // Wait for a detail fetch still in the handler (a live update can start one): a bare unroute lets it through, and its fulfill then throws.
  await page.unrouteAll({ behavior: "wait" });
  await done.click();
  await expect(card(page, title)).not.toHaveClass(/stopped/);
  await expect(page.getByRole("button", { name: "Mark done" })).toHaveCount(0);
  const status = () => page.evaluate(async (t) => {
    const res = await fetch("/api/tickets", { headers: { "X-SDLCopilot-Token": localStorage.token } });
    return (await res.json()).tickets.find((x: { title: string }) => x.title === t)?.status;
  }, title);
  await expect.poll(status).toBe("no_change");
  // Done, not "Ready to merge": nothing ships.
  await expect(page.getByRole("region", { name: "Needs you" })).not.toContainText(title);
});

test("keyboard only: Enter on a row's title opens the ticket; its button, with Space, brings the decision into view", async ({ page }) => {
  const title = unique("Keys only");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#drawer")).toBeHidden();

  const row = card(page, title);
  await row.locator(".row-title").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#drawer")).toBeVisible();
  await expect(page.locator("#d-title")).toHaveText(title);
  await expect(page.locator("#d-title")).toBeFocused(); // the focus goes into the drawer

  // The tabs: arrow keys move between them and open the one they reach; only the open one is a Tab stop.
  const conversation = page.getByRole("tab", { name: "Conversation" });
  const debug = page.getByRole("tab", { name: "Debug" });
  await conversation.focus();
  await page.keyboard.press("ArrowRight");
  await expect(debug).toBeFocused();
  await expect(debug).toHaveAttribute("aria-selected", "true");
  await expect(debug).toHaveAttribute("tabindex", "0");
  await expect(conversation).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Home");
  await expect(conversation).toBeFocused();
  await expect(conversation).toHaveAttribute("aria-selected", "true");

  // Escape closes the menu first, then the drawer, and the focus goes back to the row it was opened from.
  await page.locator("#d-menu summary").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#d-menu")).not.toHaveAttribute("open", "");
  await expect(page.locator("#drawer")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#drawer")).toBeHidden();
  await expect(row.locator(".row-title")).toBeFocused();
  await page.keyboard.press("Tab"); // the next stop in the row is its button
  await expect(row.getByRole("button", { name: "Approve spec" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("#drawer")).toBeVisible();
  // On Now, with what waits for you in view and the cursor on it.
  await expect(page.getByRole("tab", { name: "Conversation" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeInViewport();
  await expect(page.getByLabel("Spec feedback")).toBeFocused();

  await page.locator("#d-menu summary").click(); // leave the board as it was found
  await page.locator("#d-cancel").click();
  await confirmCancel(page);
});

test("accessibility: the board, the dialog, the drawer (Debug too) and the Report screen pass axe's WCAG A/AA rules", async ({ page }) => {
  const scan = async (include: string) => (await new AxeBuilder({ page }).include(include).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  const dialog = await openDialog(page, dir);
  expect(await scan("#new-dialog")).toEqual([]);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  expect(await scan("#board")).toEqual([]);
  expect(await scan("#drawer")).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await scan("#board")).toEqual([]);
  expect(await scan("#drawer")).toEqual([]);
  // The charts: the Debug tab and the Report screen, in both modes.
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.locator("#debug .time-card")).toBeVisible();
  for (const scheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    expect(await scan("#debug")).toEqual([]);
  }
  await page.locator("#d-close").click();
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: "Report" }).click();
  await expect(page.locator("#report .viz-tiles")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tiers per phase" })).toBeVisible();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    expect(await scan("#report")).toEqual([]);
  }
});

test("accessibility: the nav, the header, the Backlog (both modes) and Settings in dark mode pass axe's WCAG A/AA rules", async ({ page }) => {
  const scan = async (include: string) => (await new AxeBuilder({ page }).include(include).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  await home(page);
  await expect(page.locator("#nav-items a").first()).toBeVisible();
  expect(await scan("#nav")).toEqual([]);
  expect(await scan("main > header")).toEqual([]);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  await expect(page.locator("#backlog")).toBeVisible();
  await expect(page.locator("#backlog")).not.toContainText("Loading");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    expect(await scan("#backlog"), `backlog ${scheme}`).toEqual([]);
    expect(await scan("#nav"), `nav ${scheme}`).toEqual([]);
  }
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: "Settings" }).click();
  await expect(page.locator("#settings .settings-layout")).toBeVisible();
  expect(await scan("#settings"), "settings dark").toEqual([]);
});

test("conversation: an item event keeps the drawn cards, and an open Thinking stays open", async ({ page }) => {
  await open(page, "Long ticket");
  // A thinking item arrives, as an item event brings it; you open it.
  await page.evaluate((s) => import(s).then((st) => st.setItem({ id: `thinking-${Date.now()}`, ticketId: st.state.selectedId, kind: "thinking", ts: Date.now(), text: "pondering", meta: {} })), stateModule);
  const thinking = page.locator("#items details.thinking").last();
  await thinking.locator("summary").click();
  await expect(thinking).toHaveAttribute("open", "");
  const first = await page.locator("#items > .item").first().elementHandle();
  await redraw(page); // a tool call arrives: nothing new to show in the conversation
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await first!.evaluate((n) => n.isConnected), "the first message is still the node in the page").toBe(true);
  await expect(thinking).toHaveAttribute("open", "");
  await page.locator("#d-close").click();
});

test("board: a redraw (the minute tick, a ticket event) keeps the keyboard focus", async ({ page }) => {
  await home(page);
  const title = card(page, "Seed queued").locator(".row-title");
  await title.focus();
  await page.evaluate((s) => import(s).then((m) => (m.redraw("board"), new Promise(requestAnimationFrame))), stateModule);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(title).toBeFocused();
});

test("Settings: what you type in the next box survives the save of the one you left", async ({ page }) => {
  await home(page);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("tab", { name: /Budget/ }).click();
  const a = page.getByLabel("Per run", { exact: true });
  const b = page.getByLabel("Per build run", { exact: true });
  try {
    await a.fill("2");
    await b.click(); // leaving the first box saves it; you type in the next one at once
    await expect(b).toBeFocused();
    await page.keyboard.type("3", { delay: 50 });
    await expect(page.locator(".setting", { hasText: "MAX_BUDGET_USD" }).locator(".saved-note")).toBeVisible();
    await expect(page.locator(".saved-note")).toHaveCount(0); // the render 1.6 s later, when "Saved" goes
    await expect(b).toHaveValue("3");
    await expect(b).toBeFocused();
    await expect(page.locator(".setting", { hasText: "MAX_BUILD_BUDGET_USD" })).not.toContainText("Saved"); // not saved half-typed
  } finally {
    for (const name of ["MAX_BUDGET_USD", "MAX_BUILD_BUDGET_USD"]) // leave the server as it was found
      await page.evaluate((n) => fetch("/api/settings", { method: "POST", headers: { "X-SDLCopilot-Token": localStorage.token, "Content-Type": "application/json" }, body: JSON.stringify({ name: n, value: null }) }), name);
  }
});

test("Settings: a second item added to a list before the first save answers keeps the first", async ({ page }) => {
  await home(page);
  // Each save answers half a second late, so the second Enter comes while the first is on its way.
  await page.route(/\/api\/settings$/, async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 500));
    return route.continue();
  });
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("searchbox", { name: "Search settings" }).fill("Risky paths");
  const add = page.locator("#set-RISKY_PATHS");
  const saved = () => page.evaluate(() => fetch("/api/settings", { headers: { "X-SDLCopilot-Token": localStorage.token } }).then((r) => r.json()).then((d) => d.settings.find((s: { name: string }) => s.name === "RISKY_PATHS").saved));
  try {
    await add.fill("first/**");
    await add.press("Enter");
    await page.keyboard.type("second/**");
    await page.keyboard.press("Enter");
    await expect.poll(saved, { timeout: 10_000 }).toMatch(/(^|,)first\/\*\*,.*second\/\*\*$/);
    await expect(page.locator(".setting", { hasText: "RISKY_PATHS" }).locator(".chip")).toContainText(["first/**", "second/**"]);
  } finally {
    await page.evaluate(() => fetch("/api/settings", { method: "POST", headers: { "X-SDLCopilot-Token": localStorage.token, "Content-Type": "application/json" }, body: JSON.stringify({ name: "RISKY_PATHS", value: null }) }));
  }
});

test("live updates open again after the stream is refused (a 401)", async ({ page }) => {
  let calls = 0;
  await page.route(/\/api\/events/, (route) => (++calls === 1 ? route.fulfill({ status: 401, contentType: "application/json", body: "{}" }) : route.continue()));
  await home(page);
  await expect.poll(() => calls, { timeout: 10_000 }).toBeGreaterThan(1);
});

test("live updates retry with the page's current key, after a new link changed it while the page was open", async ({ page }) => {
  const keys: string[] = [];
  await page.route(/\/api\/events/, (route) => {
    keys.push(new URL(route.request().url()).searchParams.get("token") ?? "");
    return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
  });
  await home(page);
  await expect.poll(() => keys.length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.evaluate(() => localStorage.setItem("token", "rotated-key")); // as npm run link's page does in another tab
  await expect.poll(() => keys.at(-1), { timeout: 15_000 }).toBe("rotated-key");
});

test("Bug form without the spec: the answers are the request, and it goes straight to the plan", async ({ page }) => {
  const title = unique("Fix add from the Bug form");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Bug" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("What happens").fill("add(2, 3) returns -1.");
  await dialog.getByLabel("What should happen").fill("add(2, 3) returns 5.");
  await dialog.getByLabel("Spec first").uncheck();
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.locator("#drawer")).toContainText("What happens");
  await page.getByRole("tab", { name: "Conversation" }).click();
  await expect(page.locator("#now-body")).toContainText("Decided without you");
  await expect(page.locator("#now-body")).toContainText("Kept add() in math.js.");
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
});

test("How this ticket runs: three settings in one section; Auto-approve locks Planner decides; a Planner asks pill", async ({ page }) => {
  const title = unique("Planner asks");
  const dialog = await openDialog(page, dir);
  const section = dialog.getByRole("region", { name: "How this ticket runs" });
  await expect(section).toBeVisible();
  await expect(section).toContainText("What stops for you, and what the agent decides on its own.");
  expect(await section.locator("label").allTextContents()).toEqual(["Spec first", "Planner decides", "Auto-approve"]);
  await expect(section).toContainText("You agree on what and why before the plan.");
  await expect(section).toContainText("The planner doesn't stop to ask");
  await expect(section).toContainText("Nothing stops for you: the spec and plan are approved for you");
  const spec = section.getByLabel("Spec first");
  const planner = section.getByLabel("Planner decides");
  const auto = section.getByLabel("Auto-approve");
  await expect(spec).toBeChecked();
  await expect(planner).toBeChecked();
  await expect(auto).not.toBeChecked();
  await expect(dialog.locator(".dialog-foot input[type=checkbox]")).toHaveCount(0);
  await expect(dialog.locator(".dialog-foot").getByRole("button", { name: "Create ticket" })).toBeVisible();

  await planner.uncheck();
  await auto.check();
  await expect(planner).toBeChecked();
  await expect(planner).toBeDisabled();
  await expect(section.getByText("Auto-approve: nobody is asked")).toBeVisible();
  await auto.uncheck();
  await expect(planner).not.toBeChecked();
  await expect(planner).toBeEnabled();
  await expect(section.getByText("Auto-approve: nobody is asked")).toBeHidden();

  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
    dialog.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(req.postDataJSON().plannerDecides).toBe(false);
  await expect(page.locator("#drawer-head").getByText("Planner asks", { exact: true })).toBeVisible();
});

test("Auto-approve: off by default; ticked, the ticket goes to its PR without stopping for you", async ({ page }) => {
  const title = unique("Auto");
  let dialog = await openDialog(page, dir);
  const box = () => dialog.getByLabel("Auto-approve");
  await expect(box()).not.toBeChecked();
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await box().check();
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
    dialog.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(req.postDataJSON().autoApprove).toBe(true);
  expect(req.postDataJSON().plannerDecides).toBe(true);
  await expect(page.locator("#drawer-head").getByText("Planner asks")).toHaveCount(0);
  await expect(page.locator("#drawer").getByText("Auto-approve", { exact: true })).toBeVisible();
  // The spec, the plan (the fake check gives no verdict) and the build: no button pressed.
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
  await expect(page.locator("#items")).toContainText("Auto-approved the spec");
  await expect(page.locator("#items")).toContainText("Auto-approve builds the plan as it is");
  // The next ticket starts without it again.
  dialog = await openDialog(page, dir);
  await expect(box()).not.toBeChecked();
});

test("from an issue: the Bug form is filled, the issue hears about it and gets the step's label", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Start from an issue" }).click();
  await dialog.getByRole("button", { name: "#5 Fix: add() subtracts" }).click();
  await expect(dialog.getByText("From #5 Fix: add() subtracts")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Bug" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByLabel("What happens")).toHaveValue("add(2, 3) returns -1.");
  await expect(dialog.getByLabel("How often")).toHaveValue("Always");
  await expect(dialog.getByLabel("Error output")).toHaveValue("TypeError: add is broken");
  await expect(dialog.getByLabel("Constraints")).toHaveValue("```\nKeep the signature.\n```");
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
    dialog.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(req.postDataJSON().answers.logs).toBe("TypeError: add is broken");
  expect(req.postDataJSON().issue).toBe("5");
  await expect(dialog).toBeHidden();

  await expect(page.getByRole("link", { name: "octo/demo#5 ↗" })).toBeVisible();
  await expect.poll(() => ghCalls().some((c) => c[0] === "issue" && c[1] === "comment" && c[2] === "5")).toBe(true);
  await expect.poll(() => ghCalls().some((c) => c[1] === "edit" && c.includes("agent: spec"))).toBe(true);
});

test("the backlog: open issues without a ticket, and Start fills the dialog without starting anything", async ({ page }) => {
  // After the test above: #5 has a ticket, #6 has none.
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  // The side menu: Backlog counts the open issues it shows, and its screen has the address #backlog.
  const nav = page.getByRole("navigation", { name: "Screens" });
  await expect(nav.getByRole("link", { name: "Backlog 1" })).toBeVisible();
  const backlog = page.getByRole("region", { name: "Backlog" });
  await expect(backlog).toBeHidden();
  await nav.getByRole("link", { name: /^Backlog/ }).click();
  await expect(page).toHaveURL(/#backlog$/);
  await expect(nav.getByRole("link", { name: /^Backlog/ })).toHaveAttribute("aria-current", "page");
  await expect(backlog.getByRole("heading", { name: "1 open issue" })).toBeVisible();
  // The repo filter counts each repo's open issues too, so a filter can't hide them.
  const demo = page.getByRole("button", { name: "demo", exact: true });
  await expect(demo).toHaveText("demo1");
  await expect(demo).toHaveAttribute("title", /· 1 Backlog$/);
  await expect(page.getByRole("button", { name: "local", exact: true })).toHaveText("local");
  await expect(backlog.getByRole("link", { name: "#6 Docs: explain mul()" })).toHaveAttribute("href", "https://github.com/octo/demo/issues/6");
  await expect(backlog).toContainText("demo · docs");
  // #5 has a ticket, so it has no row; it's still open, so #6 still waits on it.
  await expect(backlog.getByRole("link", { name: /^#5 / })).toHaveCount(0);
  await expect(backlog.getByRole("link", { name: "Blocked by #5" })).toHaveAttribute("href", "https://github.com/octo/demo/issues/5");
  // The graph: #6 waits on #5, which a ticket came from; each box links to its issue. Only #6, without a ticket, has
  // Start, and it fills the dialog as the list's does. List: back to the list.
  const comments = ghCalls().filter((c) => c[1] === "comment").length;
  await backlog.getByRole("button", { name: "Graph" }).click();
  const graph = backlog.getByRole("group", { name: "Dependency graph" });
  await expect(graph.getByRole("link", { name: /^#5 .*: Ticket started$/ })).toHaveAttribute("href", "https://github.com/octo/demo/issues/5");
  await expect(graph.getByRole("link", { name: "#6 Docs: explain mul(): Waits on #5" })).toHaveAttribute("href", "https://github.com/octo/demo/issues/6");
  await expect(graph.getByRole("button", { name: "Start #5" })).toHaveCount(0);
  await graph.getByRole("button", { name: "Start #6" }).click();
  const fromGraph = page.getByRole("dialog", { name: "New ticket" });
  await expect(fromGraph.getByText("From #6 Docs: explain mul()")).toBeVisible();
  await expect(fromGraph.locator("input[name=issue]")).toHaveValue("6");
  await fromGraph.getByRole("button", { name: "Close" }).click();
  await expect(fromGraph).toBeHidden();
  await backlog.getByRole("button", { name: "List" }).click();
  await expect(graph).toBeHidden();

  await backlog.getByRole("button", { name: "Start" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await expect(dialog.getByText("From #6 Docs: explain mul()")).toBeVisible();
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("Docs: explain mul()");
  await expect(dialog.locator("input[name=issue]")).toHaveValue("6");
  // Nothing made and nothing posted until Create ticket.
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  expect(ghCalls().filter((c) => c[1] === "comment").length).toBe(comments);
  await expect(backlog.getByRole("link", { name: "#6 Docs: explain mul()" })).toBeVisible();
  // A reload stays on the Backlog; Tickets goes back to the board.
  await page.reload();
  await expect(backlog.getByRole("link", { name: "#6 Docs: explain mul()" })).toBeVisible();
  await nav.getByRole("link", { name: /^Tickets/ }).click();
  await expect(backlog).toBeHidden();
  await expect(page.locator("#board")).toBeVisible();
});

test("suggested dependencies: Suggest asks the agent, Accept orders the backlog, a loop is flagged", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  const backlog = page.getByRole("region", { name: "Backlog" });
  await backlog.getByRole("button", { name: "Suggest dependencies" }).click();
  await expect(backlog.getByRole("status")).toHaveText(/^1 suggestion · \$0\.01$/);
  const suggestions = backlog.getByRole("group", { name: "Suggested dependencies" });
  await expect(suggestions).toContainText("#5 waits on #6");
  await expect(suggestions).toContainText("The docs describe the fixed add().");
  await suggestions.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(suggestions).toBeHidden();
  await expect(backlog.getByRole("status")).toHaveText("Accepted: #5 waits on #6");
  await expect(backlog.getByText("In a dependency cycle")).toBeVisible();
  await expect(backlog.getByRole("link", { name: "Blocked by #5" })).toBeVisible();
  // The same backlog again: no new call, and nothing to propose.
  await backlog.getByRole("button", { name: "Suggest dependencies" }).click();
  await expect(backlog.getByRole("status")).toHaveText("No new dependencies found · nothing changed since the last run");
});

test("Accept all accepts every suggestion shown, one after another", async ({ page }) => {
  // The server's suggestions are stubbed: the real ones were decided above.
  let waiting = [
    { issue: "octo/demo#6", blockedBy: "octo/demo#5", reason: "First." },
    { issue: "octo/demo#6", blockedBy: "octo/demo#5x", reason: "Its blocker isn't in the backlog, so it isn't shown." },
    { issue: "octo/demo#5", blockedBy: "octo/demo#6", reason: "Second." },
  ];
  const decided: string[] = [];
  await page.route(/\/api\/issues\/suggestions$/, (route) => route.fulfill({ json: { links: waiting, available: true } }));
  await page.route(/\/api\/issues\/suggestions\/decide$/, (route) => {
    const { issue, blockedBy, accept } = route.request().postDataJSON();
    decided.push(`${issue}<${blockedBy}:${accept}`);
    waiting = waiting.filter((l) => l.issue !== issue || l.blockedBy !== blockedBy);
    return route.fulfill({ json: { links: waiting } });
  });
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  const backlog = page.getByRole("region", { name: "Backlog" });
  const suggestions = backlog.getByRole("group", { name: "Suggested dependencies" });
  await expect(suggestions.getByRole("button", { name: "Accept", exact: true })).toHaveCount(2);
  await suggestions.getByRole("button", { name: "Accept all 2" }).click();
  await expect(backlog.getByRole("status")).toHaveText("Accepted 2 suggestions");
  expect(decided).toEqual(["octo/demo#6<octo/demo#5:true", "octo/demo#5<octo/demo#6:true"]);
});

test("an issue someone is on already: last in the Backlog, in a section of its own, and marked in the graph and the picker", async ({ page }) => {
  await page.route(/\/api\/issues\?repo=/, async (route) => {
    const { github, issues } = await (await route.fetch()).json();
    const base = { ...issues.find((i: any) => i.number === 6), blockedBy: [], claim: null };
    const pr = { number: 42, url: "https://github.com/octo/demo/pull/42" };
    return route.fulfill({ json: { github, issues: [{ ...base, number: 11, title: "Free one" }, { ...base, number: 12, title: "In review", claim: { pr, assignees: [] } }, { ...base, number: 13, title: "Taken one", claim: { pr: null, assignees: ["bo"] } }] } });
  });
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  const backlog = page.getByRole("region", { name: "Backlog" });
  await expect(backlog.locator(".row-title")).toHaveText(["#11 Free one", "#12 In review", "#13 Taken one"]);
  const axe = async () => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).include("#backlog").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    }
    await page.emulateMedia({ colorScheme: "light" });
  };
  const claimed = backlog.getByRole("region", { name: "Someone is on these" });
  await expect(claimed.locator(".row-title")).toHaveText(["#12 In review", "#13 Taken one"]);
  await expect(claimed.getByRole("link", { name: "PR #42 open" })).toHaveAttribute("href", "https://github.com/octo/demo/pull/42");
  await expect(claimed.getByText("Assigned to bo")).toBeVisible();
  await expect(claimed.getByRole("button", { name: "Start" })).toHaveCount(2);
  await axe();
  await page.screenshot({ path: test.info().outputPath("backlog.png") });
  await backlog.getByRole("button", { name: "Graph" }).click();
  await expect(backlog.getByRole("link", { name: "#13 Taken one: Assigned to bo" })).toBeVisible();
  await axe();
  await page.screenshot({ path: test.info().outputPath("graph.png") });
  await backlog.getByRole("button", { name: "List" }).click();
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Start from an issue" }).click();
  await expect(dialog.locator(".issue-option", { hasText: "#13 Taken one" })).toContainText("Assigned to bo");
  await expect(dialog.locator(".issue-option", { hasText: "#11 Free one" }).locator(".claimed")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("picker.png") });
});

test("a backlog with no dependencies still draws its issues as unconnected boxes; one a ticket took is left out", async ({ page }) => {
  await page.route(/\/api\/issues\?repo=/, async (route) => {
    const { github, issues } = await (await route.fetch()).json();
    return route.fulfill({ json: { github, issues: issues.map((i: any) => ({ ...i, blockedBy: [] })) } });
  });
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  const backlog = page.getByRole("region", { name: "Backlog" });
  await backlog.getByRole("button", { name: "Graph" }).click();
  const graph = backlog.getByRole("group", { name: "Dependency graph" });
  await expect(graph.getByRole("link", { name: "#6 Docs: explain mul(): Ready" })).toBeVisible();
  await expect(graph.getByRole("link", { name: /^#5 / })).toHaveCount(0);
  await expect(graph.locator("path.edge")).toHaveCount(0);
  await expect(graph.getByText("Start here")).toBeVisible();
  await backlog.getByRole("button", { name: "List" }).click();
  await expect(backlog.getByRole("link", { name: "#6 Docs: explain mul()" })).toBeVisible();
});

test("a repo with no ticket yet offers the setup ticket first; one with tickets doesn't", async ({ page }) => {
  const fresh = path.join(dir, "repos", "fresh");
  if (!fs.existsSync(fresh)) {
    fs.mkdirSync(fresh, { recursive: true });
    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: fresh });
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: fresh });
  }
  const dialog = await openDialog(page, dir);
  const setup = dialog.getByRole("region", { name: "New to SDLCopilot" });
  await expect(setup).toBeHidden(); // demo has tickets
  await Promise.all([page.waitForResponse((r) => r.url().includes("/api/intent-forms")), dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "fresh" })]);
  await expect(setup).toBeVisible();
  await setup.getByRole("button", { name: "Create the setup ticket" }).click();
  await expect(page.locator("#d-title")).toHaveText("Set up this repo for the lab");
});

test("Start from the backlog while the dialog is on another repo: the issue's text survives the forms loading late", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "local" });
  await dialog.getByRole("button", { name: "Close" }).click();
  // The demo repo's forms are held until the page asks for the issue: a page that fills the issue in first gets them after it.
  // The 300 ms only lets a page that waits for the forms go on; the order checked below doesn't depend on it.
  const order: string[] = [];
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  const timer = setTimeout(() => release(), 300);
  page.on("request", (r) => /\/api\/issues\/6\?/.test(r.url()) && (order.push("issue asked"), release()));
  await page.route(/\/api\/intent-forms/, async (route) => (await held, await route.continue(), order.push("forms in")));
  const forms = page.waitForResponse((r) => /\/api\/intent-forms/.test(r.url())); // the dialog's forms, held above
  await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: /^Backlog/ }).click();
  const backlog = page.getByRole("region", { name: "Backlog" });
  // Issue #6's row: other tests may have started or reordered the others.
  await backlog.locator(".row.backlog", { hasText: "#6 Docs: explain mul()" }).getByRole("button", { name: "Start" }).click();
  await forms;
  await expect(dialog.getByText("From #6 Docs: explain mul()")).toBeVisible();
  clearTimeout(timer);
  expect(order, "the issue is asked for once the forms are in").toEqual(["forms in", "issue asked"]);
  await expect(dialog.getByLabel("Repository", { exact: true })).toHaveValue(/demo$/);
  await expect(dialog.getByRole("button", { name: "Blank" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByLabel("Intent")).toHaveValue(/mul\(\) has no doc comment/);
  await expect(dialog.locator("input[name=issue]")).toHaveValue("6");
  await dialog.getByRole("button", { name: "Close" }).click();
});

test("the dialog asks only what it needs", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await expect(dialog.getByLabel("GitHub repository to add")).toBeHidden();
  await expect(dialog.getByRole("group", { name: "Open issues" })).toBeHidden();
  const link = dialog.getByRole("button", { name: "Start from an issue" });
  await expect(link).toBeVisible();
  await expect(dialog.locator("#models")).not.toHaveAttribute("open", "");
  await expect(dialog.locator("#models summary")).toHaveText("More: base branch and models");
  const y = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!.y;
  const ys = [await y(dialog.getByLabel("Repository", { exact: true })), await y(link), await y(dialog.getByRole("button", { name: "Blank" })), await y(dialog.getByLabel("Title")), await y(dialog.getByRole("button", { name: "Create ticket" }))];
  expect([...ys].sort((a, b) => a - b)).toEqual(ys);
});

test("Add a repo…: Cancel and Esc go back to the repo you had; a failed add keeps what you typed", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  const menu = dialog.getByLabel("Repository", { exact: true });
  const field = dialog.getByLabel("GitHub repository to add");
  await menu.selectOption({ label: "Add a repo…" });
  await expect(field).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog.locator("select[name=repo] option:checked")).toHaveText(/demo/);
  await menu.selectOption({ label: "Add a repo…" });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("select[name=repo] option:checked")).toHaveText(/demo/);
  await menu.selectOption({ label: "Add a repo…" });
  await field.fill("not a repo!");
  page.once("dialog", (d) => d.accept());
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(field).toHaveValue("not a repo!");
  await expect(dialog.getByRole("button", { name: "Add", exact: true })).toBeEnabled();
});

test("unlinking an issue keeps the text, and a new form unlinks it", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  const link = dialog.getByRole("button", { name: "Start from an issue" });
  await link.click();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("group", { name: "Open issues" })).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(link).toBeVisible();
  const pickIssue = async () => {
    await link.click();
    await dialog.getByRole("button", { name: "#5 Fix: add() subtracts" }).click();
  };
  await pickIssue();
  await dialog.getByRole("button", { name: "Unlink the issue" }).click();
  await expect(link).toBeVisible();
  await expect(dialog.getByLabel("What happens")).toHaveValue("add(2, 3) returns -1.");
  await pickIssue();
  await dialog.getByRole("button", { name: "Feature" }).click();
  await expect(link).toBeVisible();
  await dialog.getByRole("button", { name: "Bug" }).click();
  await dialog.getByLabel("What happens").fill("It breaks.");
  await dialog.getByLabel("What should happen").fill("It works.");
  await dialog.getByLabel("Spec first").uncheck();
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
    dialog.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(req.postDataJSON().issue).toBeUndefined();
});

test.describe("an issue that loads late", () => {
  const issueInput = (dialog: Locator) => dialog.locator("input[name=issue]"); // what options() sends with the ticket
  const pickFive = async (dialog: Locator) => {
    await dialog.getByRole("button", { name: "Start from an issue" }).click();
    await dialog.getByRole("button", { name: "#5 Fix: add() subtracts" }).click();
  };
  const reopen = (page: Page) =>
    Promise.all([page.waitForResponse((r) => r.url().includes("/api/issues?")), page.getByRole("button", { name: "New ticket" }).click()]);

  test("a form chosen meanwhile keeps it unlinked and your text", async ({ page }) => {
    const release = await holdIssue(page, 5);
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await dialog.getByRole("button", { name: "Feature" }).click();
    const field = dialog.locator("#fields").locator("input, textarea").first();
    await dialog.getByLabel("Title", { exact: true }).fill("Mine");
    await field.fill("Typed while it loaded.");
    await release();
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(dialog.getByRole("button", { name: "Feature" })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByRole("button", { name: "Bug" })).toHaveAttribute("aria-pressed", "false");
    await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("Mine");
    await expect(field).toHaveValue("Typed while it loaded.");
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("a repo chosen meanwhile keeps it unlinked", async ({ page }) => {
    const release = await holdIssue(page, 5);
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/issues?")),
      dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "demo" }),
    ]);
    await release();
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(dialog.getByRole("button", { name: "Bug" })).toHaveAttribute("aria-pressed", "false");
    await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("");
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("a ticket created meanwhile: the next one starts clean", async ({ page }) => {
    const release = await holdIssue(page, 5);
    const dialog = await openDialog(page, dir);
    await dialog.getByRole("button", { name: "Blank" }).click();
    await dialog.getByLabel("Title", { exact: true }).fill(unique("Created while it loaded"));
    await dialog.getByLabel("Intent").fill("add() subtracts.");
    await dialog.getByLabel("Spec first").uncheck();
    await pickFive(dialog);
    const [req] = await Promise.all([
      page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
      dialog.getByRole("button", { name: "Create ticket" }).click(),
    ]);
    expect(req.postDataJSON().issue).toBeUndefined();
    await expect(dialog).toBeHidden();
    await release();
    await reopen(page);
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("");
    await expect(dialog.getByLabel("Intent")).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "Bug" })).toHaveAttribute("aria-pressed", "false");
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("of two picks, the last one wins whatever order they land in", async ({ page }) => {
    const release = await holdIssue(page, 5);
    await page.route(/\/api\/issues\?repo=/, async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      await route.fulfill({ response, json: { ...json, issues: [...json.issues, { ...json.issues[0], number: 6, title: "Fix: add() is slow" }] } });
    });
    await page.route(/\/api\/issues\/6\?/, async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      await route.fulfill({ response, json: { ...json, number: 6, title: "Fix: add() is slow" } });
    });
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await dialog.getByRole("button", { name: "Start from an issue" }).click();
    await dialog.getByRole("button", { name: "#6 Fix: add() is slow" }).click();
    await expect(dialog.getByText("From #6 Fix: add() is slow")).toBeVisible();
    await release();
    await expect(dialog.getByText("From #6 Fix: add() is slow")).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("Fix: add() is slow");
    await expect(issueInput(dialog)).toHaveValue("6");
  });

  test("a pick taken back that fails says nothing", async ({ page }) => {
    const release = await holdIssue(page, 5, { fail: true });
    const alerts: string[] = [];
    page.on("dialog", (d) => {
      alerts.push(d.message());
      void d.dismiss();
    });
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await dialog.getByRole("button", { name: "Feature" }).click();
    await release();
    expect(alerts).toEqual([]);
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Feature" })).toHaveAttribute("aria-pressed", "true");
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("the current pick failing unlinks and says why, in place", async ({ page }) => {
    const release = await holdIssue(page, 5, { fail: true });
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await expect(dialog.getByRole("status")).toHaveText("Loading #5…");
    await release();
    await expect(dialog.getByRole("alert")).toHaveText("Couldn't load #5: GitHub is down");
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("closing the dialog meanwhile keeps the pick", async ({ page }) => {
    const release = await holdIssue(page, 5);
    const dialog = await openDialog(page, dir);
    await pickFive(dialog);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await release();
    await reopen(page);
    await expect(dialog.getByText("From #5 Fix: add() subtracts")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Bug" })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByLabel("What happens")).toHaveValue("add(2, 3) returns -1.");
    await expect(issueInput(dialog)).toHaveValue("5");
  });
});

test("More: the models you choose go with the ticket", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await dialog.getByText("More: base branch and models", { exact: true }).click();
  const select = dialog.getByLabel("spec tier");
  const value = await select.locator("option").last().getAttribute("value");
  await select.selectOption(value!);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Intent").fill(unique("Models"));
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/tickets") && r.method() === "POST"),
    dialog.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(req.postDataJSON().models.spec.tier).toBe(value);
  const again = await openDialog(page, dir);
  await expect(again.locator("#models")).not.toHaveAttribute("open", "");
  await expect(again.locator("#models summary")).toHaveText("More: base branch and models");
});

test("a ticket that starts waiting for you: a desktop notification while the tab is in the background, and a count in its title", async ({ page }) => {
  // The browser's side, stubbed: notifications allowed, the tab hidden.
  await page.addInitScript(() => {
    const w = window as unknown as { notes: string[]; Notification: unknown };
    w.notes = [];
    w.Notification = class { static permission = "granted"; onclick = null; constructor(title: string) { w.notes.push(title); } close() {} };
    Object.defineProperty(document, "hidden", { get: () => true });
  });
  const title = unique("Notify me");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { notes: string[] }).notes)).toContain(`Approve spec: ${title}`);
  await expect(page).toHaveTitle(/^\(\d+\) SDLCopilot$/);
  await expect(page.getByRole("button", { name: "Notify me", exact: true })).toHaveCount(0); // already allowed: nothing to ask
});

test("a half-answered question keeps its place, choices and Other text through redraws and tab switches", async ({ page }) => {
  const title = await askedTicket(page);
  await page.getByRole("radio", { name: "+" }).check();
  await expect(page.getByText("2 of 2 ·")).toBeVisible();
  await page.getByRole("checkbox", { name: "math.js" }).check();
  await page.getByLabel("Other answer for: Which files?").fill("foo");
  for (let i = 0; i < 3; i++) await redraw(page);
  const kept = async () => {
    await expect(page.getByText("2 of 2 ·")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "math.js" })).toBeChecked();
    await expect(page.getByLabel("Other answer for: Which files?")).toHaveValue("foo");
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  };
  await kept();
  await page.getByRole("tab", { name: "Debug" }).click();
  await page.getByRole("tab", { name: "Conversation" }).click();
  await kept();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText("1 of 2 ·")).toBeVisible();
  await expect(page.getByRole("radio", { name: "+" })).toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("2 of 2 ·")).toBeVisible();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.locator("#now-body")).toContainText("Operator: +");
  await expect(page.locator("#items")).toContainText("→ +");
  await expect(page.locator("#items")).toContainText("→ foo");
  await page.getByRole("tab", { name: "Conversation" }).click();
  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(page.locator("#now-body .request")).toContainText("touch built.txt");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
});

test("leaving the ticket forgets a half-answered question", async ({ page }) => {
  const title = await askedTicket(page);
  await page.getByRole("radio", { name: "+" }).check();
  await expect(page.getByText("2 of 2 ·")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#drawer")).toBeHidden();
  await card(page, title).locator(".row-title").click();
  await expect(page.getByText("1 of 2 ·")).toBeVisible();
  await expect(page.getByRole("radio", { name: "+" })).not.toBeChecked();
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.locator("#items")).toContainText("(no answer)");
});

test("a waiting plan keeps its feedback, edited check command and cursor through a redraw", async ({ page }) => {
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(unique("Plan kept"));
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByLabel("Spec first").uncheck();
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and build" })).toBeVisible();
  await page.getByLabel("Check command").fill("echo kept");
  await page.getByLabel("Plan feedback").fill("Looks good");
  await page.getByLabel("Plan feedback").evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(5, 5); });
  await redraw(page);
  await expect(page.getByLabel("Plan feedback")).toBeFocused();
  await expect(page.getByLabel("Plan feedback")).toHaveValue("Looks good");
  await expect(page.getByLabel("Check command")).toHaveValue("echo kept");
  await page.keyboard.type("X");
  await expect(page.getByLabel("Plan feedback")).toHaveValue("LooksX good");
  await page.locator("#d-menu summary").click();
  await page.locator("#d-cancel").click(); // so the checks never run
  await confirmCancel(page);
});

test("a ticket opens on the conversation, whatever tab was open before; it has no tool calls and Debug does", async ({ page }) => {
  const title = unique("Opens on Now");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts; it should add.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the spec");
  await expect(page.locator("#d-sub code")).toHaveCount(0); // no branch in the header
  await expect(page.getByLabel("Follow-up message")).toBeHidden(); // no reply box while the spec waits
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.getByRole("tab", { name: "Debug" })).toHaveAttribute("aria-selected", "true");
  await page.locator("#d-close").click();
  await card(page, title).click();
  await expect(page.getByRole("tab", { name: "Conversation" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#items .item.tool")).toHaveCount(0);
});

test("the long ticket: the decision is in view without scrolling; the conversation above folds the old spec and has no tool calls; Debug lists them", async ({ page }) => {
  await open(page, "Long ticket");
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the plan");
  await expect(page.getByRole("button", { name: "Approve and build" })).toBeInViewport();
  // The history above is announced, and the line jumps to its start.
  const earlier = page.getByRole("button", { name: /^↑ \d+ earlier messages?$/ });
  await expect(earlier).toBeInViewport();
  await earlier.click();
  await expect(page.locator("#items > *").first()).toBeInViewport();
  // Only the latest page of the conversation is drawn; the older pages come on asking.
  await expect(page.locator("#items")).not.toContainText("Step 0 of the plan.");
  await page.getByRole("button", { name: /^Show \d+ earlier of \d+$/ }).click();
  await expect(page.locator("#items")).toContainText("Step 0 of the plan.");
  await expect(page.getByRole("button", { name: /^Show \d+ earlier of \d+$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show 9 more" })).toBeVisible();
  await expect(page.locator("ol.criteria li:visible")).toHaveCount(5);
  await expect(page.getByLabel("Check command")).toHaveValue("npm test");
  await expect(page.locator(".plancheck-findings")).toContainText("The plan misses a test.");
  // The check found problems: sending them back is the main action, and approving is still there.
  await expect(page.getByRole("button", { name: "Send back with these findings" })).toHaveClass(/primary/);
  await expect(page.getByRole("button", { name: "Approve and build" })).not.toHaveClass(/primary/);
  await page.getByRole("button", { name: "Show 9 more" }).click();
  await expect(page.locator("ol.criteria li:visible")).toHaveCount(14);
  await expect(page.getByRole("button", { name: /Show \d+ more/ })).toHaveCount(0);
  await expect(page.locator("#items .old-doc")).toHaveCount(1);
  await expect(page.locator("#items .old-doc summary")).toHaveText("Spec v1 · sent back: Be shorter");
  await expect(page.locator("#items .item.tool")).toHaveCount(0);
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("calls"); // the tool calls are listed here, not in the conversation
  await expect(page.getByRole("tabpanel")).toContainText("lab/long"); // the branch left the header, it is here
});

test("spec review: whose turn, compact criteria with Show more, a bar that stays in view, no reply box", async ({ page }) => {
  const title = unique("Spec screen");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the spec");
  await expect(page.locator("#d-title")).toHaveText(title);
  await expect(page.locator("#d-sub")).toContainText("demo");
  await expect(page.locator("#now-body h3", { hasText: "Problem" })).toBeVisible();
  await expect(page.locator("ol.criteria li:visible")).toHaveCount(5);
  await expect(page.locator("ol.criteria li").first().locator("code")).toHaveText("AC1");
  await page.getByRole("button", { name: "Show 36 more" }).click();
  await expect(page.locator("ol.criteria li:visible")).toHaveCount(41);
  await page.locator("#chat").evaluate((e) => (e.scrollTop = e.scrollHeight)); // scrolled to the end, the bar is still there
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeInViewport();
  await expect(page.getByLabel("Spec feedback")).toBeInViewport();
  await expect(page.getByLabel("Follow-up message")).toBeHidden();
  await expect(page.getByLabel("Follow-up message")).toBeHidden();
});

test("plan review: the check command is editable and the approved one is kept", async ({ page }) => {
  const title = unique("Plan screen");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await page.getByRole("button", { name: "Approve and plan" }).click();
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the plan");
  await page.getByLabel("Check command").fill("echo plan-screen");
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
  await expect(page.locator("#items .item.plan")).toContainText("echo plan-screen");
});

test("checks failed: the command, the last 20 lines, the full output, one footer with the reply box, Retry and Cancel", async ({ page }) => {
  await open(page, "Seed checks failed");
  await expect(page.locator("#d-turn")).toContainText("Your turn: the checks failed");
  await expect(page.locator("#now-body")).toContainText("npm test");
  await expect(page.locator("#now-body")).toContainText("Exit 1");
  await expect(page.locator("#now-body .tail")).toContainText("output line 200");
  await expect(page.locator("#now-body .tail")).toContainText("output line 181");
  await expect(page.locator("#now-body .tail")).not.toContainText(/output line 180(?!\d)/);
  await page.getByText("Full output").click();
  await expect(page.locator("#now-body details pre")).toContainText(/output line 1(?!\d)/);
  await expect(page.getByLabel("Follow-up message")).toBeVisible();
  for (const name of ["Retry checks", "Cancel"]) await expect(page.locator("#now-bar").getByRole("button", { name, exact: true })).toBeVisible();
  // One place to reply: no Reply button that only moves the cursor to the box above it.
  await expect(page.getByRole("button", { name: "Reply", exact: true })).toHaveCount(0);
  await page.locator("#now-bar").getByRole("button", { name: "Retry checks", exact: true }).click();
  // The same command runs again, without an agent run: the ticket leaves Checks failed (the checks here pass).
  await expect(page.locator("#d-turn")).not.toContainText("the checks failed", { timeout: 20_000 });
});

test("PR open: the rows, decided, changes, cost; no spec and no raw diff", async ({ page }) => {
  await open(page, "Seed PR open");
  await expect(page.locator("#d-turn")).toContainText("Nothing for you: it merges when CI is green");
  await expect(page.locator("#d-sub")).toContainText("demo");
  const rows = page.locator(".pr-rows");
  await expect(rows).toContainText("Checks");
  await expect(rows).toContainText("passed");
  await expect(rows).toContainText("14 of 14 criteria met");
  await expect(rows).toContainText("test (ubuntu)");
  await expect(rows).toContainText("test (macos)");
  await expect(rows).toContainText("pending");
  await expect(rows).toContainText("read ");
  await expect(page.locator("#now-body")).toContainText("Kept the signature of add().");
  await expect(page.locator("#now-body h3", { hasText: "Changes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open on GitHub ↗" })).toHaveAttribute("href", "https://github.com/octo/demo/pull/9/files");
  await expect(page.locator("#now-body")).toContainText("$1.50 · 1 agent run");
  await expect(page.locator("#now-body")).not.toContainText("Acceptance criteria");
  await expect(page.locator("#now-body pre")).toHaveCount(0);
  await expect(page.getByLabel("Follow-up message")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask for a change" })).toHaveCount(0); // the reply box is the one place to ask
});

test("PR open: CI not read yet, and no CI at all", async ({ page }) => {
  await open(page, "Seed PR unread");
  await expect(page.locator(".pr-rows")).toContainText("not checked yet");
  await open(page, "Seed PR no CI");
  await expect(page.locator(".pr-rows")).toContainText("SDLCopilot won't merge");
  await expect(page.locator("#d-turn")).toContainText("merge it on GitHub");
});

test("hold the merge turns the PR into a draft; release hold marks it ready", async ({ page }) => {
  await open(page, "Seed PR open");
  await page.getByRole("button", { name: "Hold the merge" }).click();
  await expect(page.getByRole("button", { name: "Release hold" })).toBeVisible();
  await expect(page.locator("#d-turn")).toContainText("Nothing for you: held, it won't merge until you release it");
  expect(ghCalls()).toContainEqual(["pr", "ready", "https://github.com/octo/demo/pull/9", "--undo"]);
  await page.getByRole("button", { name: "Release hold" }).click();
  await expect(page.getByRole("button", { name: "Hold the merge" })).toBeVisible();
  expect(ghCalls()).toContainEqual(["pr", "ready", "https://github.com/octo/demo/pull/9"]);
});

test("PR needs you: the reason is at the top, with the reply box", async ({ page }) => {
  await open(page, "Seed PR stuck");
  await expect(page.locator("#d-turn")).toContainText("Your turn");
  await expect(page.locator("#now-body > .reason").first()).toContainText("CI still fails on the same commit");
  await expect(page.getByLabel("Follow-up message")).toBeVisible();
  await expect(page.locator(".pr-rows")).toContainText("failed");
});

test("running shows the current activity; queued says it waits for a slot; merged says so and has no menu or reply box", async ({ page }) => {
  await open(page, "Seed running");
  await expect(page.locator("#d-turn")).toContainText("Nothing for you");
  await expect(page.locator(".activity")).toHaveText("Bash: npm test");
  await expect(page.getByLabel("Follow-up message")).toBeHidden();
  await open(page, "Seed queued");
  await expect(page.locator("#now-body")).toContainText("Waiting for a free slot.");
  await open(page, "Seed merged");
  await expect(page.locator("#now-body")).toContainText("Merged.");
  await expect(page.locator("#now-body").getByRole("link", { name: "Pull request ↗" })).toBeVisible();
  await expect(page.locator("#now-body")).toContainText("$1.50");
  await expect(page.locator("#now-body").getByRole("button", { name: "Open diff" })).toHaveCount(0); // the working copy is gone
  await expect(page.locator("#d-menu")).toBeHidden();
  await expect(page.getByLabel("Follow-up message")).toBeHidden();
});

test("a renamed folder: its tab says the folder is gone, and Move tickets puts them under the folder it is now", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  const tabs = page.getByRole("group", { name: "Show tickets of" });
  await tabs.getByRole("button", { name: "old-name" }).click();
  const note = page.getByRole("note");
  await expect(note).toContainText("isn't there any more");
  await note.getByLabel("Its folder now").selectOption({ label: "local" });
  await note.getByRole("button", { name: "Move tickets" }).click();
  await expect(tabs.getByRole("button", { name: "old-name" })).toHaveCount(0);
  await expect(tabs.getByRole("button", { name: "local", pressed: true })).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("the Conversation tab is marked when it becomes your turn while you are on Debug", async ({ page }) => {
  const title = unique("Marker");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  await page.getByRole("tab", { name: "Debug" }).click();
  const token = fs.readFileSync(path.join(dir, "token"), "utf8");
  const headers = { "X-SDLCopilot-Token": token };
  const { tickets: list } = (await (await page.request.get("/api/tickets", { headers })).json()) as { tickets: { id: string; title: string }[] };
  const id = list.find((t) => t.title === title)!.id;
  await page.request.post(`/api/tickets/${id}/spec`, { headers, data: { approve: true, feedback: "" } });
  await expect(page.locator("#tab-now")).toHaveClass(/unseen/, { timeout: 20_000 });
  await expect(page.getByRole("tab", { name: "Debug" })).toHaveAttribute("aria-selected", "true"); // the tab stayed
  await page.getByRole("tab", { name: /^Conversation/ }).click();
  await expect(page.locator("#tab-now")).not.toHaveClass(/unseen/);
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the plan");
});

test("review failed: the criteria not met and the blocking findings; the reply box and Cancel", async ({ page }) => {
  await open(page, "Seed review failed");
  await expect(page.locator("#d-turn")).toContainText("Your turn: the review failed");
  await expect(page.locator(".criteria-open")).toContainText("AC2");
  await expect(page.locator(".criteria-open")).not.toContainText("AC1");
  await expect(page.locator("#now-body")).toContainText("Negatives not handled");
  await expect(page.getByLabel("Follow-up message")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reply", exact: true })).toHaveCount(0);
  await page.locator("#now-bar").getByRole("button", { name: "Cancel", exact: true }).click();
  await confirmCancel(page);
  await expect(page.getByRole("button", { name: /^\d+ stopped$/ })).toBeVisible();
  await showStopped(page);
  await expect(card(page, "Seed review failed")).toHaveClass(/stopped/);
});

test("a blocked plan: why comes first, there is no Approve, and Start from this branch is the main action; axe passes", async ({ page }) => {
  await open(page, "Seed plan blocked");
  await expect(page.locator("#d-turn")).toContainText("Your turn: unblock the plan");
  const blocked = page.locator("#now-body .blocked");
  await expect(blocked.getByRole("heading", { name: "Blocked: this plan can't be built as it is" })).toBeVisible();
  await expect(blocked).toContainText("it lives on claude/kotlin-dnd");
  await expect(blocked).toContainText("Starts from main");
  await expect(page.locator("#now-body h3", { hasText: /^Blocked$/ })).toHaveCount(0); // said once, not twice
  await expect(page.getByRole("button", { name: "Approve and build" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send back" })).toBeVisible();
  const move = blocked.getByRole("button", { name: "Start from this branch" });
  await expect(move).toHaveClass(/primary/);
  await move.click(); // no branch named: it asks for one at the box, and nothing is sent
  await expect(blocked.getByLabel("Branch to start from")).toHaveJSProperty("validationMessage", "Name the branch");
  expect((await new AxeBuilder({ page }).include("#drawer").analyze()).violations).toEqual([]);
});

test("a proposed split: why, the part this ticket keeps, the parts split out; Split is the main action; axe passes", async ({ page }) => {
  await open(page, "Seed split proposed");
  await expect(page.locator("#d-turn")).toContainText("Your turn: split the ticket, or keep it as one");
  const body = page.locator("#now-body");
  await expect(body.getByRole("heading", { name: "This ticket looks too big" })).toBeVisible();
  await expect(body).toContainText("24 acceptance criteria");
  await expect(body.locator(".split-part.kept h4")).toHaveText("Narration tool");
  await expect(body.getByRole("heading", { name: "Split out: 2 tickets" })).toBeVisible();
  await expect(body.locator(".split-part:not(.kept) h4")).toHaveText(["Bot --avoid-endings flag", "Store packing"]);
  await expect(body.locator(".split-part", { hasText: "After this ticket" }).locator("h4")).toHaveText(["Store packing"]);
  await expect(page.getByRole("button", { name: "Split into 3" })).toHaveClass(/primary/);
  await expect(page.getByRole("button", { name: "Keep as one" })).toBeVisible();
  await page.locator("#drawer").screenshot({ path: test.info().outputPath("split.png") });
  expect((await new AxeBuilder({ page }).include("#drawer").analyze()).violations).toEqual([]);
});

test("failed and interrupted say what happened, with the cost line and a reply box", async ({ page }) => {
  await open(page, "Seed failed");
  await expect(page.locator("#d-turn")).toContainText("it failed");
  await expect(page.locator("#now-body")).toContainText("Something broke in the build");
  await expect(page.locator("#now-body")).toContainText("$1.50");
  await expect(page.getByLabel("Follow-up message")).toBeVisible();
  await open(page, "Seed interrupted");
  await expect(page.locator("#now-body")).toContainText("Interrupted by a restart.");
});

test("ready to merge on GitHub: the changes, then Open pull request", async ({ page }) => {
  await open(page, "Seed ready to merge");
  await expect(page.locator("#d-turn")).toContainText("Your turn: open the pull request");
  await expect(page.locator("#now-body .changes")).toContainText("math.js");
  await expect(page.locator("#now-body")).not.toContainText("Acceptance criteria");
  await page.locator("#now-bar").getByRole("button", { name: "Open pull request" }).click();
  await expect(card(page, "Seed ready to merge")).toContainText("PR open", { timeout: 20_000 });
  expect(ghCalls().some((c) => c[0] === "pr" && c[1] === "create")).toBe(true);
});

test("ship failed: the error, then Retry pull request", async ({ page }) => {
  await open(page, "Seed ship failed");
  await expect(page.locator("#d-turn")).toContainText("Your turn: shipping failed");
  await expect(page.locator("#now-body .reason")).toContainText("push rejected");
  await expect(page.locator("#now-body .changes")).toContainText("math.js");
  await page.locator("#now-bar").getByRole("button", { name: "Retry pull request" }).click();
  await expect(card(page, "Seed ship failed")).toContainText("PR open", { timeout: 20_000 });
});

test("ready to merge in a repo without GitHub: Merge into the base branch asks first", async ({ page }) => {
  await open(page, "Seed ready local");
  await expect(page.locator("#d-turn")).toContainText("Your turn: merge it");
  const dialogs: string[] = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.dismiss()));
  // It asks in the page, not in a confirm(): what the merge changes, then Merge or Not yet.
  const ask = page.getByRole("alertdialog", { name: "Merge into main?" });
  await page.locator("#now-bar").getByRole("button", { name: "Merge into main" }).click();
  await expect(ask).toContainText("it changes your checkout");
  await ask.getByRole("button", { name: "Not yet" }).click(); // no: nothing changes
  await expect(ask).toHaveCount(0);
  await expect(page.locator("#board .chip", { hasText: "Seed ready local" })).toHaveCount(0); // still waiting for you
  await page.locator("#now-bar").getByRole("button", { name: "Merge into main" }).click();
  await ask.getByRole("button", { name: "Merge", exact: true }).click();
  expect(dialogs).toEqual([]);
  await expect(page.locator("#board .chip", { hasText: "Seed ready local" })).toBeVisible({ timeout: 20_000 }); // merged: done
});

test("an instruction proposal: Approve, Send back and Reject on Now, Send back needs feedback; the retro shows on its source's Debug tab", async ({ page }) => {
  await open(page, "Seed proposal");
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the instruction proposal");
  await expect(page.locator("#now-body")).toContainText("Build test paths with path.join.");
  const bar = page.locator("#now-bar");
  for (const name of ["Approve", "Send back", "Reject"]) await expect(bar.getByRole("button", { name, exact: true })).toBeVisible();
  await bar.getByRole("button", { name: "Send back" }).click();
  expect(await bar.getByLabel("Proposal feedback").evaluate((e: HTMLTextAreaElement) => e.validationMessage), "nothing sent without feedback").toBe("Say what to change");
  await expect(page.locator("#d-turn")).toContainText("Your turn: approve the instruction proposal");
  await bar.getByRole("button", { name: "Reject" }).click();
  await expect(page.locator("#d-turn")).not.toContainText("Your turn: approve the instruction proposal", { timeout: 20_000 });

  await open(page, "Seed retro");
  await page.getByRole("tab", { name: "Debug" }).click();
  const retroCard = page.locator("#debug .card", { has: page.locator("h3", { hasText: /^Retro$/ }) });
  await expect(retroCard).toContainText("One rule: build test paths with path.join.");
  await expect(retroCard).toContainText("1 proposed · 2 friction signals");
});

test("a tool request is denied on Now, and the build goes on", async ({ page }) => {
  const title = unique("Deny and decline");
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("[asks] add() subtracts.");
  await dialog.getByLabel("Spec first").uncheck();
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(page.locator("#now-body .request")).toContainText("touch built.txt");
  await expect(page.locator("#now-body .request .reason")).toHaveText("Why: Mark the build as done for the check.");
  await page.getByRole("button", { name: "Deny", exact: true }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 }); // the build asks nothing else
  await expect(page.locator("#items .request").first()).toContainText("denied");
  await expect(page.locator("#items .request")).toHaveCount(1);
});

test("a reply being typed keeps focus and cursor through a redraw that changes the screen", async ({ page }) => {
  await open(page, "Seed checks failed");
  const reply = page.getByLabel("Follow-up message");
  await reply.fill("hello world");
  await reply.evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(5, 5); });
  await redraw(page);
  await expect(reply).toBeFocused();
  await page.keyboard.type("X");
  await expect(reply).toHaveValue("helloX world");
});

test("settings: sections, search, a save, a refused value shown in place, and back to the default; axe passes", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("link", { name: "Settings" }).click();
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  await nav.getByRole("tab", { name: /Issues/ }).click();
  const box = page.getByLabel("Look for ready issues every");
  await box.fill("0");
  await box.press("Enter");
  await expect(page.getByRole("alert")).toContainText("ISSUE_POLL_MIN must be a positive number of minutes");
  await expect(box).toHaveValue("0"); // kept, to fix
  await box.fill("7");
  await box.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(page.locator(".setting", { hasText: "ISSUE_POLL_MIN" }).locator(".pill")).toHaveText("Saved");
  await expect(nav.getByRole("tab", { name: /Issues/ })).toContainText("1");
  // Search finds it from another section; the axe scan runs on what's shown.
  await nav.getByRole("tab", { name: /General/ }).click();
  await page.getByRole("searchbox", { name: "Search settings" }).fill("ready issues");
  await expect(page.locator(".setting")).toHaveCount(2); // the switch and the minutes
  const violations = (await new AxeBuilder({ page }).include("#settings").withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => `${n.target.join(" ")} ${n.any.map((c) => c.message).join(" ")}`).join(", ")})`);
  expect(violations).toEqual([]);
  await page.getByRole("button", { name: "Use default" }).click();
  await expect(page.locator(".setting", { hasText: "ISSUE_POLL_MIN" })).toContainText("Default");
});

test("Claude Code: running sessions by what they need, each with its step; steps open on click; idle folded; SDK sessions hidden; axe passes", async ({ page }) => {
  // serve.ts points CLAUDE_CONFIG_DIR here; this test's own pid is a live process.
  const claude = path.join(dir, "claude");
  const plan = (id: string, input: object) => JSON.stringify({ message: { content: [{ type: "tool_use", id, name: "mcp__ccd_turn__update_plan", input }] } }) + "\n";
  const items = (...s: [string, string][]) => ({ items: s.map(([content, status]) => ({ content, status })) });
  const add = (n: number, s: object, transcript = "") => {
    fs.mkdirSync(path.join(claude, "sessions"), { recursive: true });
    fs.mkdirSync(path.join(claude, "projects", "-p"), { recursive: true });
    fs.writeFileSync(path.join(claude, "sessions", `${n}.json`), JSON.stringify({ pid: process.pid, statusUpdatedAt: Date.now() - 5 * 60_000, entrypoint: "claude-desktop", ...s }));
    if (transcript) fs.writeFileSync(path.join(claude, "projects", "-p", `${(s as { sessionId: string }).sessionId}.jsonl`), transcript);
  };
  add(1, { sessionId: "w", name: "Release notes", cwd: "/u/the-stack", status: "waiting" }, plan("a", items(["Draft notes", "completed"], ["Ask which PRs", "in_progress"], ["Publish", "pending"])));
  add(2, { sessionId: "b", name: "Orchestrator", cwd: "/u/re-roll/.claude/worktrees/x", status: "busy" }, plan("b", items(["Set up", "in_progress"], ["Run slice", "pending"])) + plan("c", { advance: true }));
  add(3, { sessionId: "i", name: "Dashboard", cwd: "/u/scratch", status: "idle" });
  add(4, { sessionId: "s", name: "A ticket's agent", cwd: "/data/wt", status: "busy", entrypoint: "sdk-ts" });
  try {
    await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
    const cc = page.getByRole("region", { name: "Claude Code" });
    await expect(cc.locator("h2")).toContainText("Claude Code3");
    await expect(cc).toContainText("1 hidden: started through the Agent SDK");
    await expect(cc).not.toContainText("A ticket's agent");
    // After the live tickets, before the week's finished ones.
    const order = await page.locator("#board > section").evaluateAll((ss) => ss.map((s) => s.getAttribute("aria-label")));
    expect(order.indexOf("Claude Code")).toBeLessThan(order.indexOf("Done this week"));
    expect(order.indexOf("Claude Code")).toBeGreaterThan(order.indexOf("Needs you"));
    const group = (name: string) => cc.locator(".group", { has: page.locator("h3", { hasText: name }) });
    await expect(group("Needs you")).toContainText("Release notes");
    await expect(group("Needs you")).toContainText("the-stack");
    await expect(group("Needs you")).toContainText("Step 2 of 3 · Ask which PRs");
    await expect(group("Working")).toContainText("re-roll");
    await expect(group("Working")).toContainText("Step 2 of 2 · Run slice");
    await expect(group("Working").getByRole("list", { name: "1 of 2 steps done" })).toBeVisible();
    // A row's steps open under it, and close again.
    const title = cc.getByRole("button", { name: "Release notes" });
    await expect(title).toHaveAttribute("aria-expanded", "false");
    await title.click();
    await expect(cc.locator(".cc-steps li")).toHaveText(["Draft notes", "Ask which PRs", "Publish"]);
    await expect(cc.locator(".cc-steps li.in_progress")).toHaveText("Ask which PRs");
    // Idle is one line until opened; a session with no task list says so.
    const idle = cc.getByRole("button", { name: "1 idle" });
    await expect(idle).toHaveAttribute("aria-expanded", "false");
    await expect(cc).not.toContainText("Dashboard");
    await idle.click();
    await expect(group("idle")).toContainText(/Dashboard\s*scratch\s*No task list/);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      const axe = await new AxeBuilder({ page }).include(".claude-code").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    }
  } finally {
    fs.rmSync(claude, { recursive: true, force: true });
  }
});

// Audit batch 5 (2026-12-23): a stopped ticket you can act on, and errors in the page.
test("proof: a failed or interrupted ticket is your turn, under Something failed", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  const failed = page.getByRole("region", { name: "Needs you" }).locator(".group", { has: page.locator("h3", { hasText: "Something failed" }) });
  expect.soft(await failed.textContent()).toContain("Seed failed");
  expect.soft(await failed.textContent()).toContain("Seed interrupted");
  for (const t of ["Seed failed", "Seed interrupted"]) {
    await open(page, t);
    expect.soft(await page.locator("#d-turn").textContent(), `${t}: whose turn`).toMatch(/^Your turn/);
    await expect(page.locator("#d-turn")).toHaveClass(/tone-danger/); // in red
    // Retry is the main action, and says what it does: it resumes from where it stopped.
    await expect(page.locator("#now-bar").getByRole("button", { name: "Retry" })).toHaveClass(/primary/);
    await expect(page.locator("#d-turn")).toContainText("Retry goes on from where it stopped");
    await page.locator("#d-close").click();
  }
  // Under Something failed, not under the stopped chips.
  await expect(failed.locator(".row", { hasText: "Seed failed" }).getByRole("button", { name: "See what failed" })).toBeVisible();
  await expect(page.locator("#board .chip", { hasText: /^Seed (failed|interrupted)/ })).toHaveCount(0);
});

test("Retry on an interrupted ticket resumes its session from where it stopped", async ({ page }) => {
  await open(page, "Seed interrupted");
  const [req] = await Promise.all([
    page.waitForRequest((r) => /\/api\/tickets\/[^/]+\/messages$/.test(r.url()) && r.method() === "POST"),
    page.locator("#now-bar").getByRole("button", { name: "Retry" }).click(),
  ]);
  expect(req.postDataJSON().prompt).toBe("Carry on from where you stopped.");
  await expect(page.locator("#d-turn")).not.toContainText("Your turn: a restart stopped the run", { timeout: 20_000 });
});

test("Cancel asks first in the page, Keep keeps it; a cancelled ticket shows Resume", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.dismiss()));
  await open(page, "Seed failed");
  await page.locator("#d-menu summary").click();
  await page.locator("#d-cancel").click();
  const box = page.getByRole("alertdialog", { name: "Cancel this ticket?" });
  await expect(box).toContainText("Resume, or a reply, starts it again from where it stopped");
  await expect(box.getByRole("button", { name: "Keep it" })).toBeFocused();
  await box.getByRole("button", { name: "Keep it" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.locator("#d-turn")).not.toContainText("cancelled");
  await page.locator("#d-menu summary").click();
  await page.locator("#d-cancel").click();
  await confirmCancel(page);
  await expect(page.locator("#d-turn")).toContainText("you cancelled it");
  await expect(page.locator("#now-bar").getByRole("button", { name: "Resume" })).toBeVisible();
  expect(dialogs).toEqual([]);
});

test("proof: a failed action says so in the page, not in an alert()", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => (dialogs.push(`${d.type()}: ${d.message()}`), d.dismiss()));
  await open(page, "Seed failed");
  await page.route(/\/api\/tickets\/[^/]+\/messages/, (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "PROOF: the lab refused" }) }));
  await page.getByLabel("Follow-up message").fill("try again");
  await page.getByLabel("Follow-up message").press("Enter");
  // Under the reply box it was sent from, read out as an alert.
  await expect(page.locator("#followup + .inline-note")).toHaveText("PROOF: the lab refused");
  await expect(page.locator("#followup + .inline-note")).toHaveAttribute("role", "alert");
  expect(dialogs).toEqual([]);
  // Trying again takes the old message away.
  await page.unroute(/\/api\/tickets\/[^/]+\/messages/);
  await page.route(/\/api\/tickets\/[^/]+\/messages/, (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "PROOF: second" }) }));
  await page.getByLabel("Follow-up message").fill("again");
  await page.getByLabel("Follow-up message").press("Enter");
  await expect(page.locator(".inline-note")).toHaveText(["PROOF: second"]);
});

test("the plan gate says what Approve and build does, up to the merge; a running step says how long; no step name is cut off", async ({ page }) => {
  await open(page, "Long ticket");
  const next = page.locator("#now-bar .what-next");
  await expect(next).toContainText("What happens next: Approve and build");
  await expect(next).toContainText(/merges by itself once CI is green|waits for you to merge it/);
  const clipped = await page.locator("#d-steps li").evaluateAll((ls) => ls.filter((l) => l.scrollWidth > l.clientWidth).map((l) => l.textContent));
  expect(clipped).toEqual([]);
  await page.locator("#d-close").click();
  await open(page, "Seed running");
  await expect(page.locator("#d-turn")).toContainText(/running for \d+ (min|h|d)|started just now/);
});

test("the issue picker shows what blocks an issue", async ({ page }) => {
  const issue = (number: number, title: string, blockedBy: string[]) => ({ number, title, url: `https://github.com/octo/demo/issues/${number}`, author: { login: "ana" }, labels: [], createdAt: "2026-01-01T00:00:00Z", blockedBy });
  await page.route("**/api/issues?repo=*", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ github: "octo/demo", issues: [issue(5, "Fix: add() subtracts", []), issue(6, "Docs: explain mul()", ["octo/demo#5"])] }) }));
  const dialog = await openDialog(page, dir);
  await dialog.getByRole("button", { name: "Start from an issue" }).click();
  const six = dialog.locator(".issue-option", { hasText: "#6 Docs: explain mul()" });
  await expect(six).toContainText("blocked by #5");
  await expect(six.getByRole("link", { name: "#5" })).toHaveAttribute("href", "https://github.com/octo/demo/issues/5");
  await expect(dialog.locator(".issue-option", { hasText: "#5 Fix: add() subtracts" }).locator(".blocked-by")).toHaveCount(0);
  await six.getByRole("button", { name: "#6 Docs: explain mul()" }).click();
  await expect(dialog.getByText("From #6")).toBeVisible();
});

/** A ticket from issue n, made through the API (the page's own client), its spec approved in the drawer. */
async function issueTicket(page: Page, title: string, issue: string) {
  await home(page);
  await page.evaluate(([repo, t, n]) => import("/js/core/dom.js" as string).then((m) => m.api("POST", "/api/tickets", { repo, title: t, prompt: "Document it.", issue: n })), [path.join(dir, "repos", "demo"), title, issue]);
  await open(page, title);
  await page.getByRole("button", { name: "Approve and plan" }).click();
}

test("a ticket from a blocked issue waits on the board and its Now screen; Cancel asks first", async ({ page }) => {
  const title = unique("Explain div()");
  await issueTicket(page, title, "7");
  await expect(page.locator("#d-turn")).toContainText("Nothing for you: waiting for #5 to merge");
  await expect(page.locator("#now-body").getByRole("heading", { name: "Waiting for" })).toBeVisible();
  await expect(page.locator("#now-body").getByRole("link", { name: "#5" })).toHaveAttribute("href", "https://github.com/octo/demo/issues/5");
  await page.locator("#d-close").click();
  const working = page.getByRole("region", { name: "Working on it" });
  await expect(working).toContainText(title);
  await expect(card(page, title)).toContainText("Waiting for #5 to merge");
  await expect(card(page, title).getByRole("link", { name: "#5" })).toBeVisible();
  await open(page, title);
  await page.locator("#d-menu summary").click();
  await page.locator("#d-cancel").click();
  await expect(page.getByRole("alertdialog", { name: "Cancel this ticket?" })).toContainText("Nothing is running");
  await confirmCancel(page);
  await showStopped(page);
  await expect(card(page, title)).toHaveClass(/stopped/);
});

test("blockers that can't be read: the plan starts and the Now screen says so", async ({ page }) => {
  const title = unique("Explain sub()");
  await issueTicket(page, title, "8");
  await expect(page.locator("#drawer-head")).toContainText("Couldn't read the blockers of octo/demo#8");
  await expect(page.getByRole("button", { name: "Approve and build" })).toBeVisible({ timeout: 20_000 });
});
