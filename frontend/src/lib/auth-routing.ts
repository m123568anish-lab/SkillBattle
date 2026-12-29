import type { User } from "@/types/auth";

export function getDashboardPath(user: User): string | null {
  switch (user.resolved_role) {
    case "student":
      return "/dashboard";
    case "college":
      return "/college/dashboard";
    case "company":
      return "/company/dashboard";
    case "admin":
      return "/admin";
    default:
      return null;
  }
}

export function getPostLoginPath(user: User): string | null {
  const status = (user.status || "").toUpperCase();
  const dashboardPath = getDashboardPath(user);

  if (!dashboardPath) return null;
  if (user.resolved_role === "student") return dashboardPath;
  // Keep the verification page stable until the server confirms the email.
  if (user.is_verified === false) return "/verify-email";

  if (user.resolved_role === "college" || user.resolved_role === "company") {
    return status === "PENDING_VERIFICATION" ? "/organization-setup" : dashboardPath;
  }

  if (user.resolved_role === "admin") {
    return dashboardPath;
  }

  return user.onboarding_completed === false ? "/onboarding" : dashboardPath;
}