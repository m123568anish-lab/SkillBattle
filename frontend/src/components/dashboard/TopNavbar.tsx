"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { QubiraIcon, QubiraLogo } from "@/components/brand/QubiraLogo";
import NotificationMenu from "./NotificationMenu";
import ProfileMenu from "./ProfileMenu";
import { useAuthStore } from "@/store/authStore";
import { getDashboardPath } from "@/lib/auth-routing";

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/college/dashboard": "Campus overview",
  "/company/dashboard": "Hiring overview",
  "/admin": "Platform overview",
  "/practice": "Learn",
  "/practice/coding": "Coding Practice",
  "/practice/progress": "My Progress",
  "/practice/topics": "Topics",
  "/battle": "Battle Arena",
  "/battle/solo": "Solo Battles",
  "/battle/lobby": "Multiplayer",
  "/battle/history": "Battle History",
  "/leaderboard": "Rankings",
  "/profile": "My Profile",
  "/settings": "Settings",
  "/coach": "AI Coach",
  "/career/roadmap": "Career Hub",
  "/career/resume": "Resume Studio",
  "/opportunities": "Career Opportunities",
  "/support": "Help & Support",
  "/activity": "Notifications",
};

function getPageTitle(pathname: string) {
  if (pageTitles[pathname]) return pageTitles[pathname];
  if (pathname.startsWith("/battle/")) return "Battle";
  if (pathname.startsWith("/practice/")) return "Practice";
  if (pathname.startsWith("/career/")) return "Career";
  if (pathname.startsWith("/college/")) return "College";
  if (pathname.startsWith("/company/")) return "Company";
  const segment = pathname.split("/").filter(Boolean).at(-1);
  return segment?.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Overview";
}

function getSection(pathname: string) {
  if (pathname.startsWith("/admin")) return "Administration";
  if (pathname.startsWith("/college")) return "College";
  if (pathname.startsWith("/company")) return "Company";
  if (pathname.startsWith("/battle")) return "Compete";
  if (pathname.startsWith("/practice") || pathname.startsWith("/coach") || pathname.startsWith("/challenge") || pathname.startsWith("/campaign")) return "Workspace";
  if (pathname.startsWith("/career") || pathname.startsWith("/opportunities")) return "Growth";
  if (pathname.startsWith("/profile") || pathname.startsWith("/settings") || pathname.startsWith("/support") || pathname.startsWith("/activity")) return "Personal";
  return "Workspace";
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
  const section = getSection(pathname);
  const logoHref = user ? getDashboardPath(user) ?? "/dashboard" : "/login";

  return (
    <header
      suppressHydrationWarning
      className="sticky top-0 z-40 grid h-[calc(64px+env(safe-area-inset-top))] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/96 px-0 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:grid-cols-[minmax(0,1fr)_auto]"
    >
      <button
        type="button"
        onClick={onToggleMobileNav}
        aria-label={mobileNavExpanded ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={mobileNavExpanded}
        aria-controls="mobile-navigation-drawer"
        data-mobile-menu-trigger
        className="grid h-11 w-11 place-items-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] lg:hidden"
      >
        <Menu size={21} />
      </button>

      <div className="hidden min-w-0 items-center gap-3 lg:flex">
        <Link href={logoHref} aria-label="Go to your Qubira dashboard" className="group grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--accent-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]">
          <QubiraIcon size={30} />
        </Link>
        <Link href={logoHref} aria-label="Go to your Qubira dashboard" className="hidden shrink-0 xl:block">
          <QubiraLogo variant="wordmark" size="sm" />
        </Link>
        <span aria-hidden="true" className="h-7 w-px shrink-0 bg-[var(--border-default)]" />
        <div className="min-w-0">
          <p className="truncate text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">{section}</p>
          <p data-current-page className="mt-0.5 truncate text-[14px] font-bold tracking-tight text-[var(--text-primary)]">{pageLabel}</p>
        </div>
      </div>

      <div className="min-w-0 lg:hidden">
        <Link href={logoHref} aria-label="Go to your Qubira dashboard" className="block truncate text-[15px] font-black tracking-tight text-[var(--text-primary)]">
          {pageLabel}
        </Link>
        <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{section}</p>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1">
        <NotificationMenu />
        <ProfileMenu />
      </div>
    </header>
  );
}
