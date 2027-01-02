import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
for (const width of [320, 1280])
  test("Placement plan " + width, async ({ page }) => {
    await authenticateStudent(page);
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/dashboard");
    await page.evaluate(() =>
      localStorage.setItem(
        "practice:v1:e2e-app-user",
        JSON.stringify([
          {
            q: "Which structure processes tickets in arrival order?",
            topic: "Algorithms",
            correct: false,
          },
          { q: "Second", topic: "Logic", correct: true },
        ]),
      ),
    );
    await page.getByRole("link", { name: /30-day placement/ }).click();
    await expect(page.getByText("50%", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Infosys", exact: true }).click();
    await page.getByLabel("Day 1 complete", { exact: true }).check();
    await page.reload();
    await expect(
      page.getByRole("link", { name: "Start mock test" }),
    ).toHaveAttribute("href", "/battle/round?mode=infosys");
    await expect(page.getByRole("link", { name: /Start day 2/ })).toBeVisible();
    await page.getByRole("button", { name: /Mistake notebook/ }).click();
    await page.getByText(/Which structure processes/).click();
    await expect(page.getByText(/FIFO serves/)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
test("Weekly league only requests participants on demand", async ({ page }) => {
  await authenticateStudent(page);
  let requests = 0;
  await page.route("**/battle/history?limit=50*", (r) =>
    r.fulfill({
      json: {
        history: [
          {
            created_at: new Date().toISOString(),
            battle_id: "duel",
            status: "completed",
          },
        ],
      },
    }),
  );
  await page.route("**/battle/duel/participants", (r) => {
    requests++;
    return r.fulfill({
      json: [
        { user_id: "e2e-app-user", score: 5 },
        { user_id: "other", score: 3 },
      ],
    });
  });
  await page.goto("/battle");
  await page.getByText(/Weekly league ·/).click();
  expect(requests).toBe(0);
  await page.getByText("Show standings").click();
  await expect(page.getByText("#1 You")).toBeVisible();
  await expect(page.getByText("🥉 Bronze")).toBeVisible();
  expect(requests).toBe(1);
  await page.goto("/battle/lobby?question_type=coding&difficulty=hard#invite");
  await expect(page.locator("#invite")).toBeVisible();
  await expect(
    page.getByLabel("Difficulty", { exact: true }).first(),
  ).toHaveValue("hard");
});
