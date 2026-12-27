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
