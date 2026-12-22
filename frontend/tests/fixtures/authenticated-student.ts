import type { Page } from "@playwright/test";
import type { DashboardResponse } from "@/types/dashboard";

export const testStudent = {
  id: "e2e-app-user",
  email: "student@example.com",
  username: "e2e_student",
  full_name: "E2E Student",
  role: "student",
  account_type: "STUDENT" as const,
  resolved_role: "student" as const,
  is_verified: true,
  onboarding_completed: true,
};

const emptyDashboard = {
  user: testStudent,
  stats: {
    xp: 0,
    level: 1,
    next_level_xp: 100,
    xp_to_next_level: 100,
    level_progress_percent: 0,
    streak: 0,
    longest_streak: 0,
    rating: 0,
    battles_played: 0,
    battles_completed: 0,
    battles_won: 0,
    battles_lost: 0,
    practice_attempted: 0,
    practice_completed: 0,
    practice_tasks_completed: 0,
    daily_challenge_completed: false,
  },
  weekly_activity: [],
  achievements: [],
  ai_recommendation: null,
  daily_challenge: null,
};

export async function authenticateStudent(
  page: Page,
  options: {
    role?: string;
    accountType?: "STUDENT" | "COLLEGE" | "COMPANY";
    requestedRole?: string | null;
    resolvedRole?: "student" | "college" | "company" | "admin" | null;
    status?: string;
    isSuperuser?: boolean;
    dashboard?: Partial<DashboardResponse>;
    onboardingCompleted?: boolean;
    includePracticeProblem?: boolean;
    onStudentDashboardRequest?: () => void;
  } = {},
) {
  const user = {
    ...testStudent,
    role: options.role ?? testStudent.role,
    account_type: options.accountType ?? testStudent.account_type,
    requested_role: options.requestedRole ?? null,
    resolved_role: options.resolvedRole !== undefined
      ? options.resolvedRole
      : testStudent.resolved_role,
    status: options.status ?? "ACTIVE",
    is_superuser: options.isSuperuser ?? false,
    onboarding_completed: options.onboardingCompleted ?? testStudent.onboarding_completed,
  };
  const dashboard = {
    ...emptyDashboard,
    ...options.dashboard,
    user: { ...user, ...options.dashboard?.user },
  };

  await page.context().addCookies([{
    name: "__Secure-neon-auth.session_token",
    value: "e2e-cookie-session",
    url: "https://127.0.0.1:3001",
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  }]);

  const sessionTimestamp = new Date().toISOString();
  await page.route("**/api/auth/get-session**", (route) =>
    route.fulfill({
      json: {
        session: {
          id: "e2e-session",
          token: "e2e.access.signature",
          userId: user.id,
          expiresAt: "2030-01-01T00:00:00.000Z",
          createdAt: sessionTimestamp,
          updatedAt: sessionTimestamp,
        },
        user: {
          id: user.id,
          email: user.email,
          name: user.full_name,
          emailVerified: true,
          createdAt: sessionTimestamp,
          updatedAt: sessionTimestamp,
        },
      },
    })
  );

  await page.route("**/api/v1/**", async (route) => {
    const requestUrl = new URL(route.request().url());
    const path = requestUrl.pathname;
    if (path.endsWith("/auth/me")) {
      return route.fulfill({ json: user });
    }
    if (path === "/api/v1/dashboard") {
      options.onStudentDashboardRequest?.();
      return route.fulfill({ json: dashboard });
    }
    if (path === "/api/v1/college/dashboard") {
      return route.fulfill({
        json: {
          college_name: "Qubira Test University",
          total_students: 0,
          active_students: 0,
          total_departments: 0,
          total_batches: 0,
          students_needing_attention: 0,
          upcoming_assessments: 0,
          assessment_participation_rate: 0,
          average_performance_score: 0,
          pass_rate: 0,
          skill_distribution: [],
          weak_areas: [],
          department_analytics: [],
          placement_prep_progress: null,
        },
      });
    }
    if (path === "/api/v1/company/dashboard") {
      return route.fulfill({
        json: {
          company: {
            id: 1,
            name: "Qubira Test Company",
            slug: "qubira-test-company",
            industry: "Technology",
            website: "",
            headquarters: "",
            status: "verified",
          },
          jobs_total: 0,
          active_jobs: 0,
          candidates_total: 0,
          shortlisted_total: 0,
          assessment_completed: 0,
          application_pipeline: [],
          candidate_skill_distribution: [],
          job_performance: [],
          recent_applications: [],
        },
      });
    }
    if (path.endsWith("/dashboard")) {
      return route.fulfill({ json: dashboard });
    }
    if (path === "/api/v1/organization-onboarding/progress") {
      return route.fulfill({
        json: {
          organization_type: "college",
          organization_id: 1,
          organization_name: "Qubira Test University",
          progress_percent: 0,
          completed_steps: 0,
          available_steps: 0,
          steps: [],
        },
      });
    }
    if (path === "/api/v1/career/resume") {
      return route.fulfill({ json: null });
    }
    if (
      path === "/api/v1/career/roadmap/user" ||
      path === "/api/v1/career/interview/user" ||
      path === "/api/v1/achievements/user" ||
      path === "/api/v1/friend/" ||
      path === "/api/v1/company/my-applications" ||
      path === "/api/v1/company/saved-opportunities" ||
      path === "/api/v1/company/jobs" ||
      path === "/api/v1/company/candidates" ||
      path === "/api/v1/company/interviews" ||
      path === "/api/v1/college/students" ||
      path === "/api/v1/college/department" ||
      path === "/api/v1/college/batch" ||
      path === "/api/v1/college/assessment/list" ||
      path === "/api/v1/college/student/my-assessments" ||
      path === "/api/v1/battle/waiting" ||
      path === "/api/v1/battle/route-check/participants"
    ) {
      return route.fulfill({
        json: path === "/api/v1/friend/" ? { friends: [] } : [],
      });
    }
    if (path === "/api/v1/practice/recommendations") {
      return route.fulfill({ json: { recommendations: [] } });
    }
    if (path === "/api/v1/company/openings") {
      return route.fulfill({
        json: { items: [], page: 1, page_size: 20, total: 0 },
      });
    }
    if (path === "/api/v1/company/openings/route-check") {
      return route.fulfill({
        json: {
          job_id: 1,
          company_name: "Qubira Test Company",
          title: "Software Engineer",
          location: "Remote",
          employment_type: "full_time",
          work_mode: "remote",
          required_skills: "TypeScript",
          eligibility: "",
          compensation: null,
          deadline_at: null,
          source_label: "Qubira",
          source_url: "",
          application_method: "internal",
          application_url: null,
          verification_status: "verified",
          description: "A sample opportunity for route rendering checks.",
          is_open: true,
        },
      });
    }
    if (path === "/api/v1/battle/route-check") {
      return route.fulfill({
        json: {
          id: "route-check",
          title: "Qubira test match",
          creator_id: user.id,
          status: "waiting",
          max_players: 2,
          current_section_index: 0,
          questions_data: [],
        },
      });
    }
    if (path === "/api/v1/battle/route-check/timer") {
      return route.fulfill({ json: { remaining_seconds: 0, running: false } });
    }
    if (path === "/api/v1/campaign/level/DSA/1") {
      return route.fulfill({
        json: {
          level_id: 1,
          title: "Foundations",
          description: "A sample campaign level.",
          questions: [
            {
              id: 1,
              text: "Which data structure uses first-in, first-out ordering?",
              options: ["Queue", "Stack", "Tree", "Graph"],
            },
          ],
          coding_problems: [],
          mcq_count: 1,
          coding_count: 0,
        },
      });
    }
    if (path.endsWith("/profile/me")) {
      return route.fulfill({
        json: {
          username: user.username,
          full_name: user.full_name,
          email: user.email,
          total_xp: 840,
          level: 4,
          bio: "Building strong foundations through deliberate practice.",
          college: "Qubira Test University",
          branch: "Computer Science",
          graduation_year: 2027,
          target_company: "Engineering roles",
          target_package: "",
          github: "",
          linkedin: "",
          avatar: "",
        },
      });
    }
    if (path.endsWith("/admin/system-health")) {
      return route.fulfill({
        json: {
          api: "healthy",
          database: "healthy",
          migration_version: null,
          total_users: 0,
          active_users: 0,
          assessment_attempts: 0,
          active_battles: 0,
          completed_battles: 0,
          ai_providers: {},
          websocket: "initialized",
          failed_jobs: 0,
          notification_queue: "initialized",
        },
      });
    }
    if (path.endsWith("/admin/users")) {
      return route.fulfill({ json: [] });
    }
    if (path.endsWith("/admin/placement-intelligence")) {
      return route.fulfill({
        json: {
          total_approved_questions: 0,
          pending_review_count: 0,
          duplicate_candidates: 0,
          retry_history: 0,
          job_queue_status: { queued: 0, running: 0, failed: 0 },
          source_records_processed: 0,
          inventory_shortages: [],
          recent_failed_jobs: [],
          recent_sources: [],
        },
      });
    }
    if (path.endsWith("/admin/placement-provider-health")) {
      return route.fulfill({
        json: { available: false, provider: "none", detail: "Not configured" },
      });
    }
    if (path === "/api/v1/audit/me") {
      return route.fulfill({ json: [] });
    }
    if (path.endsWith("/practice/problems")) {
      const sampleProblem = {
        id: 1,
        title: "Array Balance",
        slug: "array-balance",
        difficulty: "medium",
        category: "Algorithms",
        xp_reward: 100,
        status: "unsolved",
        tags: ["arrays"],
        metadata_status: "ready",
        metadata_warnings: [],
        can_solve: true,
      };
      return route.fulfill({
        json: {
          items: options.includePracticeProblem ? [sampleProblem] : [],
          total: options.includePracticeProblem ? 1 : 0,
          page: Number(requestUrl.searchParams.get("page") || 1),
          page_size: Number(requestUrl.searchParams.get("page_size") || 20),
          categories: options.includePracticeProblem ? ["Algorithms"] : [],
          topics: [],
          available_total: options.includePracticeProblem ? 1 : 0,
          needs_repair_total: 0,
        },
      });
    }
    if (path === "/api/v1/practice/problems/1" && options.includePracticeProblem) {
      return route.fulfill({
        json: {
          id: 1,
          title: "Array Balance",
          slug: "array-balance",
          difficulty: "medium",
          category: "Algorithms",
          xp_reward: 100,
          status: "unsolved",
          tags: ["arrays"],
          metadata_status: "ready",
          metadata_warnings: [],
          can_solve: true,
          description: "Given an integer array, determine whether its values sum to an even number.",
          input_format: "A space-separated list of integers.",
          output_format: "Print YES when the sum is even; otherwise print NO.",
          constraints: "1 <= array length <= 1000",
          explanation: "The parity of a sum depends on the number of odd values.",
          time_limit: 1000,
          memory_limit: 256,
          starter_codes: { python: "values = list(map(int, input().split()))" },
          samples: [{ input: "1 2 3", output: "YES", explanation: "The sum is 6." }],
        },
      });
    }
    if (path.endsWith("/practice/summary")) {
      return route.fulfill({ json: { solved: 0, attempted: 0, accuracy: null } });
    }
    if (path.endsWith("/practice/mcq/questions")) {
      return route.fulfill({ json: { questions: [] } });
    }
    if (path.endsWith("/campaign/status")) {
      return route.fulfill({
        json: {
          rank: "Bronze",
          points: 0,
          tracks: ["DSA", "OS", "DBMS"].map((track) => ({
            track,
            current_level: 1,
            levels: [],
          })),
        },
      });
    }
    if (path.endsWith("/leaderboard/me")) {
      return route.fulfill({ json: { rank: null, total_users: 0, xp: 0, level: 1 } });
    }
    if (path.endsWith("/leaderboard")) {
      return route.fulfill({ json: { leaderboard: [] } });
    }
    if (path.endsWith("/battle/history")) {
      return route.fulfill({ json: { history: [], total: 0 } });
    }
    if (path.endsWith("/matchmaking/placement-prep")) {
      return route.fulfill({
        json: {
          steps: [
            { id: "profile", title: "Confirm your profile" },
            { id: "rules", title: "Review placement rules" },
            { id: "ready", title: "Ready up" },
          ],
          session: null,
        },
      });
    }
    if (path.endsWith("/tournament")) {
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ json: {} });
  });
}
