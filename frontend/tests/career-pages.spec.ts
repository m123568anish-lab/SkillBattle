import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
for (const width of [320, 390, 1366])
  test(
    "Placement deadlines and profile shortcuts " + width,
    async ({ page }) => {
      await authenticateStudent(page);
      await page.setViewportSize({ width, height: 850 });
      await page.goto("/placement-studio");
      await expect(page.getByText("Local storage ready")).toBeVisible();
      await page.getByRole("button", { name: "Add a role" }).click();
      await expect(page.getByLabel("Company", { exact: true })).toBeFocused();
      for (const [name, date] of [
        ["Late", "2023-05-15"],
        ["First", "2023-04-01"],
      ]) {
        await page.getByLabel("Company", { exact: true }).fill(name);
        await page.getByLabel("Role", { exact: true }).fill("Developer");
        await page.getByLabel("Next action date").fill(date);
        await page
          .getByRole("button", { name: "Add application", exact: true })
          .click();
      }
      await expect(
        page.getByRole("heading", { name: "First", exact: true }),
      ).toBeVisible();
      await page.getByLabel("Stage for First").selectOption("Offer");
      await page.getByLabel("Filter applications").selectOption("Due");
      await expect(page.getByLabel("Stage for First")).toHaveCount(0);
      await expect(page.getByLabel("Stage for Late")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.goto("/profile");
      await expect(
        page.getByRole("heading", { name: "E2E Student" }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.getByRole("button", { name: "Skill results" }).click();
      await page
        .getByRole("button", { name: "My activity", exact: true })
        .click();
      await page.getByLabel("Profile checklist").getByText("Education").click();
      await expect(page.getByLabel("College / University")).toHaveValue(
        "Qubira Test University",
      );
    },
  );

test("Profile editing does not wait for practice statistics", async ({
  page,
}) => {
  await authenticateStudent(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/practice/summary*", async (route) => {
    await gate;
    await route.fallback();
  });
  await page.route("**/api/v1/profile", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({ json: route.request().postDataJSON() })
      : route.fallback(),
  );
  try {
    await page.goto("/profile");
    await page.getByLabel("Profile checklist").getByText("Education").click();
    await page.getByLabel("College / University").fill("Sample Institute");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(
      page.getByRole("region", { name: "Profile identity header" }),
    ).toContainText("Sample Institute");
    await expect(
      page.getByRole("button", { name: "Edit Profile", exact: true }),
    ).toBeVisible();
  } finally {
    release();
  }
});
