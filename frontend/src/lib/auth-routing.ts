import type { User } from "@/types/auth";

export function getDashboardPath(user: User): string {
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
      return "/";
  }
}

export function getPostLoginPath(user: User): string {
  const status = (user.status || "").toUpperCase();
  const dashboardPath = getDashboardPath(user);

  if (dashboardPath === "/") {
    return "/";
  }

  if (user.resolved_role === "college" || user.resolved_role === "company") {
    return status === "PENDING_VERIFICATION" ? "/organization-setup" : dashboardPath;
  }

  if (user.resolved_role === "admin") {
    return dashboardPath;
  }

  return user.onboarding_completed === false ? "/onboarding" : dashboardPath;
}