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

test("black cards keep accent tints separate from filled actions", async ({ page }) => {
  await page.goto("/");
  const action = page.locator('#home a[href="/register"]').first();
  await expect(action).toHaveCSS("background-color", "rgb(105, 228, 205)");
  await expect(action).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(page.locator("#home + section > div").last()).toHaveCSS("background-color", "rgb(16, 16, 17)");
  await action.hover();
  await expect(action).toHaveCSS("background-color", "rgb(138, 241, 219)");
  const alpha = await page.evaluate(() => {
    const badge = document.createElement("span");
    badge.className = "bg-[var(--accent)]/10";
    document.body.append(badge);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.fillStyle = getComputedStyle(badge).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    badge.remove();
    return ctx.getImageData(0, 0, 1, 1).data[3];
  });
  expect(alpha).toBeGreaterThan(23);
  expect(alpha).toBeLessThan(28);
});
