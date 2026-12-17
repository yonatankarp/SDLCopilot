import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

// The README's screenshots, from demo data (test/e2e/serve.ts: a fake agent, a demo repo). npm run screenshots.
const dirs = { readme: path.join(os.tmpdir(), "sdlcopilot-screenshots"), now: path.join(os.tmpdir(), "sdlcopilot-screenshots-now") }; // playwright.screenshots.config.ts
let dir = dirs.readme;
const out = (n: string) => path.join(process.cwd(), "docs/images", n);

async function openDialog(page: Page) {
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/intent-forms")),
    page.waitForResponse((r) => r.url().includes("/api/issues?")),
    dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "demo" }),
  ]);
  return dialog;
}

// Nothing of the machine may show: no home folder, no token link.
async function noPrivate(page: Page) {
  const body = page.locator("body");
  await expect(body).not.toContainText(os.homedir());
  await expect(body).not.toContainText("#token=");
}

const card = (page: Page, title: string) => page.locator("#board .row, #board .chip", { hasText: title });

async function blankTicket(page: Page, dialog: Locator, title: string, intent: string, specFirst = true) {
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill(intent);
  await dialog.getByLabel("Spec first").setChecked(specFirst);
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden();
}

test("README screenshots", async ({ page }) => {
  dir = dirs.readme;
  test.setTimeout(120_000);
  fs.mkdirSync(path.dirname(out("x")), { recursive: true });

  // A ticket that goes all the way to an open PR.
  await blankTicket(page, await openDialog(page), "Fix add() subtracting", "add(2, 3) returns -1; it should return 5.");
  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(card(page, "Fix add() subtracting")).toContainText("PR open", { timeout: 20_000 });

  // One at spec review.
  await blankTicket(page, await openDialog(page), "Validate add() arguments", "Throw a TypeError when an argument is not a number.");
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();

  // One that waits for you on a command.
  await blankTicket(page, await openDialog(page), "Add a sub() helper", "Export sub(a, b) next to add(). [asks]", false);
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(page.locator("#now-body .request")).toBeVisible({ timeout: 20_000 });

  // The board.
  await page.locator("#d-close").click();
  await expect(page.locator("#drawer")).toBeHidden();
  await noPrivate(page);
  await page.screenshot({ path: out("board.png") });

  // The new-ticket dialog.
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Feature" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Paginate the users endpoint");
  await noPrivate(page);
  await dialog.screenshot({ path: out("new-ticket.png") });
  await page.keyboard.press("Escape");

  // A spec waiting for approval.
  await card(page, "Validate add() arguments").click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  await noPrivate(page);
  await page.screenshot({ path: out("approval.png") });

  // A reviewed ticket's changes and its pull request.
  await card(page, "Fix add() subtracting").click();
  await expect(page.locator("#now-body")).toContainText("math.js");
  await noPrivate(page);
  await page.screenshot({ path: out("review-ship.png") });
});

// Each Now screen, from a ticket in that state (the "now" server seeds one each), and the long ticket.
test("Now screens", async ({ page }) => {
  dir = dirs.now;
  await page.goto(`/#token=${fs.readFileSync(path.join(dir, "token"), "utf8")}`);
  const shots: [string, string, string][] = [
    ["Seed PR open", "pr-open", "#now-body .pr-rows"],
    ["Seed PR stuck", "pr-needs-you", "#now-body .reason"],
    ["Seed checks failed", "checks-failed", "#now-body .tail"],
    ["Seed running", "running", "#now-body .activity"],
    ["Seed queued", "queued", "#now-body"],
    ["Seed review failed", "review-failed", "#now-body .criteria-open"],
    ["Seed ready to merge", "ready-to-merge", "#now-body .changes"],
    ["Seed ship failed", "ship-failed", "#now-body .reason"],
    ["Seed failed", "failed", "#now-body"],
    ["Seed merged", "merged", "#now-body"],
    ["Long ticket", "long-ticket", "#now-bar"],
  ];
  // Stopped and finished tickets are chips that show on request.
  const stopped = page.getByRole("button", { name: /^\d+ stopped$/ });
  if ((await stopped.count()) && (await stopped.getAttribute("aria-expanded")) === "false") await stopped.click();
  const all = page.getByRole("button", { name: "Show all" });
  if (await all.count()) await all.click();
  for (const [title, name, ready] of shots) {
    const c = card(page, title).first();
    const t = c.locator(".row-title");
    await ((await t.count()) ? t : c).click();
    await expect(page.locator(ready).first()).toBeVisible();
    await noPrivate(page);
    await page.screenshot({ path: out(`now-${name}.png`) });
  }
  await page.locator("#chat").evaluate((e) => (e.scrollTop = 0)); // the conversation above the decision
  await noPrivate(page);
  await page.screenshot({ path: out("now-long-ticket-history.png") });

  // The screens only a live ticket reaches: the spec, a tool request, a question.
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Now screens live");
  await dialog.getByLabel("Intent").fill("[asks] add() subtracts.");
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  // The spec asks first (the build asks nothing).
  await expect(page.locator("#now-body")).toContainText("Which operator?");
  await noPrivate(page);
  await page.screenshot({ path: out("now-question.png") });
  await page.getByRole("radio", { name: "+" }).check();
  await page.getByRole("checkbox", { name: "math.js" }).check();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.getByRole("button", { name: "Approve and plan" })).toBeVisible();
  await noPrivate(page);
  await page.screenshot({ path: out("now-spec-review.png") });
  await page.getByRole("button", { name: "Approve and plan" }).click();
  await page.getByRole("button", { name: "Approve and build" }).click();
  await expect(page.locator("#now-body .request")).toBeVisible({ timeout: 20_000 });
  await noPrivate(page);
  await page.screenshot({ path: out("now-tool-approval.png") });
});
