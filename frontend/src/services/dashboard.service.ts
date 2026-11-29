import { api } from "@/lib/api";
import { isDashboardStats } from "@/lib/dashboard-data.mjs";
import type { DashboardResponse } from "@/types/dashboard";

export type { DashboardCommandCenter, DashboardResponse } from "@/types/dashboard";

class DashboardService {
    async getDashboard(): Promise<DashboardResponse> {
        let resolvedRole: unknown = null;
        if (typeof window !== "undefined") {
            try {
                const cachedUser = localStorage.getItem("skillbattle_user_cache");
                if (cachedUser) {
                    const parsed: unknown = JSON.parse(cachedUser);
                    if (typeof parsed === "object" && parsed !== null && "resolved_role" in parsed) {
                        resolvedRole = parsed.resolved_role;
                    }
                }
            } catch {
                resolvedRole = null;
            }
        }
        if (resolvedRole !== "student") {
            throw new Error("The student dashboard is unavailable for this account.");
        }

        const response = await api.get<DashboardResponse>("/dashboard");
        if (!isDashboardStats(response.data?.stats)) {
            throw new Error("Dashboard API returned incomplete or invalid statistics.");
        }
        return response.data;
    }
}

export const dashboardService = new DashboardService();
