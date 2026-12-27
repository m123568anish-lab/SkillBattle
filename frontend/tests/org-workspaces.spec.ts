import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";
for (const width of [360, 1440]) {
  test("College roster and results " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await authenticateStudent(page, {
      role: "college_admin",
      resolvedRole: "college",
      accountType: "COLLEGE",
    });
    await page.route("**/api/v1/college/students*", (r) =>
      r.fulfill({
        json: [
          {
            id: 1,
            full_name: "First Student",
            department_name: "CS",
            batch_name: "B",
            roll_number: "A1",
          },
          { id: 2, full_name: "Second Student" },
        ],
      }),
    );
    await page.goto("/college/dashboard?view=students");
    await page.getByPlaceholder("Name, email or roll number").fill("A1");
    await expect(page.getByText("First Student")).toBeVisible();
    await expect(page.getByText("Second Student")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.route("**/api/v1/college/assessment/list", (r) =>
      r.fulfill({
        json: [
          { id: 1, title: "One" },
          { id: 2, title: "Two" },
        ],
      }),
    );
    await page.route("**/api/v1/college/assessment/1/results", (r) =>
      r.fulfill({
        json: [
          {
            submission_id: 1,
            student_name: "First Student",
            percentage: 80,
            is_passed: true,
          },
        ],
      }),
    );
    await page.route("**/api/v1/college/assessment/2/results", (r) =>
      r.fulfill({ status: 403, json: { detail: "Access unavailable" } }),
    );
    await page.goto("/college/dashboard?view=results&assessment=1");
    await expect(page.getByText("First Student")).toBeVisible();
    await page.locator("#results-assessment").selectOption("2");
    await expect(page.getByText("Retry", { exact: true })).toBeVisible();
    await expect(page.getByText("First Student")).toHaveCount(0);
  });
  test("Hiring filters and agenda " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await authenticateStudent(page, {
      role: "company_admin",
      resolvedRole: "company",
      accountType: "COMPANY",
    });
    await page.route("**/api/v1/company/jobs*", (r) =>
      r.fulfill({
        json: [
          {
            id: 1,
            title: "Engineer",
            employment_type: "full_time",
            remote_allowed: true,
          },
          { id: 2, title: "Analyst", employment_type: "intern" },
        ],
      }),
    );
    await page.goto("/company/dashboard?view=jobs");
    await page
      .getByLabel("Workplace", { exact: true })
      .selectOption("Remote allowed");
    await expect(page.getByText("Engineer", { exact: true })).toBeVisible();
    await expect(page.getByText("Analyst", { exact: true })).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.route("**/api/v1/company/interviews*", (r) =>
      r.fulfill({
        json: [
          {
            id: 1,
            job_title: "Engineer",
            candidate_name: "Test Applicant",
            status: "scheduled",
            scheduled_at: new Date(Date.now() + 3600000).toISOString(),
          },
        ],
      }),
    );
    await page.goto("/company/dashboard?view=interviews");
    await expect(page.getByText(/Test Applicant/)).toBeVisible();
    await expect(page.getByText("Mark complete")).toBeDisabled();
    await page.route("**/api/v1/company/discover*", (r) =>
      r.fulfill({
        json: r.request().url().includes("job_id=1")
          ? [{ candidate_id: "1", candidate_name: "Matched Person", job_id: 1 }]
          : [],
      }),
    );
    await page.goto("/company/dashboard?view=discover");
    await expect(page.getByText("Matched Person")).toBeVisible();
    await page.locator("#discover-job").selectOption("2");
    await expect(page.getByText("Matched Person")).toHaveCount(0);
  });
}
for (const role of ["college", "company"] as const) {
  test(
    "Navigate each " + role + " panel in light and dark mode",
    async ({ page }) => {
      test.setTimeout(90000);
      await authenticateStudent(page, {
        role: role + "_admin",
        accountType: role === "college" ? "COLLEGE" : "COMPANY",
        resolvedRole: role,
      });
      await page.route("**/api/v1/company/jobs*", (r) =>
        r.fulfill({
          json: [
            {
              id: 1,
              title: "Designer",
              required_skills: "CSS",
              employment_type: "full_time",
            },
          ],
        }),
      );
      await page.route("**/api/v1/company/discover*", (r) =>
        r.fulfill({ json: [] }),
      );
      const views =
        role === "college"
          ? [
              "overview",
              "students",
              "departments",
              "batches",
              "assessments",
              "results",
              "analytics",
            ]
          : [
              "overview",
              "jobs",
              "assessments",
              "candidates",
              "discover",
              "interviews",
              "analytics",
            ];
      for (const width of [360, 1366]) {
        const theme = width === 360 ? "light" : "dark";
        await page.setViewportSize({ width, height: 820 });
        await page.addInitScript(
          (t) => localStorage.setItem("qubira-theme", t),
          theme,
        );
        await page.route("**/api/v1/profile/preferences", (r) =>
          r.fulfill({ json: { theme } }),
        );
        for (const view of views) {
          await page.goto(
            "/" +
              role +
              "/dashboard?view=" +
              view +
              (role === "company" && view === "assessments" ? "&job=1" : ""),
          );
          await expect(page.locator(".orgSpace section").first()).toBeVisible();
          await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme,
          );
          await expect(page.locator(".orgSpace [role=alert]")).toHaveCount(0);
          if (role === "company" && view === "assessments")
            await expect(page.getByLabel("Skill category")).toHaveValue("CSS");
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
            view,
          ).toBeLessThanOrEqual(width);
        }
      }
    },
  );
}
test("Students can clear starter code and submit only their answer", async ({
  page,
}) => {
  await authenticateStudent(page);
  await page.route("**/api/v1/college/student/my-assessments", (r) =>
    r.fulfill({
      json: [
        {
          id: 4,
          title: "Coding",
          questions: [
            {
              id: 9,
              question_type: "CODING",
              coding_starter_code: "pass",
              question_text: "Output one",
            },
          ],
        },
      ],
    }),
  );
  let answer = "";
  await page.route("**/api/v1/college/student/assessment/submit", (r) => {
    answer = r.request().postDataJSON().answers.q_9;
    return r.fulfill({ json: { percentage: 0 } });
  });
  await page.goto("/assessments");
  await page.getByText("Insert starter code").click();
  const editor = page.getByLabel("Code answer for question 1");
  await expect(editor).toHaveValue("pass");
  await editor.fill("");
  await expect(editor).toHaveValue("");
  await editor.fill("print(1)");
  await page.getByText("Submit assessment").click();
  await expect.poll(() => answer).toBe("print(1)");
});
test("Failed admin load blocks writing default settings", async ({ page }) => {
  await authenticateStudent(page, {
    role: "platform_admin",
    resolvedRole: "admin",
    accountType: "STUDENT",
  });
  await page.route("**/api/v1/admin/settings", (r) =>
    r.fulfill({ status: 403, json: {} }),
  );
  await page.goto("/admin?tab=settings");
  await expect(page.getByText(/Unable to load settings/)).toBeVisible();
  await expect(page.getByText("Save Settings")).toHaveCount(0);
});

test("Editor loader is JavaScript without session cookies", async ({request}) => {
  const response = await request.get("/qubira-editor/vs/loader.js", {maxRedirects:0});
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("javascript");
  expect(await response.text()).not.toContain("<!DOCTYPE html>");
});
