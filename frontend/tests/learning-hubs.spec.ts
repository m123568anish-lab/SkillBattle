import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
for (const width of [320, 360, 768, 1366])
  test("Learn and Arena fit " + width, async ({ page }) => {
    await authenticateStudent(page, { includePracticeProblem: true });
    await page.setViewportSize({ width, height: 850 });
    for (const path of ["practice", "battle"]) {
      await page.goto("/" + path);
      await expect(
        page.getByRole("heading", {
          name: path === "battle" ? "Battle Arena" : "Practice & Learn",
          exact: true,
        }),
      ).toBeVisible();
      if (path === "practice") {
        await expect(
          page.getByRole("link", { name: /Resume problem/ }),
        ).toHaveAttribute("href", "/practice/coding?problem=1");
        await expect(
          page.getByRole("link", { name: /Company paths/ }).first(),
        ).toHaveAttribute("href", "/practice/placement");
      } else {
        await expect(
          page
            .getByRole("region", { name: "Placement rounds" })
            .locator('a[href^="/battle/round?track="]'),
        ).toHaveCount(4);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
