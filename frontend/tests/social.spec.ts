import { test, expect } from "@playwright/test";
import {
  authenticateStudent,
  testStudent,
} from "./fixtures/authenticated-student";

for (const width of [360, 1366]) {
  test("choose, find, follow back and remove at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await authenticateStudent(page);
    let username = "",
      removed = "",
      following = false;
    await page.route(/\/api\/v1\/friend(\/|$)/, async (route) => {
      const r = route.request();
      const u = new URL(r.url());
      if (u.pathname.endsWith("/me"))
        return route.fulfill({
          json: {
            id: testStudent.id,
            username: username || "temp",
            confirmed: !!username,
            level: 3,
          },
        });
      if (u.pathname.endsWith("/username")) {
        const value = r.postDataJSON().username;
        if (value === "taken")
          return route.fulfill({ status: 409, json: { detail: "taken" } });
        username = value;
        return route.fulfill({ json: { username } });
      }
      if (u.pathname.endsWith("/network"))
        return route.fulfill({
          json: {
            people: removed
              ? []
              : [
                  {
                    username: "rhea_20",
                    id: "rhea",
                    following,
                    follower: true,
                  },
                ],
          },
        });
      if (r.method() === "POST") {
        following = r.postDataJSON().friend_id === "rhea";
        return route.fulfill({ status: 201, json: {} });
      }
      if (r.method() === "DELETE") {
        removed = u.searchParams.get("direction") || "";
        return route.fulfill({ status: 204 });
      }
      return route.abort();
    });
    await page.goto("/dashboard");
    const prompt = page.getByRole("dialog", { name: "Choose your username" });
    await prompt.getByRole("textbox").fill("Taken");
    await prompt.getByText("Save username").click();
    await expect(prompt.getByText(/already taken|is taken/)).toBeVisible();
    await prompt.getByRole("textbox").fill("@My_Handle");
    await prompt.getByText("Save username").click();
    await expect(prompt).toHaveCount(0);
    expect(username).toBe("my_handle");
    await page.goto("/friends");
    await expect(page.getByText("@my_handle", { exact: true })).toBeVisible();
    await page.getByRole("searchbox").fill("@rhe");
    await page.getByRole("button", { name: "Follow back" }).click();
    await expect(page.getByText("You are now friends.")).toBeVisible();
    expect(following).toBeTruthy();
    await page.getByRole("button", { name: "1 Friends" }).click();
    await page.getByText("Remove friend", { exact: true }).click();
    await page.getByRole("dialog").getByText("Cancel").click();
    expect(removed).toBe("");
    await page.getByText("Remove friend", { exact: true }).click();
    await page.getByRole("dialog").getByText("Confirm").click();
    await expect(page.getByRole("button", { name: "0 Friends" })).toBeVisible();
    expect(removed).toBe("both");
    await page.goto("/dashboard");
    await expect(
      page.getByRole("dialog", { name: "Choose your username" }),
    ).toHaveCount(0);
  });
}
test("level changes only celebrate the authenticated owner once", async ({
  page,
}) => {
  await authenticateStudent(page);
  let level = 5,
    id = testStudent.id;
  await page.route("**/api/v1/friend/me", (r) =>
    r.fulfill({ json: { id, level, username: "player", confirmed: true } }),
  );
  await page.goto("/dashboard");
  const event = async () => {
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/friend/me"),
    );
    await page.evaluate(() =>
      window.dispatchEvent(new Event("skillbattle:dashboard-invalidated")),
    );
    await response;
  };
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("qubira:level:e2e-app-user")),
    )
    .toBe("5");
  const pop = page.getByText(/Level up! You reached/);
  await expect(pop).toHaveCount(0);
  id = "other";
  level = 20;
  await event();
  await expect(pop).toHaveCount(0);
  id = testStudent.id;
  level = 6;
  await event();
  await expect(page.getByText(/You reached level 6/)).toBeVisible();
  await page.getByLabel("Dismiss celebration").click();
  await event();
  await expect(pop).toHaveCount(0);
});
