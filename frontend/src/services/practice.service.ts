import api from "@/lib/api";

export type PracticeStatus = "solved" | "attempted" | "unsolved";

export interface PracticeProblem {
  id: number;
  title: string | null;
  slug: string;
  difficulty: string;
  category: string;
  xp_reward: number;
  status: PracticeStatus;
  tags: string[];
  metadata_status: "ready" | "needs_repair";
  metadata_warnings: string[];
  can_solve: boolean;
}

export interface PracticeProblemDetail extends PracticeProblem {
  description: string;
  input_format: string;
  output_format: string;
  constraints: string;
  explanation: string;
  time_limit: number;
  memory_limit: number;
  starter_codes: Record<string, string>;
  samples: Array<{ input: string; output: string; explanation: string }>;
  has_hidden_tests?: boolean;
}

export interface DailyPayload {
  available: boolean;
  reason?: string;
  challenge?: { id: number; title: string; difficulty: string; category: string };
  problem?: PracticeProblem;
  session?: { id: number; status: string; completed_at?: string; submission_id?: number };
  streak?: number;
  is_revision?: boolean;
}

export interface PracticeRecommendation {
  id: string;
  type: "coding";
  title: string;
  category: string;
  difficulty: string;
  reason: string;
  href: string;
}

export interface MCQQuestion {
  id: number;
  question: string;
  code_snippet: string | null;
  options: string[];
  concept: string;
  difficulty: string;
}

export interface MCQAnswerResult {
  correct: boolean;
  correct_index: number;
  explanation: string;
  xp_earned: number;
  already_solved: boolean;
}

export interface PublicCase {
  input: string;
  expected_output?: string;
  actual_output?: string;
  passed?: boolean;
  status?: string;
  execution_time?: number;
  memory_used?: number;
  error?: string;
}

export interface CompilerRunResult {
  status: string;
  stdout?: string;
  stderr?: string;
  execution_time?: number;
  memory_used?: number;
  test_cases?: PublicCase[];
}

export interface CompilerSubmitResult extends CompilerRunResult {
  xp_awarded?: number;
  xp_status?: string;
  submission_id?: number;
  verdict?: string;
  passed_tests?: number;
  total_tests?: number;
  failed_test_index?: number | null;
  evaluation_status?: string;
}

export interface SubmissionHistoryEntry {
  id: number;
  problem_id: number;
  verdict: string;
  passed_tests: number;
  total_tests: number;
  submitted_at?: string;
}

type RunResponse = {
  memory_measured?: boolean;
  status: string;
  stdout: string;
  stderr: string;
  execution_time: number;
  memory_used: number;
  test_cases?: PublicCase[];
};
type SubmitResponse = {
  memory_measured?: boolean;
  submission_id: number;
  verdict: string;
  passed_tests: number;
  total_tests: number;
  failed_test_index?: number | null;
  execution_time: number;
  memory_used: number;
  evaluation_status: string;
  xp_earned: number;
  xp_status: string;
};

export function compilerStatus(value: string): string {
  const key = typeof value === "string" ? value.trim().toLowerCase().replace(/[ -]+/g, "_") : "";
  return key === "success" ? "accepted" : key || "unknown";
}

function readRun(d: RunResponse): CompilerRunResult {
  if (!d || typeof d.status !== "string" || typeof d.stdout !== "string" || typeof d.stderr !== "string") {
    throw new Error("Invalid execution response.");
  }
  return {
    status: compilerStatus(d.status),
    stdout: d.stdout,
    stderr: d.stderr,
    execution_time: d.execution_time,
    memory_used: d.memory_measured ? d.memory_used : undefined,
    test_cases: Array.isArray(d.test_cases) ? d.test_cases : [],
  };
}

export const practiceService = {
  list: async (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    (
      await api.get<{
        items: PracticeProblem[];
        total: number;
        page: number;
        page_size: number;
        categories: string[];
        topics: string[];
        available_total: number;
        needs_repair_total: number;
      }>("/practice/problems", { params, signal })
    ).data,

  get: async (id: number, signal?: AbortSignal) =>
    (await api.get<PracticeProblemDetail>(`/practice/problems/${id}`, { signal })).data,

  summary: async () =>
    (await api.get<{ solved: number; attempted: number; accuracy: number | null }>("/practice/summary")).data,

  daily: async () => (await api.get<DailyPayload>("/practice/daily")).data,

  startDaily: async () => (await api.post<DailyPayload>("/practice/daily/start")).data,

  recommendations: async () =>
    (
      await api.get<{
        recommendations: PracticeRecommendation[];
        message: string | null;
      }>("/practice/recommendations")
    ).data,

  mcqQuestions: async (params: { count: number; difficulty?: string; topic?: string }) =>
    (await api.get<{ questions: MCQQuestion[] }>("/practice/mcq/questions", { params })).data,

  answerMcq: async (payload: { question_id: number; selected_index: number }) =>
    (await api.post<MCQAnswerResult>("/practice/mcq/answer", payload)).data,

  run: async (
    payload: {
      language: string;
      code: string;
      custom_input?: string;
      problem_id?: number;
    },
    signal?: AbortSignal,
  ): Promise<CompilerRunResult> => {
    const res = await api.post<RunResponse>(
      "/compiler/run",
      {
        language: payload.language,
        source_code: payload.code,
        stdin: payload.custom_input ?? "",
        custom_input: true,
      },
      { signal, timeout: 45000 },
    );
    return readRun(res.data);
  },

  runSamples: async (
    payload: {
      language: string;
      code: string;
      samples: Array<{ input: string; output: string }>;
    },
    signal?: AbortSignal,
  ): Promise<PublicCase[]> => {
    const { data } = await api.post<RunResponse>(
      "/compiler/run",
      {
        language: payload.language,
        source_code: payload.code,
        custom_input: false,
        samples: payload.samples.map(({ input, output }) => ({ input, output })),
      },
      { signal, timeout: 90000 },
    );
    const cases = readRun(data).test_cases;
    if (
      !cases?.length ||
      cases.length > payload.samples.length ||
      cases.some(
        (row, i) =>
          typeof row?.passed !== "boolean" ||
          row.input !== payload.samples[i].input ||
          row.expected_output !== payload.samples[i].output ||
          typeof row.actual_output !== "string" ||
          typeof row.status !== "string",
      )
    ) {
      throw new Error("Missing sample results.");
    }
    return cases;
  },

  submit: async (payload: {
    problem_id: number;
    language: string;
    code: string;
  }): Promise<CompilerSubmitResult> => {
    const { data: d } = await api.post<SubmitResponse>(
      "/compiler/submit",
      {
        problem_id: payload.problem_id,
        language: payload.language,
        source_code: payload.code,
      },
      { timeout: 120000 },
    );
    if (
      !d ||
      typeof d.verdict !== "string" ||
      !Number.isInteger(d.passed_tests) ||
      !Number.isInteger(d.total_tests) ||
      d.total_tests < 1 ||
      d.passed_tests < 0 ||
      d.passed_tests > d.total_tests ||
      (d.verdict === "Accepted" && d.passed_tests !== d.total_tests)
    ) {
      throw new Error("Invalid submission response.");
    }
    const accepted = d.verdict === "Accepted" && (d.evaluation_status ?? "evaluated") === "evaluated";
    // Retain passed/failed for existing callers. Only public examples have I/O.
    return {
      status: accepted ? "passed" : "failed",
      submission_id: d.submission_id,
      verdict: d.verdict,
      passed_tests: d.passed_tests,
      total_tests: d.total_tests,
      failed_test_index: d.failed_test_index ?? null,
      evaluation_status: d.evaluation_status ?? "evaluated",
      stdout: "",
      stderr: "",
      execution_time: d.execution_time,
      memory_used: d.memory_measured ? d.memory_used : undefined,
      xp_awarded: d.xp_earned,
      xp_status: d.xp_status,
      test_cases: [],
    };
  },

  latestSubmissionForProblem: async (problemId: number): Promise<SubmissionHistoryEntry | null> => {
    const { data } = await api.get<unknown>("/compiler/submissions/me");
    if (!Array.isArray(data)) throw new Error("Invalid submission history response.");

    for (const item of data) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (
        row.problem_id === problemId &&
        typeof row.id === "number" &&
        Number.isInteger(row.id) &&
        typeof row.verdict === "string" &&
        typeof row.passed_tests === "number" &&
        Number.isInteger(row.passed_tests) &&
        typeof row.total_tests === "number" &&
        Number.isInteger(row.total_tests)
      ) {
        return {
          id: row.id,
          problem_id: problemId,
          verdict: row.verdict,
          passed_tests: row.passed_tests,
          total_tests: row.total_tests,
          submitted_at: typeof row.submitted_at === "string" ? row.submitted_at : undefined,
        };
      }
    }

    return null;
  },
};
