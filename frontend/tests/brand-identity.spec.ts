import { expect, test } from "@playwright/test";

test("Qubira brand assets render in desktop and mobile authentication layouts", async ({ page }, testInfo) => {
  const assetPaths = [
    "/brand/logo-primary.svg",
    "/brand/logo-symbol.svg",
    "/brand/logo-white.svg",
    "/brand/logo-dark.svg",
    "/brand/app-icon.svg",
    "/favicon.svg",
    "/icon.svg",
  ];

  for (const assetPath of assetPaths) {
    const response = await page.request.get(assetPath);
    expect(response.ok(), `${assetPath} should be served`).toBeTruthy();
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    const svg = await response.text();
    expect(svg).toContain("<svg");
    if (assetPath !== "/brand/logo-white.svg") {
      expect(svg).toContain("#8B7CFF");
    }
  }

  for (const assetPath of [
    "/brand/apple-touch-icon.png",
    "/brand/app-icon-192.png",
    "/brand/app-icon-512.png",
  ]) {
    const response = await page.request.get(assetPath);
    expect(response.ok(), `${assetPath} should be served`).toBeTruthy();
    expect(response.headers()["content-type"]).toContain("image/png");
    expect((await response.body()).subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
  }

  await page.addInitScript(() => {
    localStorage.setItem("qubira-theme", "dark");
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  const desktopLogo = page.locator('a[aria-label="Qubira — Learn. Build. Compete."]:visible');
  await expect(desktopLogo.first()).toBeVisible();
  await expect(desktopLogo.first().locator("svg")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("qubira-brand-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const mobileLogo = page.locator('a[aria-label="Qubira — Learn. Build. Compete."]:visible');
  await expect(mobileLogo.first()).toBeVisible();
  await expect(mobileLogo.first().locator("svg")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("qubira-brand-mobile.png"), fullPage: true });
});
