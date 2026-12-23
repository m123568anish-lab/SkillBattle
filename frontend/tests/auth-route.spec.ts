import { expect, test } from "@playwright/test";
import { authenticateStudent, testStudent } from "./fixtures/authenticated-student";

async function mockLegacyBackendResponse(page: import("@playwright/test").Page) {
  await authenticateStudent(page);
  let profileRequests = 0;
  const { id, email, username, full_name, role, account_type, is_verified, onboarding_completed } = testStudent;
  await page.route("**/api/v1/auth/me", (route) => {
    profileRequests += 1;
    return route.fulfill({
      json: {
        id,
        email,
        username,
        full_name,
        role,
        account_type,
        status: "ACTIVE",
        is_verified,
        onboarding_completed,
      },
    });
  });
  return () => profileRequests;
}

test("legacy backend response without resolved_role stays on login and retries explicitly", async ({ page }) => {
  const profileRequests = await mockLegacyBackendResponse(page);

  await page.goto("/login");

  await expect(page.getByRole("heading", { name: "Qubira could not verify your account role" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  expect(profileRequests()).toBe(1);

  await page.getByRole("button", { name: "Retry role check" }).click();
  await expect.poll(profileRequests).toBe(2);
  await expect(page.getByRole("heading", { name: "Qubira could not verify your account role" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("legacy backend response without resolved_role cannot enter or redirect from dashboard", async ({ page }) => {
  const profileRequests = await mockLegacyBackendResponse(page);

  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Qubira could not verify your account role" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(profileRequests()).toBe(1);
});

test("Auth route uses the local fixture for anonymous and authenticated sessions", async ({ request }) => {
  const anonymousResponse = await request.get("/api/auth/get-session");
  expect(anonymousResponse.ok()).toBeTruthy();
  expect(await anonymousResponse.json()).toMatchObject({ session: null, user: null });

  const authenticatedResponse = await request.get("/api/auth/get-session", {
    headers: { cookie: "__Secure-neon-auth.session_token=e2e-cookie-session" },
  });
  expect(authenticatedResponse.ok()).toBeTruthy();
  expect(await authenticatedResponse.json()).toMatchObject({
    session: { id: "e2e-session", userId: "e2e-neon-user" },
    user: { id: "e2e-neon-user", email: "student@example.com" },
  });
});

test("backend API auth is handled by the API, not the page login redirect", async ({ request }) => {
  const response = await request.get("/api/v1/auth/me", { maxRedirects: 0 });

  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ detail: "Not authenticated" });
});

test("public information pages and generated assets are accessible while signed out", async ({ request }) => {
  for (const [path, heading] of [
    ["/about", "Learn. Build. Compete."],
    ["/support", "Answers when you need them."],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");
    expect(await response.text()).toContain(heading);
  }

  const icon = await request.get("/icon.svg", { maxRedirects: 0 });
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
  expect(await icon.text()).toContain("<svg");

  const manifest = await request.get("/manifest.webmanifest", { maxRedirects: 0 });
  expect(manifest.status()).toBe(200);
  expect(manifest.headers()["content-type"]).toContain("json");
  expect((await manifest.json()).name).toContain("Qubira");
});

test("Python practice can load the compressed WASI module without credentials", async ({ request }) => {
  const response = await request.get("/qubira-python/312-v1.bin", {maxRedirects:0});
  expect(response.status()).toBe(200);
  const {gunzipSync} = await import("node:zlib");
  const bytes = gunzipSync(await response.body());
  expect(WebAssembly.validate(Uint8Array.from(bytes))).toBe(true);
});
