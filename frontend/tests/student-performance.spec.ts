import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

test("Practice defers progress requests until the plan opens", async ({ page }) => {
  await authenticateStudent(page, {includePracticeProblem:true});
  const calls: string[] = [];
  page.on("request", r => calls.push(new URL(r.url()).pathname));
  await page.goto("/practice");
  await expect(page.getByRole("navigation", {name:"Choose your practice"})).toBeVisible();
  await expect.poll(() => calls.filter(p => p.endsWith("/practice/problems")).length).toBeGreaterThanOrEqual(2);
  expect(calls.filter(p => p.endsWith("/practice/summary"))).toHaveLength(0);
  await page.getByText("Study plan, progress and recommendations").click();
  await expect.poll(() => calls.filter(p => p.endsWith("/practice/summary")).length).toBe(1);
});

test("MCQ is playable before timer and participant requests finish", async ({ page }) => {
  await authenticateStudent(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/v1/battle/route-check/*", async route => {
    await gate;
    await route.fallback();
  });
  await page.route("**/api/v1/battle/route-check", route => route.fulfill({json:{
    id:"route-check", title:"Timed practice", status:"running", max_players:1,
    current_section_index:0, questions_data:[{section_index:0, question_type:"mcq", questions:[
      {id:10, title:"FIFO", description:"Which structure is first in, first out?", options:["Queue","Stack"],question_type:"mcq"}
    ]}]
  }}));
  try {
    await page.goto("/battle/route-check");
    await expect(page.getByRole("radio").first()).toBeVisible({timeout:7000});
    await page.getByRole("radio").first().check();
    await expect(page.getByRole("button",{name:"Next question"})).toBeEnabled();
  } finally { release(); }
});

test("Coding setup does not request quiz inventory until MCQ is selected", async ({page}) => {
  await authenticateStudent(page);
  let calls = 0;
  await page.route("**/solo/mcq/availability*", route => {
    calls++;
    return route.fulfill({json:{Algorithms:10,"System Design":10,SQL:10,JavaScript:10}});
  });
  await page.goto("/battle/solo?mode=coding");
  const choose = page.getByRole("button", {name:"Select MCQ",exact:true});
  await expect(choose).toBeVisible();
  expect(calls).toBe(0);
  await choose.click();
  await expect.poll(() => calls).toBe(1);
});

test("room polling pauses while the student is away and resumes on return", async ({page}) => {
  await authenticateStudent(page);
  let count = 0;
  page.on("request", r => {
    if (new URL(r.url()).pathname === "/api/v1/battle/route-check") count++;
  });
  await page.goto("/battle/route-check");
  await expect(page.getByRole("heading", {name:"Qubira test match"})).toBeVisible();
  const setHidden = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, "hidden", {configurable:true, value});
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await setHidden(true);
  const paused = count;
  // Observe longer than one poll period.
  await page.waitForTimeout(2300);
  expect(count).toBe(paused);
  await setHidden(false);
  await expect.poll(() => count).toBeGreaterThan(paused);
});
