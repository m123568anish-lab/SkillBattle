import { readdirSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

const appDirectory = resolve(process.cwd(), "src", "app");

function findPageFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = resolve(directory, entry.name);
    if (entry.isDirectory()) return findPageFiles(absolutePath);
    return entry.name === "page.tsx" ? [absolutePath] : [];
  });
}

function routeForPage(pageFile: string): string {
  const segments = relative(appDirectory, pageFile)
    .split(sep)
    .slice(0, -1)
    .filter((segment) => !segment.startsWith("("))
    .map((segment) => {
      const optionalCatchAll = segment.match(/^\[\[\.\.\.(.+)\]\]$/);
      if (optionalCatchAll) return "";
      const catchAll = segment.match(/^\[\.\.\.(.+)\]$/);
      if (catchAll) return "route-check";
      const dynamic = segment.match(/^\[(.+)\]$/);
      if (!dynamic) return segment;
      if (dynamic[1] === "track") return "DSA";
      if (dynamic[1] === "levelId") return "1";
      return "route-check";
    })
    .filter(Boolean);

  return segments.length ? `/${segments.join("/")}` : "/";
}

const publicRoutes = new Set([
  "/",
  "/about",
  "/faq",
  "/forgot-password",
  "/login",
  "/privacy",
  "/register",
  "/reset-password",
  "/sign-in",
  "/sign-up",
  "/support",
  "/terms",
  "/verify-email",
]);

const routes = [...new Set(findPageFiles(appDirectory).map(routeForPage))].sort();

for (const route of routes) {
  test(`route renders without horizontal overflow: ${route}`, async ({ page }, testInfo) => {
    const runtimeErrors: string[] = [];
    page.on("pageerror", (error) => runtimeErrors.push(error.message));
    await page.emulateMedia({ colorScheme: "dark" });

    const roleOptions = route.startsWith("/admin")
      ? { role: "platform_admin", resolvedRole: "admin" as const, isSuperuser: true }
      : route.startsWith("/college")
        ? { role: "college_admin", accountType: "COLLEGE" as const, resolvedRole: "college" as const }
        : route.startsWith("/company")
          ? { role: "recruiter", accountType: "COMPANY" as const, resolvedRole: "company" as const }
          : route === "/organization-setup"
            ? { role: "college_admin", accountType: "COLLEGE" as const, resolvedRole: "college" as const }
          : null;

    if (!publicRoutes.has(route)) {
      await authenticateStudent(page, {
        ...(roleOptions ?? {}),
        includePracticeProblem: route === "/battle/solo/coding",
      });
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `${route} should return a page response`).toBeLessThan(400);
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.getByText(/Checking authentication(?:\.\.\.|…)/)).toHaveCount(0, {
      timeout: 10_000,
    });
    await page.waitForTimeout(500);
    await expect(
      page.getByRole("heading", { name: "Something went wrong", exact: true }),
      `${route} should not render the global error page`,
    ).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 }).first(), `${route} should render a page heading`).toBeVisible({
      timeout: 10_000,
    });

    const screenshotName = route === "/" ? "home" : route.slice(1).replaceAll("/", "__");
    await page.screenshot({
      path: testInfo.outputPath(`${screenshotName}-desktop.png`),
      fullPage: true,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`${screenshotName}-mobile.png`),
      fullPage: true,
    });

    for (const width of [1440, 1280, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      const fitsViewport = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      );
      expect(fitsViewport, `${route} should not overflow at ${width}px`).toBeTruthy();
    }
    expect(runtimeErrors, `${route} should not throw a client-side exception`).toEqual([]);
  });
}
