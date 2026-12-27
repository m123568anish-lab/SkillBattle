"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getDashboardPath } from "@/lib/auth-routing";
import { QubiraIcon } from "@/components/brand/QubiraLogo";
import { motion, useReducedMotion } from "framer-motion";
import NotificationMenu from "./NotificationMenu";
import ActivityMenu from "./ActivityMenu";
import ProfileMenu from "./ProfileMenu";
import { useAuthStore } from "@/store/authStore";
import { getUserPortalKind, getPortalCategories, currentDestination } from "@/data/dashboard";
import { ThemeToggle } from "@/components/common/ExperienceEnhancements";

import { MOTION_DURATIONS, MOTION_EASINGS } from "@/lib/motion";

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/college/dashboard": "Campus overview",
  "/company/dashboard": "Hiring overview",
  "/admin": "Platform overview",
  "/practice": "Learning",
  "/practice/tasks": "Practice tasks",
  "/practice/progress": "Learning progress",
  "/battle": "Arena",
  "/battle/solo": "Solo arena",
  "/battle/lobby": "Multiplayer lobby",
  "/battle/history": "Battle history",
  "/leaderboard": "Rankings",
  "/profile": "Profile",
  "/settings": "Settings",
  "/activity": "Activity",
  "/achievements": "Achievements",
  "/career/roadmap": "Career roadmap",
  "/opportunities": "Opportunities",
};

function getPageTitle(pathname: string): string {
  const exactTitle = pageTitles[pathname];
  if (exactTitle) return exactTitle;
  if (/^\/battle\/[^/]+$/.test(pathname)) return "Battle room";

  const segment = pathname.split("/").filter(Boolean).at(-1);
  return segment?.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    || "Overview";
}

export default function TopNavbar({
  onToggleMobileNav,
  mobileNavExpanded = false,
}: {
  onToggleMobileNav?: () => void;
  mobileNavExpanded?: boolean;
} = {}) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const shouldReduceMotion = useReducedMotion();
  const [hasHydrated, setHasHydrated] = useState(false);
  const search = useSearchParams();
  const portal = getUserPortalKind(hasHydrated ? user : null, pathname);
  const current = currentDestination(getPortalCategories(portal).flatMap(c => c.items), pathname, search);
  const useMenuTitle = current?.href?.includes("?") || (current?.href === pathname && !pageTitles[pathname]);
  const pageLabel = useMenuTitle && current ? current.title : getPageTitle(pathname);
  const context = {student:"Student", company:"Recruitment", college:"Campus", admin:"Administration"}[portal];

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  return (
    <motion.header
      suppressHydrationWarning
      initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATIONS.fast * 1.5, ease: MOTION_EASINGS.command }}
      className="sticky top-0 z-40 -mx-4 flex min-h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--surface-topbar)]/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {onToggleMobileNav ? (
          <button
            type="button"
            onClick={onToggleMobileNav}
            aria-label={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileNavExpanded}
            aria-controls="mobile-navigation-drawer"
            data-mobile-menu-trigger
            title={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] lg:hidden ${
              mobileNavExpanded
                ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent-strong)]"
                : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)]"
            }`}
          >
            <QubiraIcon size={30} />
          </button>
        ) : null}
        <div className="relative flex min-h-11 min-w-0 flex-col justify-center">
          <Link className="absolute inset-0 rounded-md focus-visible:ring-2 focus-visible:ring-[var(--accent)] lg:hidden" aria-label="Go to your Qubira dashboard" href={hasHydrated && user ? getDashboardPath(user) ?? "/support" : "/login"} />
          <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            <span className="lg:hidden">Qubira</span><span className="hidden lg:inline">{context}</span>
          </span>
          <p data-current-page title={pageLabel} className="truncate text-sm font-bold leading-5 text-[var(--text-primary)] sm:text-base">{pageLabel}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <ThemeToggle />
        <span className="hidden sm:block"><ActivityMenu /></span>
        <NotificationMenu />
        <span className="flex sm:ml-1 sm:border-l sm:border-[var(--border-default)] sm:pl-3"><ProfileMenu /></span>
      </div>
    </motion.header>
  );
}
