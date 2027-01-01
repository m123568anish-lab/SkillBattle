import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
import bank from "../src/app/battle/round/questions.json";

test("all placement prompts are unique", () => {
  const all = Object.values(bank).flat();
  expect(new Set(all.map((item) => item.q)).size).toBe(1100);
  for (const item of [...bank.MCQ, ...bank.Aptitude]) expect(new Set(item.options).size).toBe(4);
});

test("mobile multiplayer stays in the lobby until matched", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateStudent(page);
  await page.route("**/api/v1/battle/queue/**", (route) =>
    route.fulfill({
      json: { matched: false, status: "waiting", queue_size: 1 },
    }),
  );
  await page.goto("/battle");
  await page
    .locator('nav[aria-label="Choose a battle"] a[href="/battle/lobby"]')
    .click();
  await expect(page).toHaveURL(/battle\/lobby/);
  await page.getByText("Find Opponent Now").click();
  await expect(page.getByText("Cancel Search")).toBeVisible();
  await expect(page).toHaveURL(/battle\/lobby/);
  await page.getByText("Cancel Search").click();
  await expect(page.getByText("Find Opponent Now")).toBeVisible();
  await page.goto("/battle/lobby?room=room-123");
  await expect(page.getByText(/Join invited room/)).toBeVisible();
  await expect(page.getByPlaceholder("Paste battle ID")).toHaveValue(
    "room-123",
  );
});

for (const track of ["MCQ", "Interview", "Aptitude", "Coding"] as const) {
  test(
    track + " has a separate round and rotates questions",
    async ({ page }) => {
      await authenticateStudent(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route("**/api/v1/compiler/health", (route) =>
        route.fulfill({ json: { languages: { python: { available: true } } } }),
      );
      await page.route("**/api/v1/compiler/run", (route) =>
        route.fulfill({
          json: {
            status: "accepted",
            stdout: "",
            stderr: "",
            test_cases: route
              .request()
              .postDataJSON()
              .samples.map((s: { input: string; output: string }) => ({
                input: s.input,
                passed: true,
                status: "accepted",
                actual_output: s.output,
                expected_output: s.output,
              })),
          },
        }),
      );
      await page.goto("/battle");
      await page.getByRole("region", { name: "Placement rounds" }).locator('a[href="/battle/round?track=' + track + '"]').click();
      await expect(page).toHaveURL(
        /\/battle\/round\?track=/,
        { timeout: 30_000 },
      );
      const seen = new Set();
      const size = track === "Coding" ? 2 : 5;
      for (let i = 0; i < size; i++) {
        await expect(
          page.getByText("Question " + (i + 1) + " of " + size, {
            exact: false,
          }),
        ).toBeVisible();
        const prompt = await page.locator("section h2").last().innerText();
        expect(seen.has(prompt)).toBeFalsy();
        seen.add(prompt);
        if (track === "MCQ")
          await page.locator("section button[aria-pressed]").first().click();
        if (track === "Interview")
          await page.getByLabel("Interview answer").fill("My example");
        if (track === "Aptitude") {
          const options = page.locator("section button[aria-pressed]");
          await expect(options).toHaveCount(4);
          const answer = bank.Aptitude.find(x=>x.q===prompt)!.answer;
          if (!i) {
            await page.getByText("Scratchpad").click();
            await page.getByLabel("Working notes").fill("Working for question one");
            await page.getByText("Flag for review").click();
          }
          await page.getByRole("button",{name:answer, exact:true}).click();
          await expect(page.getByText("Correct",{exact:true})).toHaveCount(0);
        }
        if (track === "Coding") {
          await page
            .getByLabel("Python solution")
            .fill(bank.Coding.find((q) => q.q === prompt)!.guide);
          await expect(page.getByRole("navigation", { name: "Primary mobile navigation" })).toHaveCount(0);
          const run = page.getByRole("button", { name: "Run Python tests" });
          await run.scrollIntoViewIfNeeded();
          await run.click();
          await expect(page.getByText(/Passed:/).first()).toBeVisible();
        }
        await expect(page.locator("article:visible")).toHaveCount(0);
        await page
          .getByRole("button", {
            name: i === size - 1 ? "Review round" : "Next",
            exact: true,
          })
          .click();
      }
      await expect(page.locator("article:visible")).toHaveCount(size);
      if (track === "Aptitude") {
        await expect(page.getByText("5 / 5 correct")).toBeVisible();
        await page.getByText("Missed or flagged (1)").click();
        await expect(page.locator("article:visible")).toHaveCount(1);
        await page.getByText("Your working").click();
        await expect(page.getByText("Working for question one")).toBeVisible();
        await page.getByText("Show all answers").click();
      }
      await page.getByText("Next round", { exact: true }).click();
      await expect(page.getByText(track + " · Round 2")).toBeVisible();
      expect(
        seen.has(await page.locator("section h2").last().innerText()),
      ).toBeFalsy();
    },
  );
}

import { questionIndex, totals, covered } from "../src/components/battle/questionCycle";

test("every saved set reaches distinct prompts before wrapping", () => {
  for (const track of Object.keys(totals) as (keyof typeof totals)[]) {
    const size = track === "Coding" ? 2 : 5;
    const seen = new Set<number>();
    expect(bank[track]).toHaveLength(totals[track]);
    for (let n=0;n<totals[track];n++) {
      const i = questionIndex(track, Math.floor(n/size), n%50);
      seen.add(i);
      expect(bank[track][i].guide.trim()).toBeTruthy();
    }
    expect(seen.size).toBe(totals[track]);
    expect(covered(track,totals[track]/size)).toBe(totals[track]);
    expect(questionIndex(track,totals[track]/size,0)).toBe(0);
  }
  for (const m of [...bank.MCQ, ...bank.Aptitude]) expect(m.options).toContain(m.answer);
});

test("aptitude review isolates skipped and incorrect responses", async ({page})=>{
  await authenticateStudent(page);
  await page.goto("/battle/round?track=Aptitude");
  await page.getByRole("button",{name:"Skip",exact:true}).click();
  for(let n=1;n<5;n++){
    const prompt=await page.locator("section h2").last().innerText();
    const item=bank.Aptitude.find(x=>x.q===prompt)!;
    const pick=n===1?item.options.find(x=>x!==item.answer)!:item.answer;
    await page.getByRole("button",{name:pick,exact:true}).click();
    await page.getByRole("button",{name:n===4?"Review round":"Next",exact:true}).click();
  }
  await page.getByRole("button",{name:"Submit anyway"}).click();
  await expect(page.getByText("3 / 5 correct")).toBeVisible();
  await page.getByText("Missed or flagged (2)").click();
  await expect(page.locator("article:visible")).toHaveCount(2);
  await expect(page.getByText("Your answer · Skipped")).toBeVisible();
});

for (const width of [360, 1366]){
 test("dashboard to editable aptitude room at "+width,async({page})=>{
  await authenticateStudent(page);
  await page.setViewportSize({width,height:820});
  await page.goto("/dashboard");
  await page.getByRole("link",{name:"Start aptitude",exact:true}).waitFor();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.getByRole("link",{name:"Start aptitude",exact:true}).click();
  const room=page.getByRole("region",{name:"Aptitude workspace"});
  const options=room.locator("button[aria-pressed]");
  await expect(options).toHaveCount(4);
  await options.first().click();
  await room.getByRole("button",{name:"Next",exact:true}).click();
  await room.getByRole("button",{name:/Go to question 1, answered/}).click();
  await expect(options.first()).toHaveAttribute("aria-pressed","true");
  await options.nth(2).click();
  await expect(options.first()).toHaveAttribute("aria-pressed","false");
  await expect(options.nth(2)).toHaveAttribute("aria-pressed","true");
  expect(await room.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  await expect(page.getByText("Correct",{exact:true})).toHaveCount(0);
 });
}
