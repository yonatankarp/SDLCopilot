import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

// The page steps the e2e, screenshot and demo specs share. `dir` is the server's folder (its token).

/** The board signed in, then the New ticket dialog on the demo repo. */
export async function openDialog(page: Page, dir: string) {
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

export const card = (page: Page, title: string) => page.locator("#board .row, #board .chip", { hasText: title });

/** Nothing of the machine may show: no home folder, no token link, no user name in a path. */
export async function noPrivate(page: Page) {
  const body = page.locator("body");
  await expect(body).not.toContainText(os.homedir());
  await expect(body).not.toContainText("#token=");
  await expect(body).not.toContainText(`${os.userInfo().username}/`);
}

/** A Blank-form ticket made in the open dialog. */
export async function blankTicket(dialog: Locator, title: string, intent: string, { specFirst = true, autoApprove = false } = {}) {
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill(intent);
  await dialog.getByLabel("Spec first").setChecked(specFirst);
  await dialog.getByLabel("Auto-approve").setChecked(autoApprove);
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden();
}
