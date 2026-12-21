import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

// The README's demo video, from the fake agent and fake gh (test/e2e/serve.ts with E2E_DEMO=1). npm run demo.
// It records the marks of every idle wait, so test/e2e/record-demo.ts can speed those up.
const dir = path.join(os.tmpdir(), "sdlcopilot-demo");
const outDir = path.join(os.tmpdir(), "sdlcopilot-demo-out");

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

// Nothing of the machine may show: no home folder, no token link, no user name in a path.
async function noPrivate(page: Page) {
  const body = page.locator("body");
  await expect(body).not.toContainText(os.homedir());
  await expect(body).not.toContainText("#token=");
  await expect(body).not.toContainText(`${os.userInfo().username}/`);
}

const card = (page: Page, title: string) => page.locator("#board .row, #board .chip", { hasText: title });

async function blankTicket(page: Page, dialog: Locator, title: string, intent: string) {
  await dialog.getByRole("button", { name: "Blank" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Intent").fill(intent);
  await dialog.getByLabel("Spec first").setChecked(false);
  await dialog.getByLabel("Auto-approve").setChecked(true);
  await dialog.getByRole("button", { name: "Create ticket" }).click();
  await expect(dialog).toBeHidden();
}

test("demo walkthrough", async ({ page }) => {
  test.setTimeout(240_000);
  const t0 = Date.now();
  const idle: [number, number][] = [];
  async function wait<T>(p: Promise<T>) {
    const s = Date.now() - t0;
    const r = await p;
    idle.push([s, Date.now() - t0]);
    return r;
  }
  const pause = (ms: number) => page.waitForTimeout(ms);

  // 1. A new ticket: a repository, an intent form, a description.
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Bug" }).click();
  await dialog.getByLabel("Title", { exact: true }).pressSequentially("Fix add() subtracting", { delay: 25 });
  await dialog.getByLabel("What happens").pressSequentially("add(2, 3) returns -1.", { delay: 25 });
  await dialog.getByLabel("What should happen").pressSequentially("add(2, 3) returns 5.", { delay: 25 });
  await dialog.getByLabel("Spec first").setChecked(true);
  await noPrivate(page);
  await pause(1000);
  await dialog.getByRole("button", { name: "Create ticket" }).click();

  // 2. The spec, approved at the gate.
  const approve = page.getByRole("button", { name: "Approve and plan" });
  await wait(expect(approve).toBeVisible({ timeout: 20_000 }));
  await noPrivate(page);
  await pause(1500);
  await approve.click();

  // 3. The plan check passes and the build starts: no plan approval.
  await wait(expect(page.locator("body")).toContainText("Plan check: passed", { timeout: 30_000 }));
  await expect(page.getByRole("button", { name: "Approve and build" })).toHaveCount(0);
  await noPrivate(page);
  await pause(1500);

  // Two more tickets, building at the same time.
  await blankTicket(page, await openDialog(page), "Validate add() arguments", "Throw a TypeError when an argument is not a number.");
  await blankTicket(page, await openDialog(page), "Add a sub() helper", "Export sub(a, b) next to add().");
  await page.locator("#d-close").click();
  await expect(page.locator("#drawer")).toBeHidden();
  const running = async () => Number(await page.getByRole("group", { name: "Summary" }).locator(".viz-tile", { hasText: "Running" }).locator(".viz-tile-value").textContent());
  await wait(expect.poll(running, { timeout: 15_000 }).toBeGreaterThanOrEqual(2));
  await noPrivate(page);
  await pause(2000);

  // 4. Checks and review pass, a pull request opens.
  await wait(expect(card(page, "Fix add() subtracting")).toContainText("PR open", { timeout: 30_000 }));
  await card(page, "Fix add() subtracting").click();
  await noPrivate(page);

  // 5. CI fails, the lab sends it back to the agent.
  await wait(expect(page.locator("body")).toContainText("CI failed (test (ubuntu)): the agent fixes it.", { timeout: 30_000 }));
  await noPrivate(page);
  await pause(2000);

  // 6. CI goes green, the PR merges.
  await wait(expect(page.locator("#now-body")).toContainText("Merged", { timeout: 60_000 }));
  await noPrivate(page);
  await pause(3000); // the poster frame

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "marks.json"), JSON.stringify({ idle, total: Date.now() - t0 }));
  const video = page.video()!;
  await page.close();
  await video.saveAs(path.join(outDir, "raw.webm"));
});
