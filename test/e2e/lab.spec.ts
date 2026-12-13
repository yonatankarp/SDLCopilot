import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// The core loop through the real page: a ticket made in the dialog goes spec → plan → build → review → PR.
const dir = path.join(os.tmpdir(), "sdlcopilot-e2e-lab"); // playwright.config.ts
const ghCalls = (): string[][] => fs.readFileSync(path.join(dir, "gh-calls.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

async function openDialog(page: Page) {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  // The repo's forms and issues load after it's picked; a form clicked before would be replaced.
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/intent-forms")),
    page.waitForResponse((r) => r.url().includes("/api/issues?")),
    dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "demo" }),
  ]);
  return dialog;
}

const card = (page: Page, title: string) => page.locator("#board .row, #board .chip", { hasText: title });
// The tests share one board: a title of its own per run finds this run's card.
const unique = (title: string) => `${title} ${Math.random().toString(36).slice(2, 7)}`;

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

test("the page is titled SDLCopilot", async ({ page }) => {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await expect(page).toHaveTitle(/^(\(\d+\) )?SDLCopilot$/); // the count of tickets waiting for you comes first
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SDLCopilot");
});

test("Blank, spec first: approve the spec and the plan, the ticket ends as an open PR; its change, its record, a follow-up", async ({ page }) => {
  const title = unique("Fix add from Blank");
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts; it should add.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden(); // created: the dialog closes and the drawer opens on the ticket
  // The repo has a package-lock.json: its dependencies are installed into the worktree before the agent starts.
  await expect(page.locator(".item.setup").last()).toHaveText("Installed dependencies: npm ci --ignore-scripts --no-audit --no-fund");

  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
  await expect(page.getByRole("region", { name: "On GitHub" })).toContainText(title);
  await expect(page.locator("#board > section > h2").first()).toHaveText(/^Needs you/);
  await expect(page.locator(".lane, .board-head, .steps")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pull request ↗" })).toHaveAttribute("href", "https://github.com/octo/demo/pull/1");

  // The change, loaded when opened; the Debug tab's record of the runs.
  await page.getByText("Changes", { exact: true }).click();
  await expect(page.locator("#d-diff pre")).toContainText("+export const add = (a, b) => a + b;");
  await page.getByRole("tab", { name: "Debug" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("build");
  await page.getByRole("tab", { name: "Conversation" }).click();

  // A follow-up resumes the session; its commits go to the same pull request.
  await page.getByLabel("Follow-up message").fill("[also] add sub() too.");
  await page.getByLabel("Follow-up message").press("Enter"); // Enter sends
  await expect(page.locator("#items")).toContainText("Pushed the new commits to the pull request.", { timeout: 20_000 });
});

test("Request changes on the spec: the feedback goes back, and the revised spec comes up for approval", async ({ page }) => {
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();

  // After a long spec, the feedback box is in view next to the buttons, without scrolling.
  await expect(page.getByLabel("Spec feedback")).toBeInViewport();
  // Sent back with no reason: the box asks for one, and nothing goes to the server.
  page.on("dialog", (d) => { throw new Error(`Unexpected alert: ${d.message()}`); });
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(page.getByLabel("Spec feedback")).toBeFocused();
  expect(await page.getByLabel("Spec feedback").evaluate((t: HTMLTextAreaElement) => t.validationMessage)).toBe("Say what to change");

  await page.getByLabel("Spec feedback").fill("Shorter, please");
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(page.locator(".item.spec.decision")).toContainText("add() subtracts (revised).");
  await expect(page.getByRole("button", { name: "Approve and plan" })).toHaveCount(1); // only the revision waits
});

test("the agent's requests: approve a command, answer a question, and the build goes on", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  const title = unique("Fix add, asking first");
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("[asks] add() subtracts.");
  await dialog.getByLabel("Spec first").uncheck();
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();

  await expect(page.locator(".item.request.decision")).toContainText("touch built.txt");
  // What waits for you is the conversation's last card, scrolled into view as it comes (the short window makes it overflow).
  await expect(page.locator("#items > .item").last()).toHaveClass(/request decision|decision request|request.*decision/);
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.locator("#items > .item").last()).toContainText("Which operator?"); // the question comes next, last
  await expect(page.getByRole("radio", { name: "+" })).toBeInViewport();
  // One question at a time: picking a single choice moves on to the next one.
  await expect(page.getByText("1 of 2 ·")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "math.js" })).toBeHidden();
  await page.getByRole("radio", { name: "+" }).check();
  await expect(page.getByText("2 of 2 ·")).toBeVisible();
  await page.getByRole("checkbox", { name: "math.js" }).check(); // multi-select: checkboxes, more than one
  await page.getByRole("checkbox", { name: "README.md" }).check();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.locator("#items")).toContainText("→ +");
  await expect(page.locator("#items")).toContainText("→ math.js, README.md");
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
});

test("Cancel on a ticket waiting for you closes it", async ({ page }) => {
  const title = unique("Cancel me");
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();

  // The ticket waits in "Needs you", with what is waiting; its button opens it with the decision in view.
  const needs = page.getByRole("region", { name: "Needs you" });
  await expect(needs).toContainText(title);
  await expect(card(page, title)).toContainText(/waiting (just now|\d+ min)/);
  await card(page, title).getByRole("button", { name: "Review spec" }).click();
  await expect(page.locator("#items .decision").last()).toBeInViewport();

  // The repo filter keeps its choice across a reload.
  await page.getByRole("button", { name: "demo", exact: true }).click();
  await expect(page.getByRole("button", { name: "demo", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "demo", exact: true })).toHaveAttribute("aria-pressed", "true");
  await card(page, title).locator(".row-title").click(); // the reload closed the drawer

  await page.getByRole("button", { name: "Cancel run" }).click();
  await page.getByRole("button", { name: /^\d+ stopped$/ }).click(); // stopped tickets show as chips on request
  await expect(card(page, title)).toHaveClass(/stopped/);
  await expect(page.getByRole("button", { name: "Approve and plan" })).toHaveCount(0);
});

test("keyboard only: Enter on a row's title opens the ticket; its button, with Space, brings the decision into view", async ({ page }) => {
  const title = unique("Keys only");
  const dialog = await openDialog(page);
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

  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#drawer")).toBeHidden();
  await row.locator(".row-title").focus();
  await page.keyboard.press("Tab"); // the next stop in the row is its button
  await expect(row.getByRole("button", { name: "Review spec" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("#drawer")).toBeVisible();
  await expect(page.locator("#items .decision").last()).toBeInViewport();

  await page.getByRole("button", { name: "Cancel run" }).click(); // leave the board as it was found
});

test("accessibility: the board, the dialog and the drawer pass axe's WCAG A/AA rules", async ({ page }) => {
  const scan = async (include: string) => (await new AxeBuilder({ page }).include(include).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  const dialog = await openDialog(page);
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
});

test("Bug form without the spec: the answers are the request, and it goes straight to the plan", async ({ page }) => {
  const title = unique("Fix add from the Bug form");
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Bug" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("What happens").fill("add(2, 3) returns -1.");
  await dialog.getByLabel("What should happen").fill("add(2, 3) returns 5.");
  await dialog.getByLabel("Spec first").uncheck();
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.locator("#drawer")).toContainText("What happens");
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, title)).toContainText("PR open", { timeout: 20_000 });
});

test("from an issue: the Bug form is filled, the issue hears about it and gets the step's label", async ({ page }) => {
  const dialog = await openDialog(page);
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

test("the dialog asks only what it needs", async ({ page }) => {
  const dialog = await openDialog(page);
  await expect(dialog.getByLabel("GitHub repository to add")).toBeHidden();
  await expect(dialog.getByRole("group", { name: "Open issues" })).toBeHidden();
  const link = dialog.getByRole("button", { name: "Start from an issue" });
  await expect(link).toBeVisible();
  await expect(dialog.locator("#models")).not.toHaveAttribute("open", "");
  await expect(dialog.locator("#models summary")).toHaveText("More");
  const y = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!.y;
  const ys = [await y(dialog.getByLabel("Repository", { exact: true })), await y(link), await y(dialog.getByRole("button", { name: "Blank" })), await y(dialog.getByLabel("Title")), await y(dialog.getByRole("button", { name: "Create ticket" }))];
  expect([...ys].sort((a, b) => a - b)).toEqual(ys);
});

test("Add a repo…: Cancel and Esc go back to the repo you had; a failed add keeps what you typed", async ({ page }) => {
  const dialog = await openDialog(page);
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
  const dialog = await openDialog(page);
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
    const dialog = await openDialog(page);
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
    const dialog = await openDialog(page);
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
    const dialog = await openDialog(page);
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
    const dialog = await openDialog(page);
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
    const dialog = await openDialog(page);
    await pickFive(dialog);
    await dialog.getByRole("button", { name: "Feature" }).click();
    await release();
    expect(alerts).toEqual([]);
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Feature" })).toHaveAttribute("aria-pressed", "true");
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("the current pick failing unlinks and says why", async ({ page }) => {
    const release = await holdIssue(page, 5, { fail: true });
    const dialog = await openDialog(page);
    await pickFive(dialog);
    const alert = page.waitForEvent("dialog");
    await release();
    const d = await alert;
    expect(d.message()).toBe("GitHub is down");
    await d.dismiss();
    await expect(dialog.getByRole("button", { name: "Start from an issue" })).toBeVisible();
    await expect(dialog.getByText("From #5")).toBeHidden();
    await expect(issueInput(dialog)).toHaveValue("");
  });

  test("closing the dialog meanwhile keeps the pick", async ({ page }) => {
    const release = await holdIssue(page, 5);
    const dialog = await openDialog(page);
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
  const dialog = await openDialog(page);
  await dialog.getByText("More", { exact: true }).click();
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
  const again = await openDialog(page);
  await expect(again.locator("#models")).not.toHaveAttribute("open", "");
  await expect(again.locator("#models summary")).toHaveText("More");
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
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill("add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { notes: string[] }).notes)).toContain(`Approve spec: ${title}`);
  await expect(page).toHaveTitle(/^\(\d+\) SDLCopilot$/);
  await expect(page.getByRole("button", { name: "Notify me", exact: true })).toHaveCount(0); // already allowed: nothing to ask
});
