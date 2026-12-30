import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

for (const width of [360, 1440])
  test("Admin directory and history " + width, async ({ page }) => {
    await authenticateStudent(page, {
      role: "platform_admin",
      resolvedRole: "admin",
    });
    await page.setViewportSize({ width, height: 850 });
    const calls: string[] = [];
    await page.route("**/admin/activity**", async (route) => {
      const url = new URL(route.request().url());
      calls.push(url.pathname);
      const account = (id: string) => ({
        id,
        username: id,
        full_name: "Student " + id,
        role: "student",
        is_active: true,
        email: id + "@example.org",
      });
      if (url.pathname.endsWith("/activity")) {
        const users =
          url.searchParams.get("q") === "two"
            ? [account("two")]
            : url.searchParams.get("offset") === "20"
              ? [account("last")]
              : [account("one"), account("two")];
        return route.fulfill({ json: { users, total: 21 } });
      }
      const title = url.pathname.includes("/one/")
        ? "Data structures"
        : "Team quiz";
      return route.fulfill({
        json: {
          items: [{ id: "1", title, status: "Completed", score: 90 }],
          more: false,
        },
      });
    });
    await page.goto("/admin?tab=users");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(page.getByText("Student one")).toBeVisible();
    expect(calls.filter((c) => c.endsWith("/matches"))).toHaveLength(0);
    await button("Next").click();
    await expect(page.getByText("Student last")).toBeVisible();
    await button("Previous").click();
    await page.getByText("Student one").click();
    await expect(page.getByText("Data structures")).toBeVisible();
    await button("Tasks").click();
    await expect(page.getByText("Data structures")).toBeVisible();
    expect(calls.at(-1)).toContain("/one/tasks");
    for (const tab of [
      "Coding",
      "Practice",
      "Assessments",
      "Interviews",
      "Quests",
      "XP",
      "Rounds",
      "Campaigns",
      "Compiler",
      "College",
    ]) {
      await button(tab).click();
      await expect(page.getByText("Data structures")).toBeVisible();
      expect(calls.at(-1)).toContain("/one/" + tab.toLowerCase());
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 360) await button("← Directory").click();
    await page.getByLabel("Find users").fill("two");
    await expect(page.getByText("Student one")).toHaveCount(0);
    await page.getByText("Student two").first().click();
    await expect(page.getByText("Team quiz")).toBeVisible();
    await expect(page.getByText("Data structures")).toHaveCount(0);
  });
