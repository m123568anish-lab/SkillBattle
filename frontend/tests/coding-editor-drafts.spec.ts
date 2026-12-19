import { expect, test, type Page } from "@playwright/test";
import { authenticateStudent, testStudent } from "./fixtures/authenticated-student";

const userId = "e2e-app-user";
const draftKey = (accountId: string, problemId: number, language: string) =>
  `skillbattle_draft_user_${encodeURIComponent(accountId)}_task_${problemId}:${language}`;

const starters: Record<string, string> = {
  python: "# Python starter\nprint('python')\n",
  javascript: "// JavaScript starter\nconsole.log('javascript');\n",
  cpp: "#include <iostream>\n// C++ starter\nint main() { return 0; }\n",
  java: "// Java starter\npublic class Main { public static void main(String[] args) {} }\n",
};

function problem(id: number) {
  return {
    id,
    title: `Draft problem ${id}`,
    slug: `draft-problem-${id}`,
    difficulty: "easy",
    category: "Practice",
    xp_reward: 10,
    status: "unsolved",
    tags: ["Drafts"],
    metadata_status: "ready",
    metadata_warnings: [],
    can_solve: true,
    description: "Use this local fixture to verify draft persistence.",
    input_format: "",
    output_format: "",
    constraints: "",
    explanation: "",
    time_limit: 1,
    memory_limit: 128,
    starter_codes: starters,
    samples: [{ input: "3 5", output: "8", explanation: "" }],
    has_hidden_tests: true,
  };
}

async function setEditorCode(page: Page, code: string) {
  const editor = page.locator(".monaco-editor").first();
  await expect(editor).toBeVisible({ timeout: 30_000 });
  await editor.click();
  await page.keyboard.press("Control+A");
  if (code) await page.keyboard.insertText(code);
  else await page.keyboard.press("Backspace");
}

async function expectEditorText(page: Page, text: string) {
  await expect(page.locator(".monaco-editor .view-lines").first()).toContainText(text, {
    timeout: 30_000,
  });
}

async function installProblemRoutes(page: Page) {
  const rows = [problem(42), problem(43)];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/practice/problems") && request.method() === "GET") {
      return route.fulfill({
        json: {
          items: rows,
          total: rows.length,
          page: 1,
          page_size: 20,
          categories: ["Practice"],
          topics: ["Drafts"],
          available_total: rows.length,
          needs_repair_total: 0,
        },
      });
    }
    if (url.pathname.endsWith("/practice/summary")) {
      return route.fulfill({ json: { solved: 0, attempted: 0, accuracy: null } });
    }
    const match = url.pathname.match(/\/practice\/problems\/(\d+)$/);
    const selected = rows.find((row) => row.id === Number(match?.[1]));
    if (selected) return route.fulfill({ json: selected });
    return route.fallback();
  });
}

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname))
    throw new Error("Use the local fixture server.");
  await authenticateStudent(page);
  await installProblemRoutes(page);
});

test("the actual Monaco editor saves all languages immediately on switch and restores after reload and exit", async ({
  page,
}) => {
  await page.goto("/practice/coding?problem=42");
  await expectEditorText(page, "Python starter");
  const language = page.locator("select").first();

  const pythonCode = "print('python edit')";
  await setEditorCode(page, pythonCode);
  await language.selectOption("javascript");
  await expectEditorText(page, "JavaScript starter");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python"))).toBe(
    pythonCode,
  );

  const javascriptCode = "console.log('javascript edit')";
  await setEditorCode(page, javascriptCode);
  await language.selectOption("cpp");
  await expectEditorText(page, "C++ starter");
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "javascript")),
  ).toBe(javascriptCode);

  const cppCode = "int main() { return 42; }";
  await setEditorCode(page, cppCode);
  await language.selectOption("java");
  await expectEditorText(page, "Java starter");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "cpp"))).toBe(
    cppCode,
  );

  const javaCode = "public class Main { public static void main(String[] args) { } }";
  await setEditorCode(page, javaCode);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "java"))).toBe(
    javaCode,
  );
  await page.reload();
  await expectEditorText(page, javaCode);
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await page.getByRole("button", { name: "Solve", exact: true }).first().click();
  await expectEditorText(page, javaCode);
});

test("blank drafts remain blank and reset requires confirmation", async ({ page }) => {
  await page.addInitScript(
    ({ key }) => localStorage.setItem(key, ""),
    { key: draftKey(userId, 42, "python") },
  );
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeDisabled();
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python")),
  ).toBe("");

  await setEditorCode(page, "print('keep me')");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByTitle("Reset to starter template").click();
  await expectEditorText(page, "keep me");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTitle("Reset to starter template").click();
  await expectEditorText(page, "Python starter");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python"))).toBe(
    null,
  );
});

test("old unassigned drafts require explicit import and remain recoverable", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("skillbattle_draft_task_42:language", "python");
    localStorage.setItem("skillbattle_draft_task_42:python", "print('old python')");
    localStorage.setItem("skillbattle_draft_task_42:javascript", "console.log('old javascript')");
  });
  await page.goto("/practice/coding?problem=42");
  await expectEditorText(page, "Python starter");
  await expect(
    page.getByText("Older drafts on this browser are not linked to an account. Import only if they belong to you."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Import previous drafts for this account" }).click();
  await expectEditorText(page, "old python");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python"))).toBe(
    "print('old python')",
  );
  await expect(page.getByRole("button", { name: "Import previous drafts for this account" })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("skillbattle_draft_task_42:python"))).toBe(
    "print('old python')",
  );
  await page.locator("select").first().selectOption("javascript");
  await expectEditorText(page, "old javascript");
});

test("drafts are isolated between signed-in users in the same browser", async ({ page }) => {
  let activeUserId = "account-one";
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { ...testStudent, id: activeUserId } }),
  );
  await page.goto("/practice/coding?problem=42");
  await expectEditorText(page, "Python starter");
  await setEditorCode(page, "print('account one')");
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey("account-one", 42, "python")),
  ).toBe("print('account one')");

  activeUserId = "account-two";
  await page.reload();
  await expectEditorText(page, "Python starter");
  await expect(page.locator(".monaco-editor .view-lines")).not.toContainText("account one");
  await setEditorCode(page, "print('account two')");
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey("account-two", 42, "python")),
  ).toBe("print('account two')");

  activeUserId = "account-one";
  await page.reload();
  await expectEditorText(page, "account one");
});

test("editing remains available and reports an error when browser draft storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem;
    const setItem = Storage.prototype.setItem;
    const removeItem = Storage.prototype.removeItem;
    const draftKey = (key: string) =>
      key.startsWith("skillbattle_draft_user_") || key.startsWith("skillbattle_draft_task_");
    Storage.prototype.getItem = function (key) {
      if (draftKey(key)) throw new DOMException("Storage blocked", "SecurityError");
      return getItem.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (draftKey(key)) throw new DOMException("Storage blocked", "SecurityError");
      return setItem.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (draftKey(key)) throw new DOMException("Storage blocked", "SecurityError");
      return removeItem.call(this, key);
    };
  });
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByText("Storage unavailable · copy your code")).toBeVisible();
  await setEditorCode(page, "print('still editable')");
  await expectEditorText(page, "still editable");
  await expect(page.getByText("Storage unavailable · copy your code")).toBeVisible();
});

test("a late accepted submission cannot clear a newer Monaco edit", async ({ page }) => {
  let releaseSubmission: () => void = () => {};
  let markStarted: () => void = () => {};
  const submissionStarted = new Promise<void>((resolve) => (markStarted = resolve));
  const submissionGate = new Promise<void>((resolve) => (releaseSubmission = resolve));
  await page.route("**/api/v1/compiler/submit", async (route) => {
    markStarted();
    await submissionGate;
    await route.fulfill({
      json: {
        submission_id: 501,
        verdict: "Accepted",
        passed_tests: 1,
        total_tests: 1,
        failed_test_index: null,
        execution_time: 1,
        memory_used: 0,
        memory_measured: false,
        evaluation_status: "evaluated",
        xp_earned: 0,
        xp_status: "not_eligible",
      },
    });
  });
  await page.goto("/practice/coding?problem=42");
  await setEditorCode(page, "print('submitted version')");
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python")),
  ).toBe("print('submitted version')");
  await page.getByRole("button", { name: "Submit Solution" }).click();
  await submissionStarted;
  await setEditorCode(page, "print('newer edit')");
  await expect.poll(() =>
    page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python")),
  ).toBe("print('newer edit')");
  releaseSubmission();
  await expect(page.getByText(/Challenge accepted/)).toBeVisible();
  await expectEditorText(page, "newer edit");
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python"))).toBe(
    "print('newer edit')",
  );
});

test("switching problems keeps their drafts separate", async ({ page }) => {
  await page.goto("/practice/coding?problem=42");
  await expectEditorText(page, "Python starter");
  await setEditorCode(page, "print('problem 42')");
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await page.getByRole("button", { name: "Solve", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Draft problem 43", level: 2 })).toBeVisible();
  await expectEditorText(page, "Python starter");
  await setEditorCode(page, "print('problem 43')");
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await page.getByRole("button", { name: "Solve", exact: true }).first().click();
  await expectEditorText(page, "problem 42");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 42, "python"))).toBe(
    "print('problem 42')",
  );
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), draftKey(userId, 43, "python"))).toBe(
    "print('problem 43')",
  );
});
