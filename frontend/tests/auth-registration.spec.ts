import { expect, test } from "@playwright/test";

test("unverified student signup creates a session and opens the dashboard", async ({ page }) => {
  const email = "student@example.com";
  const password = "StrongPass123!";
  let linkRequestCount = 0;
  let profileRegistrationType: string | null = null;
  let profileRegistrationHadToken = false;
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/neon/register-profile")) {
      profileRegistrationType = route.request().postDataJSON().account_type;
      profileRegistrationHadToken = route.request().headers().authorization === "Bearer e2e.access.signature";
      return route.fulfill({
        json: {
          id: "e2e-app-user",
          email: "student@example.com",
          username: "new_student",
          full_name: "New Student",
          role: "student",
          account_type: "STUDENT",
          resolved_role: "student",
          is_verified: false,
          status: "ACTIVE",
          onboarding_completed: false,
        },
      });
    }
    if (path.endsWith("/auth/me")) {
      const authorization = route.request().headers().authorization;
      if (authorization !== "Bearer e2e.access.signature") {
        return route.fulfill({ status: 401, json: { detail: "Not authenticated" } });
      }
      return route.fulfill({
        json: {
          id: "e2e-app-user",
          email,
          username: "new_student",
          full_name: "New Student",
          role: "student",
          account_type: "STUDENT",
          resolved_role: "student",
          is_verified: false,
          status: "ACTIVE",
          onboarding_completed: false,
        },
      });
    }
    if (path.endsWith("/auth/neon/link")) {
      linkRequestCount += 1;
      return route.fulfill({
        status: route.request().headers().authorization === "Bearer e2e.access.signature" ? 200 : 401,
        json: { message: "Neon identity linked successfully." },
      });
    }
    return route.fulfill({ json: {} });
  });

  await page.goto("/register");
  await page.getByLabel("Full name").fill("New Student");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create Qubira account" }).click();

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
  await expect(page.getByText(/verification email/i)).toHaveCount(0);
  expect(profileRegistrationType).toBe("STUDENT");
  expect(profileRegistrationHadToken).toBe(true);
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

  await page.getByRole("button", { name: "Open user profile menu" }).click();
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });

  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
  await expect(page.getByText(/verification email/i)).toHaveCount(0);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
  expect(linkRequestCount).toBe(0);
});

test("audience registration preserves supported college and company account types", async ({ page }) => {
  const requestedTypes: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/neon/register-profile")) {
      requestedTypes.push(route.request().postDataJSON().account_type);
      return route.fulfill({ json: { id: "e2e-app-user" } });
    }
    if (path.endsWith("/auth/me")) {
      return route.fulfill({ json: { id: "e2e-app-user", role: "student", resolved_role: "student" } });
    }
    return route.fulfill({ json: {} });
  });

  for (const accountType of ["COLLEGE", "COMPANY"]) {
    await page.goto(`/register?account_type=${accountType}`);
    await expect(page.getByText(`Account type: ${accountType}`)).toBeVisible();
    await page.getByLabel("Full name").fill("Qubira Test User");
    await page.getByLabel("Email address").fill("student@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByLabel("Confirm password").fill("StrongPass123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create Qubira account" }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
  }

  expect(requestedTypes).toEqual(["COLLEGE", "COMPANY"]);
});

test("unsupported account type does not silently register as student", async ({ page }) => {
  await page.goto("/register?account_type=PLATFORM_ADMIN");
  await expect(page.getByRole("alert").filter({ hasText: "This account type is not supported" })).toContainText("This account type is not supported");
  await expect(page.getByRole("button", { name: "Create Qubira account" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Sign up with Google" })).toBeDisabled();
});

test("links an imported account with its previous password after Neon sign-in", async ({ page }) => {
  let linked = false;
  let linkRequestHadToken = false;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/me")) {
      if (!linked) return route.fulfill({ status: 401, json: { detail: "Invalid authentication token." } });
      if (route.request().headers().authorization !== "Bearer e2e.access.signature") {
        return route.fulfill({ status: 401, json: { detail: "Not authenticated" } });
      }
      return route.fulfill({
        json: {
          id: "legacy-app-user",
          email: "legacy-student@example.com",
          username: "legacy_student",
          full_name: "Legacy Student",
          role: "student",
          account_type: "STUDENT",
          resolved_role: "student",
          is_verified: true,
          onboarding_completed: true,
        },
      });
    }
    if (path.endsWith("/auth/neon/link")) {
      const hasToken = route.request().headers().authorization === "Bearer e2e.access.signature";
      if (hasToken && route.request().postDataJSON().password === "OldQubira#123") {
        linked = true;
        linkRequestHadToken = true;
        return route.fulfill({ json: { message: "Neon identity linked successfully." } });
      }
      return route.fulfill({
        status: 401,
        json: { detail: "Unable to link this Neon account with the supplied Qubira credentials." },
      });
    }
    return route.fulfill({ json: {} });
  });

  await page.goto("/login");
  await page.getByLabel("Email address").fill("legacy-student@example.com");
  await page.getByLabel("Password", { exact: true }).fill("NeonPass123!");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByLabel("Previous Qubira password")).toBeVisible();
  await page.getByLabel("Previous Qubira password").fill("OldQubira#123");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
  expect(linkRequestHadToken).toBe(true);
});

test("Google sign-in requests the dashboard callback", async ({ page }) => {
  await page.route("**/api/auth/sign-in/social", route => route.fulfill({ json: { redirect: false } }));
  await page.goto("/login");
  const sent = page.waitForRequest("**/api/auth/sign-in/social");
  await page.getByRole("button", { name: /Google/ }).click();
  expect((await sent).postDataJSON()).toMatchObject({ provider: "google", callbackURL: "/dashboard" });
});
