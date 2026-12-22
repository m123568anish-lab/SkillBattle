import { expect, test } from "@playwright/test";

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
