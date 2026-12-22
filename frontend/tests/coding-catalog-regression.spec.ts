import { expect, test, type Page, type Route } from "@playwright/test";
import { authenticateStudent } from "./fixtures/authenticated-student";

type CatalogProblem = {
  id: number;
  title: string;
  slug: string;
  difficulty: string;
  category: string;
  xp_reward: number;
  status: "solved" | "attempted" | "unsolved";
  tags: string[];
  metadata_status: "ready";
  metadata_warnings: string[];
  can_solve: boolean;
};

function fixtures(): CatalogProblem[] {
  const rows: CatalogProblem[] = [];
  for (let index = 0; index < 25; index++) {
    rows.push({
      id: 1000 + index,
      title: `Needle navigation ${index + 1}`,
      slug: `needle-navigation-${index + 1}`,
      difficulty: "easy",
      category: "Math",
      xp_reward: 10,
      status: "unsolved",
      tags: ["Arithmetic"],
      metadata_status: "ready",
      metadata_warnings: [],
      can_solve: true,
    });
  }
  for (let index = 0; index < 10; index++) {
    rows.push({
      id: 1100 + index,
      title: `Routine math ${index + 1}`,
      slug: `routine-math-${index + 1}`,
      difficulty: "easy",
      category: "Math",
      xp_reward: 10,
      status: "solved",
      tags: ["Arithmetic"],
      metadata_status: "ready",
      metadata_warnings: [],
      can_solve: true,
    });
  }
  for (let index = 0; index < 10; index++) {
    rows.push({
      id: 1200 + index,
      title: `Routine graph ${index + 1}`,
      slug: `routine-graph-${index + 1}`,
      difficulty: "medium",
      category: "Math",
      xp_reward: 10,
      status: "attempted",
      tags: ["Graphs"],
      metadata_status: "ready",
      metadata_warnings: [],
      can_solve: true,
    });
  }
  for (let index = 0; index < 10; index++) {
    rows.push({
      id: 1300 + index,
      title: `Routine text ${index + 1}`,
      slug: `routine-text-${index + 1}`,
      difficulty: "hard",
      category: "Strings",
      xp_reward: 10,
      status: "unsolved",
      tags: ["Text"],
      metadata_status: "ready",
      metadata_warnings: [],
      can_solve: true,
    });
  }
  return rows;
}

function responseFor(rows: CatalogProblem[], url: URL) {
  const params = url.searchParams;
  const q = params.get("q")?.trim().toLowerCase() ?? "";
  const difficulty = params.get("difficulty")?.toLowerCase() ?? "";
  const category = params.get("category")?.toLowerCase() ?? "";
  const topic = params.get("topic")?.toLowerCase() ?? "";
  const status = params.get("status") ?? "all";
  const filtered = rows.filter((problem) => {
    const text = `${problem.title} ${problem.category} ${problem.tags.join(" ")}`.toLowerCase();
    return (
      (!q || text.includes(q)) &&
      (!difficulty || problem.difficulty === difficulty) &&
      (!category || problem.category.toLowerCase() === category) &&
      (!topic ||
        problem.category.toLowerCase() === topic ||
        problem.tags.some((tag) => tag.toLowerCase() === topic)) &&
      (status === "all" ||
        (status === "solved" && problem.status === "solved") ||
        (status === "attempted" && problem.status === "attempted") ||
        (status === "unsolved" && problem.status !== "solved"))
    );
  });
  if (params.get("sort_by") === "difficulty") {
    const rank = { easy: 1, medium: 2, hard: 3 } as Record<string, number>;
    filtered.sort((a, b) => (rank[a.difficulty] ?? 4) - (rank[b.difficulty] ?? 4) || b.id - a.id);
  } else {
    filtered.sort((a, b) => b.id - a.id);
  }
  const page = Number(params.get("page") || 1);
  const pageSize = Number(params.get("page_size") || 20);
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    page_size: pageSize,
    categories: ["Graphs", "Math", "Strings"],
    topics: ["Arithmetic", "Graphs", "Text"],
    available_total: rows.length,
    needs_repair_total: 0,
  };
}

async function installRoutes(page: Page) {
  let rows = fixtures();
  const calls = { list: [] as URL[], summary: 0, details: 0 };
  let summaryFailures = 0;
  let listFailures = 0;
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/practice/problems") && request.method() === "GET") {
      calls.list.push(url);
      if (listFailures > 0) {
        listFailures--;
        return route.fulfill({ status: 503, json: { detail: "fixture list failure" } });
      }
      return route.fulfill({ json: responseFor(rows, url) });
    }
    if (url.pathname.endsWith("/practice/summary")) {
      calls.summary++;
      if (summaryFailures > 0) {
        summaryFailures--;
        return route.fulfill({ status: 503, json: { detail: "fixture summary failure" } });
      }
      return route.fulfill({ json: { solved: 3, attempted: 5, accuracy: 60 } });
    }
    if (url.pathname.endsWith("/practice/problems/9999")) {
      calls.details++;
      return route.fulfill({ status: 404, json: { detail: "Practice problem not found" } });
    }
    const problemId = url.pathname.match(/\/practice\/problems\/(\d+)$/)?.[1];
    const problem = problemId ? rows.find((row) => row.id === Number(problemId)) : undefined;
    if (problem) {
      calls.details++;
      return route.fulfill({
        json: {
          ...problem,
          description: "Add the two values.",
          input_format: "Two integers.",
          output_format: "Their sum.",
          constraints: "",
          explanation: "",
          time_limit: 1,
          memory_limit: 128,
          starter_codes: { python: "print(0)" },
          samples: [{ input: "3 5", output: "8", explanation: "" }],
          has_hidden_tests: true,
        },
      });
    }
    return route.fallback();
  });
  return {
    calls,
    failSummaryResponses: (count: number) => (summaryFailures = count),
    failListResponses: (count: number) => (listFailures = count),
    setRows: (next: CatalogProblem[]) => (rows = next),
  };
}

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname))
    throw new Error("Use the local fixture server.");
  await authenticateStudent(page);
});

test("catalogue filters, sorting, pagination, clearing, and empty results use the list adapter", async ({ page }) => {
  const { calls } = await installRoutes(page);
  await page.goto("/practice/coding");
  await expect(page.getByText("55 problems", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("2 / 3")).toBeVisible();
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("page")).toBe("2");

  await page.getByLabel("Search coding problems").fill("Needle");
  await expect(page.getByText("25 problems", { exact: true })).toBeVisible({ timeout: 10_000 });
  await page.getByLabel("Category", { exact: true }).selectOption("Math");
  await page.getByLabel("Difficulty", { exact: true }).selectOption("easy");
  await page.getByLabel("Topic", { exact: true }).selectOption("Arithmetic");
  await page.getByRole("button", { name: "Unsolved", exact: true }).click();
  await page.getByLabel("Sort by").selectOption("difficulty");
  await expect(page.getByText("25 problems", { exact: true })).toBeVisible();
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("q")).toBe("Needle");
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("category")).toBe("Math");
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("difficulty")).toBe("easy");
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("topic")).toBe("Arithmetic");
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("status")).toBe("unsolved");
  await expect.poll(() => calls.list.at(-1)?.searchParams.get("sort_by")).toBe("difficulty");

  await page.getByLabel("Search coding problems").fill("no matching fixture");
  await expect(page.getByRole("heading", { name: "No problems match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("55 problems", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Search coding problems")).toHaveValue("");
  await expect(page.getByLabel("Difficulty", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Topic", { exact: true })).toHaveValue("");
});

test("filter state is URL-backed and survives Exit, Back, Forward, and refresh", async ({ page }) => {
  const { calls } = await installRoutes(page);
  await page.goto("/practice/coding");
  await page.getByLabel("Search coding problems").fill("Needle");
  await page.getByLabel("Category", { exact: true }).selectOption("Math");
  await page.getByLabel("Difficulty", { exact: true }).selectOption("easy");
  await page.getByLabel("Topic", { exact: true }).selectOption("Arithmetic");
  await page.getByRole("button", { name: "Unsolved", exact: true }).click();
  await page.getByLabel("Sort by").selectOption("difficulty");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("page")).toBe("2");

  await page.getByRole("button", { name: "Solve", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Needle navigation 5", level: 2 })).toBeVisible();
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  const expected = {
    q: "Needle",
    difficulty: "easy",
    category: "Math",
    topic: "Arithmetic",
    sort_by: "difficulty",
    status: "unsolved",
    page: "2",
  };
  await expect
    .poll(() => Object.fromEntries(new URL(page.url()).searchParams.entries()))
    .toEqual(expected);

  await page.goForward();
  await expect(page.getByRole("heading", { name: "Needle navigation 5", level: 2 })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await expect(page.getByLabel("Search coding problems")).toHaveValue("Needle");
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Needle navigation 5", level: 2 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Needle navigation 5", level: 2 })).toBeVisible();
  await page.getByRole("button", { name: "Exit assessment" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await expect
    .poll(() => Object.fromEntries(new URL(page.url()).searchParams.entries()))
    .toEqual(expected);
  expect(calls.details).toBeGreaterThanOrEqual(2);
});

test("a slower search reply cannot replace the latest query", async ({ page }) => {
  await installRoutes(page);
  let releaseSlow: () => void = () => {};
  let sawSlow: () => void = () => {};
  const slowSeen = new Promise<void>((resolve) => (sawSlow = resolve));
  const slowGate = new Promise<void>((resolve) => (releaseSlow = resolve));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith("/practice/problems") || url.searchParams.get("q") !== "slow")
      return route.fallback();
    sawSlow();
    await slowGate;
    try {
      await route.fulfill({ json: responseFor(fixtures().slice(0, 1), url) });
    } catch {
      // The client is expected to abort this obsolete request.
    }
  });
  await page.goto("/practice/coding");
  await page.getByLabel("Search coding problems").fill("slow");
  await slowSeen;
  await page.getByLabel("Search coding problems").fill("Needle");
  await expect(page.getByText("25 problems", { exact: true })).toBeVisible();
  releaseSlow();
  await expect(page.getByText("25 problems", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Needle navigation/ }).first()).toBeVisible();
  await expect(page.getByText("No problems match these filters")).toHaveCount(0);
});

test("summary failure stays unavailable and summary retry does not refetch the list", async ({ page }) => {
  const { calls, failSummaryResponses } = await installRoutes(page);
  failSummaryResponses(20);
  await page.goto("/practice/coding");
  await expect(page.getByRole("alert").filter({ hasText: "Progress could not be loaded" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator("section").getByText("55", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("—", { exact: true }).first()).toBeVisible();
  const listRequests = calls.list.length;
  failSummaryResponses(0);
  await page.getByRole("button", { name: "Retry progress" }).click();
  await expect(page.getByText("3", { exact: true }).first()).toBeVisible();
  await expect.poll(() => calls.summary).toBeGreaterThan(1);
  expect(calls.list).toHaveLength(listRequests);
});

test("list failure can be retried without refetching progress", async ({ page }) => {
  const { calls, failListResponses } = await installRoutes(page);
  failListResponses(20);
  await page.goto("/practice/coding");
  await expect(page.getByRole("alert").filter({ hasText: "Practice catalogue could not be loaded" })).toBeVisible();
  const summaryRequests = calls.summary;
  failListResponses(0);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("55 problems", { exact: true })).toBeVisible();
  await expect.poll(() => calls.list.length).toBeGreaterThan(1);
  expect(calls.summary).toBe(summaryRequests);
});

test("a disappearing last page is corrected in the URL and invalid IDs can be retried", async ({ page }) => {
  const { calls, setRows } = await installRoutes(page);
  await page.goto("/practice/coding?page=3");
  await expect.poll(() => calls.list.length).toBeGreaterThan(0);
  await expect(page.getByText("3 / 3")).toBeVisible();
  const initialListCount = calls.list.length;
  setRows(fixtures().slice(0, 40));
  await page.reload();
  await expect(page.getByText("2 / 2")).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => new URL(page.url()).searchParams.get("page")).toBe("2");
  expect(calls.list.length).toBeGreaterThan(initialListCount);

  await page.goto("/practice/coding?problem=9999&q=Needle&page=2");
  await expect(page.getByRole("alert").filter({ hasText: "no longer available" })).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => calls.details).toBe(2);
  await page.getByRole("button", { name: "Back to problems" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await expect(page.getByLabel("Search coding problems")).toHaveValue("Needle");
});
