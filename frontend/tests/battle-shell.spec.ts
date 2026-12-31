import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
for (const width of [360, 1366]) {
  test("Compact battle navigation " + width, async ({ page }) => {
    await authenticateStudent(page);
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/battle/solo");
    await expect(
      page.getByRole("heading", { name: "Solo Challenges" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "MCQ Practice" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Select coding" }).click();
    await expect(
      page.getByRole("region", { name: "MCQ Practice" }),
    ).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Algorithmic Coding Battle" }),
    ).toBeVisible();
    for (const name of [
      "Multiplayer",
      "Battle History",
      "Placement Prep",
      "Solo Challenges",
    ]) {
      await page.getByLabel("Arena menu").click();
      await page
        .getByRole("navigation", { name: "Qubira Arena Navigation" })
        .getByRole("link", { name, exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      await expect(page.locator('nav[aria-label="Breadcrumb"]')).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
}

test("Next moves focus to the new question without revealing the result", async ({
  page,
}) => {
  await authenticateStudent(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route("**/api/v1/battle/route-check", (route) =>
    route.fulfill({
      json: {
        id: "route-check",
        title: "Practice match",
        status: "running",
        max_players: 2,
        difficulty: "medium",
        mode: "duo",
        battle_type: "general",
        current_section_index: 0,
        questions_data: [
          {
            question_type: "mcq",
            questions: ["First prompt", "Second prompt"].map((title, i) => ({
              id: i + 1,
              title,
              description: "Select an option",
              options: ["A", "B", "C", "D"],
            })),
          },
        ],
      },
    }),
  );
  await page.route("**/api/v1/battle/submit-answer", (route) =>
    route.fulfill({ json: { verdict: "Correct", score_earned: 10 } }),
  );
  await page.goto("/battle/route-check");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(
    page.getByRole("heading", { name: "Second prompt" }),
  ).toBeFocused();
  await expect(page.getByText("Correct", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Next question" }),
  ).toBeDisabled();
});
