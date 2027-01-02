import { test, expect } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

// Run against a local app with the repository's test login if the proxy requires it.
// Never forward a compiler request. All responses here are fixtures.
const problem = {
  id: 42,
  title: "Sum of two integers",
  slug: "sum-of-integers",
  category: "Math",
  status: "unsolved",
  tags: ["Arithmetic"],
  metadata_status: "ready",
  metadata_warnings: [],
  difficulty: "easy",
  can_solve: true,
  has_hidden_tests: true,
  description: "Print the sum.",
  xp_reward: 100,
  starter_codes: { python: "print(8)", javascript: "console.log(8)" },
  samples: [
    { input: "3 5", output: "8" },
    { input: "3 2", output: "5" },
  ],
};
type ProblemFixture = {
  id: number;
  title?: string | null;
  slug: string;
  category?: string;
  status?: string;
  tags?: string[];
  metadata_status?: "ready" | "needs_repair";
  metadata_warnings?: string[];
  difficulty?: string;
  can_solve?: boolean;
  has_hidden_tests?: boolean;
  description?: string;
  xp_reward?: number;
  starter_codes?: Record<string, string>;
  samples?: Array<{ input: string; output: string; explanation?: string }>;
};
let currentProblem: ProblemFixture = problem;
const calls = {
  sample: 0,
  custom: 0,
  submit: 0,
  detail: 0,
  history: 0,
  sampleBodies: [] as Array<Record<string, unknown>>,
  customBodies: [] as Array<Record<string, unknown>>,
  submitBodies: [] as Array<Record<string, unknown>>,
  battlePosts: 0,
  queuePosts: 0,
};
let sampleResponseOverride:
  | ((samples: Array<{ input: string; output: string }>) => unknown)
  | null = null;
let sampleUnavailable = false;
let customResponseOverride: unknown | null = null;
let submissionMode: "normal" | "abort" = "normal";
let dashboardUnavailable = false;
let submissionResponse: Record<string, unknown> = {
  submission_id: 11,
  verdict: "Wrong Answer",
  evaluation_status: "evaluated",
  passed_tests: 1,
  total_tests: 3,
  failed_test_index: 1,
  execution_time: 15,
  memory_used: 0,
  memory_measured: false,
  xp_earned: 0,
  xp_status: "not_eligible",
  test_cases: [{ input: "never-show-this" }],
};
let historyEntries: unknown[] = [];

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname))
    throw new Error("Use the local fixture server.");
  currentProblem = problem;
  calls.sample = 0;
  calls.custom = 0;
  calls.submit = 0;
  calls.detail = 0;
  calls.history = 0;
  calls.sampleBodies.length = 0;
  calls.customBodies.length = 0;
  calls.submitBodies.length = 0;
  calls.battlePosts = 0;
  calls.queuePosts = 0;
  sampleResponseOverride = null;
  sampleUnavailable = false;
  customResponseOverride = null;
  submissionMode = "normal";
  dashboardUnavailable = false;
  submissionResponse = {
    submission_id: 11,
    verdict: "Wrong Answer",
    evaluation_status: "evaluated",
    passed_tests: 1,
    total_tests: 3,
    failed_test_index: 1,
    execution_time: 15,
    memory_used: 0,
    memory_measured: false,
    xp_earned: 0,
    xp_status: "not_eligible",
    test_cases: [{ input: "never-show-this" }],
  };
  historyEntries = [];
  await authenticateStudent(page);
  await page.route("**/*", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const reply = (json: unknown, status = 200) => route.fulfill({ status, json });
    if (path.endsWith("/practice/problems"))
      return reply({
        items: [problem],
        total: new URL(req.url()).searchParams.get("category") === "Math" ? (new URL(req.url()).searchParams.get("status") === "solved" ? 2 : 5) : 1,
        page: 1,
        page_size: 20,
        available_total: 1,
        needs_repair_total: 2,
        categories: ["Math"],
        topics: ["Arithmetic"],
      });
    if (path.endsWith("/practice/summary")) return reply({ solved: 0, attempted: 0, accuracy: null });
    if (path.endsWith("/api/v1/dashboard") && dashboardUnavailable) {
      return reply({ detail: "synthetic dashboard refresh failure" }, 503);
    }
    if (path.endsWith("/api/v1/practice/daily/start") || path.endsWith("/api/v1/practice/daily")) {
      return reply({
        available: true,
        challenge: { id: 8, title: "Daily addition", difficulty: "easy", category: "Math" },
        problem: currentProblem,
        streak: 2,
      });
    }
    if (path.endsWith("/api/v1/practice/recommendations")) {
      return reply({
        recommendations: [{
          id: "fixture-recommendation",
          type: "coding",
          title: "Recommended addition",
          category: "Math",
          difficulty: "easy",
          reason: "A local coding fixture.",
          href: "/practice/coding?problem=42",
        }],
        message: null,
      });
    }
    if (path.endsWith("/practice/problems/42")) {
      calls.detail++;
      return reply(currentProblem);
    }
    if (path.endsWith("/compiler/run")) {
      const body = req.postDataJSON();
      if (body.samples) {
        calls.sample++;
        calls.sampleBodies.push(body);
        const samples = Array.isArray(body.samples) ? body.samples : [];
        if (sampleUnavailable) return reply({ detail: "runner unavailable" }, 503);
        if (sampleResponseOverride) return reply(sampleResponseOverride(samples));
        return reply({
          status: "Wrong Answer",
          stdout: "",
          stderr: "",
          execution_time: 8,
          memory_used: 0,
          test_cases: samples.map(({ input, output }, index) => {
            const passed = index === 0 || input === output;
            return {
              input,
              expected_output: output,
              actual_output: passed ? output : "8",
              passed,
              status: passed ? "Success" : "Wrong Answer",
              execution_time: 8,
            };
          }),
        });
      }
      calls.custom++;
      calls.customBodies.push(body);
      if (customResponseOverride) return reply(customResponseOverride);
      return body.stdin === "offline"
        ? reply({}, 503)
        : reply({
            status: "Success",
            stdout: "input=" + body.stdin,
            stderr: "warning only",
            execution_time: 11,
            memory_used: 256,
          });
    }
    if (path.endsWith("/compiler/submit")) {
      calls.submit++;
      calls.submitBodies.push(req.postDataJSON());
      if (submissionMode === "abort") return route.abort();
      return reply(submissionResponse);
    }
    if (path.endsWith("/compiler/submissions/me")) {
      calls.history++;
      return reply(historyEntries);
    }
    if (req.method() === "POST" && /battle|matchmaking/.test(path)) {
      if (path.includes("matchmaking")) calls.queuePosts++;
      else calls.battlePosts++;
      return reply({ ok: true });
    }
    if (req.method() === "POST" && path.includes("/compiler/")) return route.abort();
    return route.fallback();
  });
});

test("filters survive opening and closing one problem", async ({ page }) => {
  await page.goto("/practice/coding");
  await page.getByLabel("Category", { exact: true }).selectOption("Math");
  const filtered = page.waitForResponse(r => {
    const url = new URL(r.url());
    return url.pathname.endsWith("/practice/problems") && url.searchParams.get("q") === "sum";
  });
  await page.getByLabel("Search coding problems").fill("sum");
  await filtered;
  await page.getByRole("button", { name: "Solve", exact: true }).click();
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await expect(page.getByRole("button", { name: "Solve", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Solve", exact: true })).toBeFocused();
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("Math");
  await expect(page.getByLabel("Search coding problems")).toHaveValue("sum");
  expect(calls.detail).toBe(1);
});

test("sample batch and submit have separate results", async ({ page }) => {
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText("1/2 examples passed")).toBeVisible();
  await page.getByRole("button", { name: /Case 2/ }).click();
  await expect(page.getByText("Actual Output", { exact: true })).toBeVisible();
  await expect(page.getByText("8", { exact: true })).toBeVisible();
  expect(calls.sampleBodies[0].samples).toEqual(problem.samples);
  expect(calls.sample).toBe(1);
  await page.getByRole("button", { name: "Submit Solution" }).evaluate((b) => {
    (b as HTMLButtonElement).click();
    (b as HTMLButtonElement).click();
  });
  await expect(page.getByText(/First failure at test 2/)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("never-show-this");
  expect(calls.submit).toBe(1);
});

test("mobile custom input and runner outage", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Problem Description" }).click();
  await page.getByRole("button", { name: "Use as input" }).first().click();
  const input = page.getByLabel("Custom standard input");
  await expect(input).toHaveValue("3 5");
  await page.getByRole("button", { name: "Run Input" }).click();
  await expect(page.getByText("input=3 5")).toBeVisible();
  await expect(page.getByText("Custom run complete")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("256 MB");
  await page.getByRole("button", { name: "Custom Input" }).click();
  await input.fill("offline");
  await page.getByRole("button", { name: "Run Input" }).click();
  await expect(page.getByText(/code runner is unavailable/)).toBeVisible();
  expect(calls.custom).toBe(2);
  expect(calls.submit).toBe(0);
});

test("a blank saved draft stays blank until reset", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skillbattle_draft_user_e2e-app-user_task_42:python", ""));
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeDisabled();
  page.once("dialog", (d) => d.accept());
  await page.getByTitle("Reset to starter template").click();
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeEnabled();
});

test("public-only examples preserve empty input and output and remain runnable", async ({ page }) => {
  currentProblem = {
    ...problem,
    title: "Echo input",
    description: "Return the input unchanged, including empty input.",
    has_hidden_tests: false,
    samples: [
      { input: "", output: "", explanation: "The empty string remains empty." },
      { input: "Hello\n", output: "Hello\n", explanation: "The input is returned unchanged." },
    ],
  };
  await page.goto("/practice/coding?problem=42");
  await expect(
    page.getByText("No hidden grading tests are configured. You can run public examples, but submissions are unavailable."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText("2/2 examples passed")).toBeVisible();
  expect(calls.sample).toBe(1);
});

test("hidden-only and no-case problems reveal no tests and expose only permitted actions", async ({ page }) => {
  currentProblem = { ...problem, samples: [], has_hidden_tests: true };
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("heading", { name: "Examples" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Run Input" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeEnabled();
  await expect(page.locator("body")).not.toContainText("never-show-this");

  currentProblem = { ...problem, samples: [], has_hidden_tests: false };
  await page.goto("/practice/coding?problem=42");
  await expect(
    page.getByText("No hidden grading tests are configured. You can run public examples, but submissions are unavailable."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Input" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();
});

test("missing title or statement remains explained and cannot be run or submitted", async ({ page }) => {
  currentProblem = {
    ...problem,
    title: null,
    can_solve: false,
    metadata_status: "needs_repair",
    metadata_warnings: ["The title is missing or is an internal import label."],
    samples: [{ input: "3 5", output: "8" }],
  };
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("heading", { name: "Metadata repair required", level: 2 })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "title is missing" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();

  currentProblem = {
    ...problem,
    title: "Known title with no statement",
    description: "",
    can_solve: false,
    metadata_status: "needs_repair",
    metadata_warnings: ["The problem statement is placeholder content."],
  };
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("heading", { name: "Known title with no statement", level: 2 })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "statement is placeholder" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();
});

test("older detail responses without eligibility fields fail closed with an explanation", async ({ page }) => {
  currentProblem = {
    id: 42,
    title: "Older API problem",
    slug: "older-api-problem",
    category: "Math",
    difficulty: "easy",
    status: "unsolved",
    xp_reward: 100,
  };
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("alert").filter({ hasText: "eligibility could not be verified" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Input" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();
});

test("valid older responses without a grading flag retain their existing actions", async ({ page }) => {
  const { has_hidden_tests: _hasHiddenTests, ...olderProblem } = problem;
  currentProblem = olderProblem;
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Tests" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeEnabled();
});

test("zero, one, four, and five examples use exact ordered request batches", async ({ page }) => {
  currentProblem = { ...problem, samples: [] };
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByRole("button", { name: "Run Input" })).toBeEnabled();
  await page.getByRole("button", { name: "Run Input" }).click();
  await expect(page.getByText("Custom run complete")).toBeVisible();
  expect(calls.sample).toBe(0);
  expect(calls.customBodies[0]).toMatchObject({
    stdin: "",
    custom_input: true,
    source_code: expect.any(String),
  });
  expect(calls.submit).toBe(0);

  for (const count of [1, 4, 5]) {
    currentProblem = {
      ...problem,
      samples: Array.from({ length: count }, (_, index) => ({
        input: `case-${index + 1}`,
        output: `case-${index + 1}`,
      })),
    };
    await page.goto("/practice/coding?problem=42");
    const requestsBefore = calls.sample;
    const run = page.getByRole("button", { name: "Run Tests" });
    if (count === 1) {
      await run.evaluate((button) => {
        (button as HTMLButtonElement).click();
        (button as HTMLButtonElement).click();
      });
    } else {
      await run.click();
    }
    await expect(page.getByText(`${count}/${count} examples passed`)).toBeVisible();
    expect(calls.sample - requestsBefore).toBe(Math.ceil(count / 4));
    const batches = calls.sampleBodies.slice(requestsBefore);
    expect(batches.map((batch) => (batch.samples as unknown[]).length)).toEqual(
      count <= 4 ? [count] : [4, 1],
    );
    expect(batches.flatMap((batch) => batch.samples as Array<{ input: string }>).map((row) => row.input))
      .toEqual(Array.from({ length: count }, (_, index) => `case-${index + 1}`));
  }
  expect(calls.submit).toBe(0);
});

test("partial execution reports unrun cases and runner outages do not leave stale results", async ({ page }) => {
  currentProblem = {
    ...problem,
    samples: Array.from({ length: 4 }, (_, index) => ({
      input: `input-${index + 1}`,
      output: `output-${index + 1}`,
    })),
  };
  sampleResponseOverride = (samples) => ({
    status: "Runtime Error",
    stdout: "",
    stderr: "runtime failed",
    execution_time: 12,
    memory_measured: false,
    test_cases: samples.slice(0, 2).map((sample, index) => ({
      input: sample.input,
      expected_output: sample.output,
      actual_output: index === 0 ? sample.output : "",
      passed: index === 0,
      status: index === 0 ? "Success" : "Runtime Error",
      error: index === 0 ? undefined : "runtime failed",
      execution_time: 12,
    })),
  });
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText(/Runtime Error · 1\/4 examples passed · 2 not run/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Case 3 Not run/ })).toBeVisible();
  expect(calls.sample).toBe(1);

  sampleUnavailable = true;
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText("Run unavailable · 0/4 examples passed · 4 not run")).toBeVisible();
  await expect(page.getByRole("button", { name: /Case 1 Not run/ })).toBeVisible();
  expect(calls.submit).toBe(0);
});

test("custom input preserves exact stdin, labels warning stderr, and clears unrelated results", async ({ page }) => {
  currentProblem = {
    ...problem,
    samples: [{ input: "3 5", output: "8" }],
  };
  customResponseOverride = {
    status: "Success",
    stdout: "first line\nsecond line\n",
    stderr: "warning only",
    execution_time: 11,
    memory_measured: false,
  };
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText("1/1 examples passed")).toBeVisible();

  await page.getByRole("button", { name: "Custom Input" }).click();
  const input = page.getByLabel("Custom standard input");
  await input.fill("alpha\nbeta\n");
  await page.getByRole("button", { name: "Run Input" }).click();
  await expect(page.getByText("stderr (warning):")).toBeVisible();
  await expect(page.getByText("Memory not measured")).toBeVisible();
  await expect(page.getByText("first line\nsecond line\n")).toBeVisible();
  expect(calls.customBodies[0]).toMatchObject({
    stdin: "alpha\nbeta\n",
    custom_input: true,
  });
  expect(calls.customBodies[0]).not.toHaveProperty("samples");
  expect(calls.submit).toBe(0);

  await page.getByRole("button", { name: "Results" }).click();
  await expect(page.getByRole("button", { name: "Results" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).not.toContainText("Custom run complete");
  await expect(page.getByRole("button", { name: /Case 1 Not run/ })).toBeVisible();
});

test("custom compilation failure is visible and the editor remains usable", async ({ page }) => {
  customResponseOverride = {
    status: "Compilation Error",
    stdout: "",
    stderr: "synthetic compile failure",
    execution_time: 3,
    memory_measured: false,
  };
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Custom Input" }).click();
  await page.getByRole("button", { name: "Run Input" }).click();
  await expect(page.getByText("compilation error")).toBeVisible();
  await expect(page.getByText("synthetic compile failure")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run Input" })).toBeEnabled();
  expect(calls.submit).toBe(0);
});

test("Submit renders server verdicts, exact counts, pending state, and reward", async ({ page }) => {
  const verdicts = [
    { verdict: "Accepted", passed_tests: 3, total_tests: 3, failed_test_index: null, xp_earned: 150, xp_status: "granted" },
    { verdict: "Wrong Answer", passed_tests: 1, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Compilation Error", passed_tests: 0, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Runtime Error", passed_tests: 0, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Time Limit Exceeded", passed_tests: 0, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Memory Limit Exceeded", passed_tests: 0, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Output Limit Exceeded", passed_tests: 0, total_tests: 3, failed_test_index: 0, xp_earned: 0, xp_status: "not_eligible" },
    { verdict: "Pending", passed_tests: 0, total_tests: 3, failed_test_index: null, xp_earned: 0, xp_status: "pending", evaluation_status: "pending" },
  ];

  for (const verdict of verdicts) {
    submissionResponse = {
      submission_id: 11,
      evaluation_status: "evaluated",
      execution_time: 15,
      memory_used: 0,
      memory_measured: false,
      test_cases: [{ input: "never-show-this" }],
      ...verdict,
    };
    await page.goto("/practice/coding?problem=42");
    await page.getByRole("button", { name: "Submit Solution" }).click();
    if (verdict.verdict === "Accepted") {
      await expect(page.getByText("Challenge accepted. 150 XP was awarded and saved.")).toBeVisible();
      await expect(page.getByText("Accepted · 3/3 tests passed")).toBeVisible();
    } else if ("evaluation_status" in verdict && verdict.evaluation_status === "pending") {
      await expect(page.getByText("Evaluation pending")).toBeVisible();
      await expect(page.getByText("This submission is still being evaluated.")).toBeVisible();
    } else {
      await expect(page.getByText(new RegExp(`${verdict.verdict} · ${verdict.passed_tests}/3 tests passed`))).toBeVisible();
      await expect(page.getByText(/First failure at test 1/)).toBeVisible();
    }
    await expect(page.locator("body")).not.toContainText("never-show-this");
  }
  expect(calls.submit).toBe(verdicts.length);
  expect(calls.submitBodies.every((body) => body.problem_id === 42)).toBe(true);
  expect(calls.sample).toBe(0);
});

test("an interrupted submit checks history before allowing a retry", async ({ page }) => {
  submissionMode = "abort";
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Submit Solution" }).click();
  await expect(page.getByText("Submission outcome unknown")).toBeVisible();
  const checkHistory = page.getByRole("button", { name: "Check submission history" });
  await expect(checkHistory).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeDisabled();

  historyEntries = [{
    id: 27,
    problem_id: 42,
    verdict: "Wrong Answer",
    passed_tests: 1,
    total_tests: 3,
    submitted_at: "2026-01-01T00:00:00",
    source_code: "user-owned history source",
  }];
  await checkHistory.click();
  await expect(page.getByText(/Most recent recorded attempt #27: Wrong Answer · 1\/3 tests passed/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit Solution" })).toBeEnabled();
  expect(calls.submit).toBe(1);
  expect(calls.history).toBe(1);
  expect(calls.sample).toBe(0);
});

test("a failed dashboard refresh cannot reverse an accepted submission or reward", async ({ page }) => {
  dashboardUnavailable = true;
  submissionResponse = {
    submission_id: 11,
    verdict: "Accepted",
    evaluation_status: "evaluated",
    passed_tests: 3,
    total_tests: 3,
    failed_test_index: null,
    execution_time: 15,
    memory_used: 0,
    memory_measured: false,
    xp_earned: 150,
    xp_status: "granted",
  };
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Submit Solution" }).click();
  await expect(page.getByText("Challenge accepted. 150 XP was awarded and saved.")).toBeVisible();
  await expect(page.getByText("Accepted · 3/3 tests passed")).toBeVisible();
  expect(calls.submit).toBe(1);
});

test("practice run and submission return through the dashboard using local fixtures", async ({ page }) => {
  submissionResponse = {
    submission_id: 11,
    verdict: "Accepted",
    evaluation_status: "evaluated",
    passed_tests: 3,
    total_tests: 3,
    failed_test_index: null,
    execution_time: 15,
    memory_used: 0,
    memory_measured: false,
    xp_earned: 150,
    xp_status: "granted",
  };
  await page.goto("/practice/coding");
  await page.getByText("Related pages", {exact:true}).click();
  await page
    .getByRole("navigation", { name: "Related pages" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("navigation", { name: "Main Navigation" })).toBeVisible();
  await page.goto("/practice/coding");
  await page.getByRole("button", { name: "Solve", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sum of two integers", level: 2 })).toBeVisible();
  await page.getByRole("button", { name: "Run Tests" }).click();
  await expect(page.getByText("1/2 examples passed")).toBeVisible();
  expect(calls.sample).toBe(1);
  expect(calls.submit).toBe(0);

  await page.getByRole("button", { name: "Submit Solution" }).click();
  await expect(page.getByText("Challenge accepted. 150 XP was awarded and saved.")).toBeVisible();
  await expect(page.getByText("Accepted · 3/3 tests passed")).toBeVisible();
  expect(calls.submit).toBe(1);

  await page
    .getByRole("navigation", { name: "More practice" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("navigation", { name: "Main Navigation" })).toBeVisible();
  await page.getByRole("link", { name: "Coding Practice", exact: true }).click();
  await expect(page).toHaveURL(/\/practice\/coding$/);
  await expect(page.getByRole("heading", { name: "Coding Practice", level: 1 })).toBeVisible();
  expect(calls.battlePosts).toBe(0);
  expect(calls.queuePosts).toBe(0);
  expect(calls.submit).toBe(1);
});

test("practice links load their canonical destinations without battle side effects", async ({ page }) => {
  await page.goto("/practice/coding?problem=42");
  const practiceHub = page.getByRole("link", { name: "Practice Hub" });
  const soloBattle = page.getByRole("link", { name: "Solo coding battle" });
  const battleArena = page.getByRole("link", { name: "Battle arena" });
  const dashboard = page.getByRole("link", { name: "Dashboard" });
  await expect(practiceHub).toHaveAttribute("href", "/practice");
  await expect(soloBattle).toHaveAttribute("href", "/battle/solo?mode=coding");
  await expect(battleArena).toHaveAttribute("href", "/battle");
  await expect(dashboard).toHaveAttribute("href", "/dashboard");

  await soloBattle.click();
  await expect(page).toHaveURL(/\/battle\/solo\?mode=coding$/);
  await expect(page.getByRole("button", { name: "Select MCQ", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Selected mode", exact: true })).toHaveAttribute("aria-pressed", "true");

  for (const path of ["/practice", "/dashboard", "/battle", "/battle/solo/coding"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).not.toContainText("404");
  }
  expect(calls.battlePosts).toBe(0);
  expect(calls.queuePosts).toBe(0);
  expect(calls.submit).toBe(0);
});

test("coding detail redirect and recommendations preserve the selected problem", async ({ page }) => {
  const redirected = await page.goto("/practice/coding/42");
  expect(redirected?.status()).toBe(200);
  await expect(page).toHaveURL(/\/practice\/coding\?problem=42/);
  await expect(page.getByRole("heading", { name: "Sum of two integers", level: 2 })).toBeVisible();

  await page.goto("/practice/recommendations");
  await page.getByRole("link", { name: "Start Practice" }).click();
  await expect(page).toHaveURL(/\/practice\/coding\?problem=42/);
  await expect(page.getByRole("heading", { name: "Sum of two integers", level: 2 })).toBeVisible();
  expect(calls.detail).toBeGreaterThan(0);
});

test("coding workspace remains usable at narrow, tablet, desktop, and landscape sizes", async ({ page }) => {
  currentProblem = {
    ...problem,
    title: "A deliberately very long coding problem title that must wrap without widening the page",
    description: "Long statement ".repeat(120),
    samples: [{ input: "long-input ".repeat(80), output: "long-output ".repeat(80) }],
  };

  for (const viewport of [
    { width: 320, height: 740 },
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1366, height: 900 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/practice/coding?problem=42");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "Exit assessment" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Run Tests" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit Solution" })).toBeVisible();
    if (viewport.width < 1024) {
      await page.getByRole("button", { name: "Problem Description" }).click();
      await expect(page.getByRole("heading", { name: "Description" })).toBeVisible();
      await page.getByRole("button", { name: "Code Editor & Console" }).click();
    }
    const consoleCollapse = page.getByRole("button", { name: "Collapse console" });
    await consoleCollapse.click();
    await expect(page.getByRole("button", { name: "Expand console" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Run Tests" })).toBeVisible();
  }
});

test("fullscreen state follows browser Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await expect(page.getByRole("button", { name: "Enter fullscreen" })).toBeVisible();
});

test("incomplete catalogue rows require opt-in and the choice survives reload", async ({ page }) => {
  function nextList() {
    return page.waitForResponse(r => new URL(r.url()).pathname.endsWith("/practice/problems"))
      .then(r => new URL(r.url()).searchParams.get("ready_only"));
  }
  const first = nextList();
  await page.goto("/practice/coding");
  expect(await first).toBe("true");
  const all = nextList();
  await page.getByRole("button",{name:"Include incomplete entries"}).click();
  expect(await all).toBeNull();
  const restored = nextList();
  await page.reload();
  expect(await restored).toBeNull();
  const ready = nextList();
  await page.getByRole("button",{name:"Show ready problems only"}).click();
  expect(await ready).toBe("true");
});

test("local Python batch runs both public examples without a judge or submission", async ({page}) => {
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button", {name:"Check all 2 examples"}).click();
  await expect(page.getByText(/Example 1 matches[\s\S]*Example 2 differs/)).toBeVisible({timeout:45000});
  expect([calls.sample,calls.custom,calls.submit]).toEqual([0,0,0]);
  await expect(page.getByRole("link", {name:/Ask Coach for a hint/})).toHaveAttribute("href","/coach?problem=42");
});

test("coach prompts are editable and exclude the editor draft", async ({page}) => {
  const requests: string[] = [];
  await page.route("**/coach/chat", async route => {
    requests.push(route.request().postDataJSON().message);
    await route.fulfill({json:{reply:"Start with the inputs."}});
  });
  await page.goto("/coach?problem=42");
  await page.getByRole("button",{name:"Suggest two edge cases"}).click();
  const input = page.getByLabel("Message AI Coach");
  await expect(input).toHaveValue(/Sum of two integers/);
  expect(requests).toHaveLength(0);
  await page.getByRole("button",{name:"Send question"}).click();
  await expect(page.getByText("Start with the inputs.")).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).not.toContain("print(8)");
});

test("mobile placement tools persist progress and distinguish JavaScript from Java", async ({page}) => {
  await page.setViewportSize({width:390, height:844});
  await page.goto("/placement-studio");
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await expect(page.getByText("Local storage ready",{exact:true})).toBeVisible();
  await page.getByLabel("Company",{exact:true}).fill("Campus Tech");
  await page.getByLabel("Role",{exact:true}).fill("Developer");
  await page.getByLabel("Next action date").fill("2028-04-12");
  await button("Add application").click();
  await page.getByLabel("Stage for Campus Tech").selectOption("Applied");
  await button("Skill check").click();
  await page.getByLabel("Job description").fill("JavaScript and SQL");
  await page.getByLabel("Your skills and projects").fill("Java");
  await expect(page.getByText("Missing from your text · JavaScript, SQL")).toBeVisible();
  await button("Add missing skills to revision").click();
  await button("Revision").click();
  await button("Remembered").first().click();
  await expect(page.getByText(/Next review ·/)).toBeVisible();
  await button("Aptitude").click();
  await button("Start sprint").click();
  for(let i=0;i<5;i++) await page.locator("fieldset button").first().click();
  await expect(page.getByText(/Review · [0-5]\/5/)).toBeVisible();
  await button("Interview").click();
  await page.getByLabel("Situation",{exact:true}).fill("Campus project");
  await expect(page.getByLabel("Situation",{exact:true})).toHaveValue("Campus project");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.reload();
  await expect(page.getByLabel("Situation",{exact:true})).toHaveValue("Campus project");
  await button("Applications").click();
  await expect(page.getByLabel("Stage for Campus Tech")).toHaveValue("Applied");
});

test("sidebar and mobile links preserve student navigation", async ({ page }) => {
  await page.setViewportSize({width:1366, height:800});
  await page.goto("/practice/coding");
  const nav = page.getByRole("navigation", {name:"Main Navigation"});
  await expect(nav.getByRole("link",{name:"Placement Studio",exact:true})).toHaveAttribute("href","/placement-studio");
  await nav.getByRole("link",{name:"Placement Studio"}).click();
  await expect(page.getByRole("heading",{name:"Placement Studio"})).toBeVisible();
  await page.setViewportSize({width:360,height:740});
  await page.getByRole("button",{name:"Open navigation menu",exact:true}).click();
  const drawer = page.getByRole("dialog",{name:"Navigation menu"});
  await drawer.getByRole("link",{name:"Coding Practice",exact:true}).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/practice\/coding/);
});

test("company drills keep graded submissions and catalogue records separate", async ({page}) => {
  await page.goto("/practice/coding");
  await page.getByText("Company practice · 9 coding drills",{exact:false}).first().click();
  await expect(page.locator('a[href*="drill="]')).toHaveCount(9);
  await page.getByRole("link",{name:/Peak shift count/}).click();
  await expect(page.getByRole("button",{name:"Practice only"})).toBeDisabled();
  await page.getByRole("button",{name:"Run Tests"}).click();
  await expect(page.getByText("1/4 examples passed")).toBeVisible();
  expect(calls.sampleBodies[0].samples).toEqual([
    {input:"4\n4 9 2 9",output:"2"}, {input:"1\n0",output:"1"},
    {input:"3\n3 3 3",output:"3"}, {input:"5\n0 8 5 8 8",output:"3"},
  ]);
  await page.reload();
  await expect(page.getByRole("button",{name:"Practice only"})).toBeDisabled();
  expect([calls.detail,calls.submit]).toEqual([0,0]);
});

test("show first differing character and reuse only public input", async ({page}) => {
  currentProblem = {...problem,samples:[{input:"3 5",output:"8"},{input:"2 4",output:"6"}]};
  sampleResponseOverride = samples => ({
    status:"Wrong Answer", stdout:"",stderr:"",execution_time:1,memory_measured:false,
    test_cases:samples.map((s,i)=>({input:s.input, expected_output:s.output,actual_output:i ? "7" : "8",passed:!i,status:i?"Wrong Answer":"Success",execution_time:1}))
  });
  await page.goto("/practice/coding?problem=42");
  await page.getByRole("button",{name:"Run Tests"}).click();
  await page.getByRole("button",{name:/First failure/}).click();
  await expect(page.getByText(/First difference · line 1, column 1/)).toBeVisible();
  await page.getByRole("button",{name:"Edit this input"}).click();
  await page.getByRole("button",{name:"Run Input"}).click();
  await expect.poll(()=>calls.customBodies[0]?.stdin).toBe("2 4");
  expect(calls.submit).toBe(0);
});

test("a sleeping judge recovers without replaying a run or submit", async ({page}) => {
  let checks=0;
  await page.route("**/compiler/health", route => ++checks===1 ?
    route.fulfill({status:503,json:{languages:{python:{available:false,reason:"worker_unavailable"}}}}) :
    route.fulfill({json:{languages:{python:{available:true}}}}));
  await page.goto("/practice/coding?problem=42");
  await expect(page.getByText("Runner ready",{exact:true})).toBeVisible({timeout:15000});
  expect([checks,calls.sample,calls.submit]).toEqual([2,0,0]);
});

test("mobile learning path uses real filters, switches tracks and opens revision", async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.goto("/practice");
  await page.getByText("Study plan, progress and recommendations").click();
  const path = page.getByRole("region", {name:"Personal study path"});
  await expect(path.getByText("2 of 5 ready problems solved")).toBeVisible({timeout:30000});
  await expect(path.getByRole("link",{name:"Practise Math"})).toHaveAttribute("href","/practice/coding?problem=42");
  await path.getByRole("button",{name:"Amazon"}).click();
  await expect(path.getByRole("link",{name:/Warehouse records/})).toHaveAttribute("href","/practice/coding?drill=warehouse-records");
  expect(await path.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
  await path.getByRole("link",{name:/Revision queue/}).click();
  await expect(page.getByRole("heading",{name:"Revision queue"})).toBeVisible({timeout:30000});
  expect(calls.submit + calls.battlePosts + calls.queuePosts).toBe(0);
});

test("simple practice and battle choices stay usable at mobile and desktop widths", async ({page}) => {
  for (const width of [360, 1440]) {
    await page.setViewportSize({width, height: 800});
    for (const [path, label, links] of [
      ["/practice", "Choose your practice", ["/practice/coding", "/practice/mcq"]],
      ["/battle", "Choose a battle", ["/battle/solo", "/battle/lobby", "/battle/round?track=Aptitude"]],
    ] as const) {
      await page.goto(path);
      const choices = page.getByRole("navigation", {name: label});
      await expect(choices.getByRole("link")).toHaveCount(links.length);
      for (const [i, href] of links.entries()) {
        await expect(choices.getByRole("link").nth(i)).toHaveAttribute("href", href);
      }
      expect(await choices.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  }
});

test("quick practice filters are reflected in the coding URL", async ({page}) => {
  await page.goto("/practice/coding");
  await page.getByRole("button", {name: /easy · unsolved/i}).click();
  await expect(page.getByLabel("Difficulty", {exact:true})).toHaveValue("easy");
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page).toHaveURL(/status=unsolved/);
  await page.getByRole("button", {name:"Clear filters"}).click();
  await expect(page.getByLabel("Difficulty", {exact:true})).toHaveValue("");
});

test("coding editor accepts input without an external CDN", async ({page}) => {
  await page.route("https://cdn.jsdelivr.net/**", route => route.abort());
  const loaded = page.waitForResponse(r => new URL(r.url()).pathname === "/qubira-editor/vs/loader.js" && r.ok());
  await page.goto("/practice/coding?problem=42");
  await loaded;
  const editor = page.locator(".monaco-editor").first();
  await expect(editor).toBeVisible({ timeout: 20000 });
  await editor.locator(".view-lines").click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("print(712)");
  await expect(editor.locator(".view-lines")).toHaveText("print(712)");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(".monaco-editor .view-lines").first()).toHaveText("print(712)", { timeout: 20_000 });
  expect(calls.submit).toBe(0);
});

test("a first aptitude sprint survives a reload on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/placement-studio");
  await expect(page.getByText("Local storage ready", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Aptitude", exact: true }).click();
  await page.getByRole("button", { name: "Start sprint", exact: true }).click();
  for (let i = 0; i < 5; i++) {
    await page.locator("fieldset button").first().click();
  }
  const score = page.getByText(/Recent scores out of five · [0-5]$/);
  await expect(score).toBeVisible();
  const recordedScore = await score.innerText();
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Aptitude", exact: true }).click();
  await expect(score).toHaveText(recordedScore);
});
