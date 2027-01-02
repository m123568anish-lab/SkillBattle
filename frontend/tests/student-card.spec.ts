import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

for (const width of [360, 1366]) {
  test("student identity comes first and fits " + width, async ({ page }) => {
    await authenticateStudent(page);
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/dashboard");
    const card = page.getByRole("region", { name: "Student overview" });
    await expect(
      card.getByRole("heading", { name: "E2E Student" }),
    ).toBeVisible();
    await expect(card.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await expect(card.getByRole("link")).toHaveCount(5);
    expect(
      await card.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.getBoundingClientRect().bottom <=
            document.querySelector("#placement-start")!.getBoundingClientRect()
              .top,
      ),
    ).toBeTruthy();
  });
}
test("postponing applies only to this release and refreshing is explicit", async ({
  page,
}) => {
  const release = await (await page.request.get("/release.json")).json();
  test.skip(!release.build, "Requires a deployment ID");
  await authenticateStudent(page);
  await page.setViewportSize({ width: 390, height: 844 });
  let build = "mock-release-one";
  await page.route("**/release.json", (r) => r.fulfill({ json: { build } }));
  await page.goto("/dashboard");
  const notice = page.getByRole("button", { name: "Update Qubira" });
  await expect(notice).toHaveText("Update");
  await expect(page.getByText("Refresh now")).toHaveCount(0);
  const dock = await page.locator(".qb-dock").boundingBox();
  const pill = await notice.boundingBox();
  expect(pill!.y + pill!.height).toBeLessThan(dock!.y);
  page.once("dialog", dialog => dialog.dismiss());
  await notice.click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await page.getByRole("region", { name: "Student overview" }).waitFor();
  await expect(notice).toHaveCount(0);
  build = "mock-release-two";
  await page.goto("/battle/round?track=Aptitude");
  await page.locator(".apt-option").first().click();
  await expect(notice).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await Promise.all([
    page.waitForEvent("framenavigated", (f) => f === page.mainFrame()),
    notice.click(),
  ]);
});
