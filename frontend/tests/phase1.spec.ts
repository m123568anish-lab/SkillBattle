import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
test.beforeEach(async ({ page }) => {
  await authenticateStudent(page, { includePracticeProblem: true });
});
test("Phase 1 daily checklist and company path persist", async ({ page }) => {
  await page.goto("/dashboard");
  const done = page.getByLabel("Done: Warm up");
  await done.check({ timeout: 25000 });
  await page.reload();
  await expect(done).toBeChecked();
  await page.goto("/practice/placement?company=Amazon");
  await expect(
    page.getByText("Amazon preparation", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Done: Aptitude warm-up").check();
  await page.reload();
  await expect(page.getByLabel("Done: Aptitude warm-up")).toBeChecked();
  await page.getByRole("link", { name: /2\. Easy/ }).click();
  await page.getByText(/Local test kit/).click({ timeout: 18000 });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download sample runner" }).click();
  expect((await download).suggestedFilename()).toBe("qubira_examples.py");
});
test("Phase 1 mobile mock resumes, grades only on finish and queues skips", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 790 });
  await page.goto("/practice/placement?tab=mock");
  await page.getByText("Start 12-minute mock").click({ timeout: 25000 });
  const first = page.locator("legend");
  await expect(first).toBeVisible({ timeout: 15000 });
  const original = await first.innerText();
  await page.locator("fieldset button").first().click();
  await page.getByRole("button", { name: "Flag", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.reload();
  await expect(page.getByText("1 answered · 1 flagged")).toBeVisible();
  await expect(page.getByText(/Answer review/)).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Finish mock").click();
  await expect(page.getByText(/8 skipped/)).toBeVisible();
  await page.getByText(/Revise mistakes/).click();
  await page
    .getByRole("region", { name: "Revision queue" })
    .getByRole("button")
    .first()
    .click();
  await page.getByText("Continue revision").click();
  await page.goto("/practice/placement?tab=mock");
  await page.getByText("Start alternate paper").click();
  await expect(first).toBeVisible();
  expect(await first.innerText()).not.toEqual(original);
});
test("Phase 1 expires across reload", async ({ page }) => {
  await page.goto("/practice/placement?tab=mock");
  await page.getByText("Start 12-minute mock").click({ timeout: 20000 });
  await expect(page.locator("legend")).toBeVisible();
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((k) => k.endsWith(":mock1"))!;
    const v = JSON.parse(localStorage.getItem(k)!);
    v.deadline = Date.now() - 100;
    localStorage.setItem(k, JSON.stringify(v));
  });
  await page.reload();
  await expect(page.getByText(/9 skipped/)).toBeVisible({ timeout: 10000 });
});
