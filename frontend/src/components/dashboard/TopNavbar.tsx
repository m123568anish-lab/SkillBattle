"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import NotificationMenu from "./NotificationMenu";
import ActivityMenu from "./ActivityMenu";
import ProfileMenu from "./ProfileMenu";
import { useAuthStore } from "@/store/authStore";
import { getDashboardPath } from "@/lib/auth-routing";
import { ThemeToggle } from "@/components/common/ExperienceEnhancements";
import QubiraLogo, { QubiraIcon } from "@/components/brand/QubiraLogo";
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
  const pageLabel = getPageTitle(pathname);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const logoHref = hasHydrated && user ? getDashboardPath(user) ?? "/support" : "/login";

  return (
    <motion.header
      suppressHydrationWarning
      initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATIONS.fast * 1.5, ease: MOTION_EASINGS.command }}
      className="sticky top-0 z-40 grid h-[calc(4rem+env(safe-area-inset-top))] min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border-default)] bg-[var(--surface-topbar)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-colors duration-200 sm:h-[4.5rem] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4 sm:pt-0"
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {onToggleMobileNav ? (
          <button
            type="button"
            onClick={onToggleMobileNav}
            aria-label={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileNavExpanded}
            aria-controls="mobile-navigation-drawer"
            data-mobile-menu-trigger
            title={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] max-[359px]:h-9 max-[359px]:w-9 sm:hidden ${
              mobileNavExpanded
                ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent-strong)]"
                : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)]"
            }`}
          >
            <QubiraIcon size={27} />
          </button>
        ) : null}
        <Link
          href={logoHref}
          aria-label="Go to your Qubira dashboard"
          title="Dashboard"
          className="inline-flex min-w-0 shrink-0 items-center rounded-lg px-1 py-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] sm:hidden"
        >
          <span className="text-sm font-black tracking-[0.12em] text-[var(--text-primary)]">QUBIRA</span>
        </Link>
        <Link
          href={logoHref}
          aria-label="Go to your Qubira dashboard"
          title="Dashboard"
          className="hidden min-w-0 shrink-0 items-center rounded-lg px-1 py-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] sm:inline-flex"
        >
          <QubiraLogo variant="full" size="sm" />
        </Link>
      </div>

        <div className="hidden min-w-0 border-l border-[var(--border-default)] pl-5 sm:block">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Workspace</p>
          <p data-current-page className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{pageLabel}</p>
        </div>
      <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-4">
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <span className="hidden sm:block"><ActivityMenu /></span>
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>
    </motion.header>
  );
}
