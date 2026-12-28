import { expect, test } from "@playwright/test";

test.use({ colorScheme: "light" });

for (const width of [390, 1440]) {
  test(`black theme at ${width}px respects saved choices`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    for (const route of ["/", "/login", "/register"]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(0, 0, 0)");
      await expect(page.locator("main").first()).toHaveCSS("background-color", "rgb(0, 0, 0)");
      await expect(page.locator("main").first()).toHaveCSS("background-image", "none");
    }
    for (const choice of ["light", "system", "dark"]) {
      await page.evaluate(value => localStorage.setItem("qubira-theme", value), choice);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", choice === "dark" ? "dark" : "light");
    }
  });
}
