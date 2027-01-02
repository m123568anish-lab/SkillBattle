import { expect, test } from "@playwright/test";

for (const width of [320, 390, 768, 1366]) {
  test(`homepage navigation stays visible while scrolling at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const header = page.locator("header#home");
    await expect(header).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 800, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect.poll(() => header.evaluate(el => el.getBoundingClientRect().top)).toBe(0);
    await expect(header).toBeInViewport();
  });
}
