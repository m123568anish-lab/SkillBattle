import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

test("restore private progress and show weekly standings on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateStudent(page);
  const days = [1, 0].map((n) =>
    new Date(Date.now() - 86400000 * n).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    }),
  );
  await page.route("**/api/v1/battle/placement/progress", (r) =>
    r.fulfill({
      json: {
        tracks: {
          MCQ: {
            order: Array.from({ length: 50 }, (_, i) => i),
            days,
            rounds: 1,
            offset: 5,
            best: 4,
            latest: 4,
            attempted: 5,
          },
        },
      },
    }),
  );
  await page.route("**/api/v1/battle/placement/league", (r) =>
    r.fulfill({ json: { rank: 2, points: 18, leaders: [20, 18] } }),
  );
  await page.goto("/battle");
  await expect(page.getByText("2 / 7 days")).toBeVisible();
  await expect(page.getByText("#2 · 18 pts")).toBeVisible();
  await expect(page.getByText(/80%/).first()).toBeVisible();
  await expect(page.getByText("1 / 4 today")).toBeVisible();
  await page.locator('a[href="/battle/round?track=MCQ"]').first().click();
  await expect(page.getByText("MCQ · Round 2")).toBeVisible();
});

for (const replay of [false, true]) {
  test(
    replay
      ? "completed duel offers a new rematch link"
      : "create a shareable friend challenge",
    async ({ page }) => {
      await authenticateStudent(page);
      await page.route("**/api/v1/battle/route-check", (r) =>
        r.fulfill({
          json: {
            id: "route-check",
            title: "Finished",
            battle_type: "general",
            max_players: 2,
            status: "completed",
            difficulty: "medium",
            questions_data: [{ question_type: "mcq", questions: [] }],
          },
        }),
      );
      await page.route("**/api/v1/battle/create", (r) =>
        r.fulfill({ json: { id: "second-room" } }),
      );
      await page.goto(replay ? "/battle/route-check" : "/battle");
      const request = page.waitForRequest("**/api/v1/battle/create");
      await page
        .getByRole("button", {
          name: replay ? "Create rematch" : "Create challenge",
        })
        .click();
      expect((await request).postDataJSON()).toMatchObject({
        battle_mode: "duo",
        max_players: 2,
        question_type: "mcq",
      });
      await expect(page.getByLabel("Invite link")).toHaveValue(
        /lobby\?room=second-room$/,
      );
    },
  );
}

test("sync a completed round without sending answers and resume after clearing local storage", async ({
  page,
}) => {
  await authenticateStudent(page);
  let saved: Record<string, unknown> | undefined;
  await page.route("**/api/v1/battle/placement/progress", async (route) => {
    if (route.request().method() === "PUT") {
      saved = route.request().postDataJSON();
    }
    await route.fulfill({
      json: {
        tracks: saved ? { Aptitude: { ...saved, offset: 5, days: [] } } : {},
      },
    });
  });
  await page.goto("/battle/round?track=Aptitude");
  for (let i = 1; i <= 5; i++) {
    await page.locator("section button[aria-pressed]").first().click();
    await page
      .getByRole("button", {
        name: i === 5 ? "Review round" : "Next",
        exact: true,
      })
      .click();
  }
  await expect(page.getByText("Progress synced.")).toBeVisible();
  expect(Object.keys(saved!).sort()).toEqual([
    "attempted",
    "best",
    "latest",
    "order",
    "rounds",
    "track",
  ]);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Aptitude · Round 2")).toBeVisible();
});
