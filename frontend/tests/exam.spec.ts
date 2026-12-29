import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
import bank from "../src/app/battle/round/questions.json";
for (const company of ["TCS", "Infosys", "Accenture"]) {
  test(
    company + " mock scores ten distinct questions after submission",
    async ({ page }) => {
      await authenticateStudent(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/battle");
      await page
        .getByRole("link", { name: new RegExp(company + " practice") })
        .click();
      await page.getByText("Start practice").click();
      const seen = new Set();
      for (let i = 0; i < 10; i++) {
        const q = await page.locator("section h2").last().innerText();
        seen.add(q);
        await expect(page.locator("article:visible")).toHaveCount(0);
        const a = [...bank.MCQ, ...bank.Aptitude].find((x) => x.q === q)!;
        await page.getByRole("button", { name: a.answer, exact: true }).click();
        await page
          .getByRole("button", {
            name: i === 9 ? "Submit test" : "Next",
            exact: true,
          })
          .click();
      }
      expect(seen.size).toBe(10);
      await expect(page.getByText("10 / 10 correct")).toBeVisible();
      await expect(page.locator("article:visible")).toHaveCount(10);
    },
  );
}
test("sprint reload, deadline, private revision and daily board", async ({
  page,
}) => {
  await authenticateStudent(page);
  await page.route("**/api/v1/battle/placement/league?period=day", (r) =>
    r.fulfill({ json: { period: "day", points: 23, leaders: [23], rank: 1 } }),
  );
  await page.goto("/battle");
  await page.getByText("View daily rankings").click();
  await expect(page.getByText("#1 · 23 pts")).toBeVisible();
  await page.getByRole("link", { name: /Aptitude sprint/ }).click();
  await page.getByText("Start practice").click();
  const q = await page.locator("section h2").last().innerText();
  const a = bank.Aptitude.find((x) => x.q === q)!;
  await page.getByRole("button", { name: a.answer, exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: a.answer, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.clock.setFixedTime(new Date(Date.now() + 310000));
  await expect(page.getByText("1 / 5 correct")).toBeVisible();
  await page.getByText("Back to arena").click();
  await page.getByText(/Revise up to/).click();
  await page.getByText("Start practice").click();
  await expect(page.getByText("Question 1 of 4")).toBeVisible();
  for (let i = 0; i < 4; i++) {
    const prompt = await page.locator("section h2").last().innerText();
    expect(prompt).not.toBe(q);
    const x = bank.Aptitude.find((y) => y.q === prompt)!;
    await page.getByRole("button", { name: x.answer, exact: true }).click();
    await page
      .getByRole("button", {
        name: i === 3 ? "Submit test" : "Next",
        exact: true,
      })
      .click();
  }
  await page.getByText("Back to arena").click();
  await expect(page.getByText("No missed questions left.")).toBeVisible();
});
