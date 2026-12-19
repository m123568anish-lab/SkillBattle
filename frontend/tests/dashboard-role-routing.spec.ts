import { expect, test } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

for (const account of [
  {
    name: "student",
    role: "student",
    resolvedRole: "student" as const,
    accountType: "STUDENT" as const,
    destination: "/dashboard",
  },
  {
    name: "college",
    role: "college_admin",
    resolvedRole: "college" as const,
    accountType: "COLLEGE" as const,
    destination: "/college/dashboard",
  },
  {
    name: "company",
    role: "company_admin",
    resolvedRole: "company" as const,
    accountType: "COMPANY" as const,
    destination: "/company/dashboard",
  },
  {
    name: "admin",
    role: "platform_admin",
    resolvedRole: "admin" as const,
    accountType: "STUDENT" as const,
    destination: "/admin",
  },
]) {
  test(`routes ${account.name} accounts to the matching dashboard`, async ({ page }) => {
    let studentDashboardRequests = 0;
    await authenticateStudent(page, {
      role: account.role,
      resolvedRole: account.resolvedRole,
      accountType: account.accountType,
      onStudentDashboardRequest: () => { studentDashboardRequests += 1; },
    });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(new RegExp(`${account.destination.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));

    if (account.name === "student") {
      await expect.poll(() => studentDashboardRequests).toBeGreaterThan(0);
    } else {
      expect(studentDashboardRequests).toBe(0);
    }
  });
}

test("unresolved account role does not load student dashboard data", async ({ page }) => {
  let studentDashboardRequests = 0;
  await authenticateStudent(page, {
    role: "unknown-role",
    resolvedRole: null,
    onStudentDashboardRequest: () => { studentDashboardRequests += 1; },
  });

  await page.goto("/dashboard");
  await expect(
    page.getByText("Your session is valid, but access is paused until your account role can be verified."),
  ).toBeVisible();
  expect(studentDashboardRequests).toBe(0);
});
