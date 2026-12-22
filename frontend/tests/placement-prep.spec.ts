import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

test("placement prep loads checklist and persists progress", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await authenticateStudent(page);
  await page.goto("/battle/placement-prep?room=e2e-room");

  const profileStep = page.getByRole("button", { name: /Confirm your profile/ });
  await expect(profileStep).toBeVisible();
  await profileStep.click();
  await expect(profileStep).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toContainText("Progress saved");
  expect(pageErrors).toEqual([]);
});

test("placement prep shows an error when the checklist response is malformed", async ({ page }) => {
  await authenticateStudent(page);
  await page.route("**/api/v1/matchmaking/placement-prep", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.goto("/battle/placement-prep");

  await expect(
    page.getByRole("alert").filter({ hasText: "Placement preparation could not be loaded." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});
