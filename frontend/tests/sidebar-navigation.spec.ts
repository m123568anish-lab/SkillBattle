import { expect, test } from "@playwright/test";
import { authenticateStudent, testStudent } from "./fixtures/authenticated-student";

function captureConsoleErrors(page: import("@playwright/test").Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("cached auth state hydrates without Sidebar, TopNavbar, or Practice markup mismatches", async ({ page }) => {
  const consoleErrors = captureConsoleErrors(page);
  await authenticateStudent(page);
  await page.goto("/profile");

  const accountMenu = page.getByRole("complementary").getByRole("link", { name: "View profile" });
  await expect(accountMenu).toContainText(testStudent.full_name);
  const support = page.getByRole("button", {name:"Open support options"});
  await expect(support).toBeVisible();
  const buttonBox = await support.boundingBox();
  const profileBox = await accountMenu.boundingBox();
  expect(buttonBox!.x).toBeGreaterThan(profileBox!.x + profileBox!.width);
  await page.goto("/practice/coding");
  await expect(page.getByRole("link", { name: "Go to your Qubira dashboard" }).first())
    .toHaveAttribute("href", "/dashboard");
  await page.goto("/practice");
  await expect(page.getByRole("heading", {
    name: "Practice & Learn", level: 1,
  })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("cached portal profile does not cause a coding workspace hydration mismatch", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydration/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await page.addInitScript((user) => {
    localStorage.setItem("skillbattle_user_cache", JSON.stringify(user));
  }, { ...testStudent, role: "platform_admin", resolved_role: "admin" });
  await authenticateStudent(page);

  await page.goto("/practice/coding");
  await expect(page.getByRole("navigation", { name: "Main Navigation" })).toBeVisible();

  expect(hydrationErrors).toEqual([]);
});

for (const { role, resolvedRole, accountType, href } of [
  { role: "student", resolvedRole: "student" as const, accountType: "STUDENT" as const, href: "/dashboard" },
  { role: "college_admin", resolvedRole: "college" as const, accountType: "COLLEGE" as const, href: "/college/dashboard" },
  { role: "recruiter", resolvedRole: "company" as const, accountType: "COMPANY" as const, href: "/company/dashboard" },
  { role: "platform_admin", resolvedRole: "admin" as const, accountType: "STUDENT" as const, href: "/admin" },
]) {
  test(`mobile brand controls stay independent for ${role}`, async ({ page }) => {
    const consoleErrors = captureConsoleErrors(page);
    await authenticateStudent(page, { role, resolvedRole, accountType });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/profile");

    const dashboardLink = page.getByRole("link", { name: "Go to your Qubira dashboard" }).first();
    const menuButton = page.locator("[data-mobile-menu-trigger]");
    await expect(menuButton.locator('svg[viewBox="0 0 64 64"]')).toBeVisible();
    await expect(dashboardLink).toHaveAttribute("href", href);
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await menuButton.click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(page).toHaveURL(/\/profile$/);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

    const drawerLogoToggle = drawer.getByRole("button", { name: "Close navigation menu" });
    await expect(drawerLogoToggle).toHaveAttribute("aria-expanded", "true");
    await drawerLogoToggle.click();
    await expect(drawer).toHaveCount(0);
    await expect(page).toHaveURL(/\/profile$/);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

    await dashboardLink.click();
    await page.waitForURL((url) => url.pathname === href);
    await expect(page.getByRole("dialog", { name: "Navigation menu" })).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });
}

test("mobile drawer supports escape, outside click, route-close, and active state", async ({ page }) => {
  const consoleErrors = captureConsoleErrors(page);
  await authenticateStudent(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/dashboard");

  const menuButton = page.getByRole("button", { name: "Open navigation menu" });
  const drawer = page.getByRole("dialog", { name: "Navigation menu" });
  await menuButton.click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeFocused();

  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await expect(drawer).toBeVisible();
  await page.getByRole("button", { name: "Close navigation menu" }).nth(1).click();
  await expect(drawer).toHaveCount(0);

  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await drawer.getByRole("button", { name: "Expand Learn submenu" }).click();
  await expect(drawer.getByRole("link", { name: "Daily Challenge" })).toBeVisible();
  await drawer.getByRole("link", { name: "Learn", exact: true }).click();
  await page.waitForURL(/\/practice$/);
  await expect(drawer).toHaveCount(0);

  await page.goto("/practice/coding");
  await page.setViewportSize({ width: 1440, height: 900 });
  const sidebar = page.getByRole("navigation", { name: "Main Navigation" });
  await expect(sidebar.getByRole("link", { name: "Coding Practice" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: /Collapse sidebar/ }).click();
  await expect(page.getByRole("button", { name: /Expand sidebar/ })).toBeVisible();
  await sidebar.getByRole("link", { name: "AI Coach" }).focus();
  await expect(page.getByRole("tooltip")).toContainText("AI Coach");
  await page.getByRole("button", { name: /Expand sidebar/ }).click();
  expect(consoleErrors).toEqual([]);
});

test("admin mobile drawer keeps its role route and closes on successful navigation", async ({ page }) => {
  const consoleErrors = captureConsoleErrors(page);
  await authenticateStudent(page, { role: "platform_admin", resolvedRole: "admin" });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/admin");

  const menuButton = page.getByRole("button", { name: "Open navigation" });
  await expect(menuButton.locator('svg[viewBox="0 0 64 64"]')).toBeVisible();
  await menuButton.click();

  const drawer = page.getByRole("navigation", { name: "Admin navigation" });
  await expect(drawer.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");

  await drawer.getByRole("link", { name: "User management" }).click();
  await page.waitForURL(/\/admin\?tab=users$/);
  await expect(drawer).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "User management" })
  ).toHaveAttribute("aria-current", "page");
  expect(consoleErrors).toEqual([]);
});

test("one destination per sidebar link and uninterrupted tablet access", async ({page})=>{
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await authenticateStudent(page);
  await page.goto("/practice/coding");
  for (const width of [320,390,640,768,1023,1024,1366]){
    await page.setViewportSize({width,height:800});
    const bar=page.locator("header").filter({has:page.locator("[data-current-page]")}).first();
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("button",{name:"Open user profile menu"})).toBeVisible();
    expect(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    if(width<1024) await bar.getByRole("button",{name:"Open navigation menu"}).click();
    const nav=page.getByRole("navigation",{name:"Main Navigation"});
    await expect(nav).toBeVisible();
    const expand = nav.getByRole("button", { name: /Expand .* submenu/ });
    while (await expand.count()) await expand.first().click();
    const paths=await nav.locator("a").evaluateAll(links=>links.map(link=>link.getAttribute("href")));
    expect(new Set(paths).size).toBe(paths.length);
    await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
    if(width<1024){
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog",{name:"Navigation menu"})).toHaveCount(0);
    }
  }
});
