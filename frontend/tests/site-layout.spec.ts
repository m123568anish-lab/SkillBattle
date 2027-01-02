import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

for (const width of [320, 390, 1366]) {
  test("Public layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 830 });
    for (const path of ["/", "/login", "/register"]) {
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();
      await expect(page.locator("#main-content").first()).toBeAttached();
      if (path === "/") {
        await expect(
          page.getByLabel("Your preparation plan").getByRole("link"),
        ).toHaveCount(4);
        await expect(page.getByLabel("Daily warm-up")).toBeVisible();
      }
      expect(
        await page.evaluate(() => document.body.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
}
for (const [role, resolvedRole, accountType, path] of [
  ["student", "student", "STUDENT", "/dashboard"],
  ["college_admin", "college", "COLLEGE", "/college/dashboard"],
  ["recruiter", "company", "COMPANY", "/company/dashboard"],
] as const) {
  test(
    "Mobile navigation reserves space for " + resolvedRole,
    async ({ page }) => {
      await authenticateStudent(page, { role, resolvedRole, accountType });
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      const nav = page.getByRole("navigation", {
        name: "Primary mobile navigation",
      });
      await expect(nav).toBeVisible();
      expect(await nav.locator(".qb-caption").count()).toBe(5);
      const dock = await nav.boundingBox(),
        main = await page.locator("#main-content").first().boundingBox();
      expect(main!.y + main!.height).toBeLessThanOrEqual(dock!.y + 1);
      expect(dock!.width).toBeLessThanOrEqual(360);
      await page.setViewportSize({ width: 1280, height: 820 });
      await expect(nav).toBeHidden();
      await expect(page.locator("[data-sidebar=expanded]")).toBeVisible();
    },
  );
}
test("Keyboard and mobile navigation on the homepage", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 680 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open menu" });
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByText("Students", { exact: true })
    .click();
  await expect(page).toHaveURL(/#students$/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});
