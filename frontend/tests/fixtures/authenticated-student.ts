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
    if (path.endsWith("/dashboard")) {
      return route.fulfill({ json: dashboard });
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
        json: { available: false, provider: "unconfigured", detail: "Not configured" },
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
    if (path.endsWith("/practice/problems")) {
      return route.fulfill({
        json: {
          items: [],
          total: 0,
          page: Number(requestUrl.searchParams.get("page") || 1),
          page_size: Number(requestUrl.searchParams.get("page_size") || 20),
          categories: [],
          topics: [],
          available_total: 0,
          needs_repair_total: 0,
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
    if (path.endsWith("/tournament")) {
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ json: {} });
  });
}
