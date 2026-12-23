"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QubiraIcon } from "@/components/brand/QubiraLogo";
import NotificationMenu from "./NotificationMenu";
import ProfileMenu from "./ProfileMenu";
import { useAuthStore } from "@/store/authStore";
import { getDashboardPath } from "@/lib/auth-routing";

const pageTitles: Record<string, string> = {
  "/dashboard": "Home",
  "/college/dashboard": "Campus overview",
  "/company/dashboard": "Hiring overview",
  "/admin": "Platform overview",
  "/practice": "Learn",
  "/battle": "Battle",
  "/leaderboard": "Rankings",
  "/profile": "Profile",
  "/settings": "Settings",
  "/coach": "AI Coach",
  "/career/roadmap": "Career",
  "/career/resume": "Resume Studio",
  "/opportunities": "Opportunities",
  "/tasks": "Problems",
};

function getPageTitle(pathname: string) {
  if (pageTitles[pathname]) return pageTitles[pathname];
  if (pathname.startsWith("/battle/")) return "Battle";
  if (pathname.startsWith("/practice/")) return "Practice";
  if (pathname.startsWith("/career/")) return "Career";
  if (pathname.startsWith("/company/")) return "Company";
  if (pathname.startsWith("/college/")) return "College";
  const segment = pathname.split("/").filter(Boolean).at(-1);
  return segment?.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Overview";
}

export default function TopNavbar({
  onToggleMobileNav,
  mobileNavExpanded = false,
}: {
  onToggleMobileNav?: () => void;
  mobileNavExpanded?: boolean;
} = {}) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const pageLabel = getPageTitle(pathname);
  const logoHref = user ? getDashboardPath(user) : "/login";

  return (
    <header
      suppressHydrationWarning
      className="sticky top-0 z-40 grid h-[calc(3.75rem+env(safe-area-inset-top))] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border-default)] bg-[var(--surface-canvas)]/95 px-0 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:grid-cols-[44px_minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_auto]"
    >
      <button
        type="button"
        onClick={onToggleMobileNav}
        aria-label={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={mobileNavExpanded}
        aria-controls="mobile-navigation-drawer"
        data-mobile-menu-trigger
        className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--accent-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] lg:hidden"
      >
        <QubiraIcon size={28} />
      </button>

      <Link
        href={logoHref}
        aria-label="Qubira dashboard"
        className="hidden h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--accent-strong)] lg:inline-flex"
      >
        <QubiraIcon size={28} />
      </Link>

      <div className="min-w-0 lg:ml-3">
        <Link
          href={logoHref}
          aria-label="Go to your Qubira dashboard"
          title="Dashboard"
          className="block min-w-0 truncate text-[15px] font-black tracking-tight text-[var(--text-primary)]"
        >
          {pageLabel}
        </Link>
        <p data-current-page className="hidden truncate text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] lg:block">{pageLabel}</p>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        <NotificationMenu />
        <ProfileMenu />
      </div>
    </header>
  );
}
