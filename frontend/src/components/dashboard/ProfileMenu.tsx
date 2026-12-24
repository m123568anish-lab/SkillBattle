"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  Flame,
  LockKeyhole,
  LogOut,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useDashboardStore } from "@/store/dashboardStore";
import { getUserPortalKind } from "@/data/dashboard";
import { formatDashboardNumber } from "@/lib/dashboard-data.mjs";

export default function ProfileMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const portal = getUserPortalKind(user, pathname);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const storedDashboard = useDashboardStore((s) => s.dashboard);
  const dashboard = user?.resolved_role === "student" && storedDashboard?.user?.id === user.id ? storedDashboard : null;
  const dashboardLoading = useDashboardStore((s) => s.loading);
  const loadDashboard = useDashboardStore((s) => s.loadDashboard);

  const requested = useRef(false);
  useEffect(() => { requested.current = false; }, [user?.id]);
  useEffect(() => {
    if (isMenuOpen && user?.resolved_role === "student" && user.id && !dashboard && !dashboardLoading && !requested.current) {
      requested.current = true;
      void loadDashboard(user.id);
    }
  }, [user?.id, user?.resolved_role, dashboard, dashboardLoading, loadDashboard, isMenuOpen]);

  const dashboardStats = dashboard?.stats;
  const statsAvailable = Boolean(dashboardStats);

  const displayName = user?.full_name || user?.username || "Learner";
  const username = user?.username ? `@${user.username}` : user?.email || "Account";
  const email = user?.email || "";
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "QB";
  const avatarUrl = user?.avatar_url || user?.avatar || null;

  // Real backend metrics (no fake fallbacks)
  const level = dashboardStats?.level ?? user?.level;
  const xp = dashboardStats?.xp;
  const xpToNext = dashboardStats?.xp_to_next_level;
  const progressPercent = dashboardStats?.level_progress_percent;
  const streak = dashboardStats?.streak;
  const rating = dashboardStats?.rating;

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const menuSections = useMemo(() => {
    const isAdmin = user?.resolved_role === "admin";
    const isCollege = user?.resolved_role === "college";
    const isCompany = user?.resolved_role === "company";

    const primaryLinks = [
      ...(portal === "student" ? [{ label: "Placement Studio", description: "Applications, aptitude and interviews", href: "/placement-studio", icon: BriefcaseBusiness, highlight: true }] : []),
      {
        label: "Profile & Identity",
        description: "Bio, education and goals",
        href: "/profile",
        icon: User,
        highlight: false,
      },
      {
        label: "Learning Roadmap",
        description: "Placement readiness curriculum",
        href: "/career/roadmap",
        icon: Compass,
        highlight: true,
      },
      {
        label: "Achievements",
        description: "Earned badges, ranks & XP honors",
        href: "/achievements",
        icon: Trophy,
        highlight: false,
      },
    ];

    const practiceLinks = [
      {
        label: "Battle Arena",
        description: "Solo duels & multiplayer coding",
        href: "/battle",
        icon: Swords,
      },
      {
        label: "Practice Problems",
        description: "Curated DSA & placement questions",
        href: "/tasks",
        icon: Code2,
      },
    ];

    const preferencesLinks = [
      {
        label: "Account Settings",
        description: "Preferences, email & password",
        href: "/settings",
        icon: Settings,
      },
      {
        label: "Notifications",
        description: "Recent alerts & activity updates",
        href: "/activity",
        icon: Bell,
      },
    ];

    const adminLinks = [];
    if (isCollege) {
      adminLinks.push({
        label: "College Portal",
        description: "Campus cohort analytics & students",
        href: "/college/dashboard",
        icon: Building2,
      });
    }
    if (isCompany) {
      adminLinks.push({
        label: "Company Portal",
        description: "Hiring campaigns & job talent",
        href: "/company/dashboard",
        icon: BriefcaseBusiness,
      });
    }
    if (isAdmin) {
      adminLinks.push({
        label: "Admin Command Center",
        description: "Platform controls, SEO & metrics",
        href: "/admin",
        icon: ShieldCheck,
      });
      adminLinks.push({
        label: "Security & Audits",
        description: "Access logs and permission matrix",
        href: "/admin?tab=security",
        icon: LockKeyhole,
      });
    }

    return {
      primaryLinks,
      practiceLinks,
      preferencesLinks,
      adminLinks,
    };
  }, [user, portal]);

  async function handleLogout() {
    setIsMenuOpen(false);
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  }

  const handleNavigate = (href: string) => {
    setIsMenuOpen(false);
    router.push(href);
  };

  if (!isAuthenticated) return null;

  return (
    <div ref={menuRef} className="relative">
      {/* Trigger Button */}
      <button
        type="button"
        suppressHydrationWarning
        aria-label="Open user profile menu"
        aria-expanded={isMenuOpen}
        aria-haspopup="dialog"
        onClick={() => setIsMenuOpen((open) => !open)}
        className={`group relative flex h-11 shrink-0 items-center gap-2 rounded-full border px-1.5 md:pr-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] max-[359px]:h-9 max-[359px]:w-9 max-[359px]:px-1 sm:h-10 sm:px-2.5 md:px-3.5 ${
          isMenuOpen
            ? "border-[var(--accent)] bg-[var(--surface-elevated)] shadow-[0_0_16px_rgba(139,124,255,0.2)]"
            : "border-[var(--border-default)] bg-[var(--surface-card)] hover:border-[var(--accent)]/50 hover:bg-[var(--surface-elevated)]"
        }`}
      >
          <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--wash)] text-xs font-bold text-[var(--accent-strong)] ring-1 ring-[var(--accent)]">
            {avatarUrl && !avatarError ? <Image src={avatarUrl} alt="" width={32} height={32} unoptimized onError={() => setAvatarError(true)} className="size-8 object-cover"/> : initials}
          </span>
          <span className="hidden min-w-0 md:block">
            <strong className="block max-w-28 truncate text-xs">{displayName}</strong>
            <span className="block text-[11px] text-[var(--text-secondary)]">My account</span>
          </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`hidden text-[var(--text-muted)] transition-transform duration-200 md:block ${
            isMenuOpen ? "rotate-180 text-[var(--accent-strong)]" : "group-hover:text-[var(--text-primary)]"
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            role="dialog"
            aria-label="User account menu"
            aria-modal="false"
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute right-0 top-[calc(100%+0.6rem)] z-50 max-h-[calc(100dvh-10rem-env(safe-area-inset-top))] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] shadow-2xl"
          >
            <div className="border-b border-[var(--border-default)] bg-[var(--wash)] p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--surface-card)] font-bold text-[var(--accent-strong)] ring-1 ring-[var(--accent)]">
                  {avatarUrl && !avatarError ? <Image src={avatarUrl} width={48} height={48} unoptimized alt="" className="size-12 object-cover" onError={()=>setAvatarError(true)}/> : initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold">{displayName}</p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">{username}</p>
                  {email && username !== email && <p className="truncate text-xs text-[var(--text-secondary)]">{email}</p>}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold">
                <button type="button" className="min-h-11 rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)]" onClick={() => handleNavigate("/profile")}>My profile</button>
                <button type="button" className="min-h-11 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)]" onClick={() => handleNavigate("/settings")}>Settings</button>
              </div>
              {statsAvailable && <>
              {/* Level XP Progress Bar */}
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
                  <span className="flex items-center gap-1 text-[var(--accent-strong)]">
                    <Zap size={11} className="text-[var(--accent)]" /> Level Progress
                  </span>
                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                    {progressPercent !== undefined ? `${progressPercent}%` : "—"}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] shadow-[0_0_8px_rgba(139,124,255,0.4)] transition-all duration-300"
                    style={{
                      width: `${
                        progressPercent !== undefined
                          ? Math.min(100, Math.max(0, progressPercent))
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[9px] font-medium text-[var(--text-muted)]">
                  <span>
                    {xp !== undefined
                      ? `${formatDashboardNumber(xp)} XP total`
                      : "XP unavailable"}
                  </span>
                  <span>
                    {xpToNext != null && level != null
                      ? `${formatDashboardNumber(xpToNext)} XP to Lvl ${level + 1}`
                      : level != null ? `Level ${level}` : "—"}
                  </span>
                </div>
              </div>

              {/* Quick Telemetry Chips */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1.5">
                  <Flame size={14} className="text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                      {streak !== undefined ? `${streak} ${streak === 1 ? "day" : "days"}` : "—"}
                    </p>
                    <p className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">Daily Streak</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1.5">
                  <Trophy size={14} className="text-[var(--accent-strong)] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                      {rating !== undefined ? rating : "—"}
                    </p>
                    <p className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">Arena Rating</p>
                  </div>
                </div>
              </div>
              </>}
            </div>
            <div className="divide-y divide-[var(--border-subtle)] p-2">
              {/* Primary Section */}
              <div className="space-y-0.5 pb-2">
                <p className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  My Growth
                </p>
                {menuSections.primaryLinks.map(({ label, description, href, icon: Icon, highlight }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleNavigate(href)}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                  >
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition ${
                      highlight
                        ? "border-[var(--accent)]/30 bg-[var(--wash)] text-[var(--accent-strong)]"
                        : "border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] group-hover:border-[var(--accent)]/30 group-hover:text-[var(--accent-strong)]"
                    }`}>
                      <Icon size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-[var(--text-primary)]">{label}</span>
                      <span className="block text-[10px] text-[var(--text-muted)] truncate">{description}</span>
                    </span>
                    <ChevronRight size={13} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-strong)]" />
                  </button>
                ))}
              </div>

              {/* Competitive & Practice */}
              <div className="space-y-0.5 py-2">
                <p className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  Arena & Practice
                </p>
                {menuSections.practiceLinks.map(({ label, description, href, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleNavigate(href)}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] transition group-hover:border-[var(--accent)]/30 group-hover:text-[var(--accent-strong)]">
                      <Icon size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-[var(--text-primary)]">{label}</span>
                      <span className="block text-[10px] text-[var(--text-muted)] truncate">{description}</span>
                    </span>
                    <ChevronRight size={13} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-strong)]" />
                  </button>
                ))}
              </div>

              {/* Admin / Portal Links if available */}
              {menuSections.adminLinks.length > 0 && (
                <div className="space-y-0.5 py-2">
                  <p className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                    Organization & Admin
                  </p>
                  {menuSections.adminLinks.map(({ label, description, href, icon: Icon }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleNavigate(href)}
                      className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-[var(--text-primary)]">{label}</span>
                        <span className="block text-[10px] text-[var(--text-muted)] truncate">{description}</span>
                      </span>
                      <ChevronRight size={13} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-400" />
                    </button>
                  ))}
                </div>
              )}

              {/* Preferences */}
              <div className="space-y-0.5 pt-2">
                <p className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  Preferences
                </p>
                {menuSections.preferencesLinks.map(({ label, description, href, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleNavigate(href)}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] transition group-hover:border-[var(--accent)]/30 group-hover:text-[var(--accent-strong)]">
                      <Icon size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-[var(--text-primary)]">{label}</span>
                      <span className="block text-[10px] text-[var(--text-muted)] truncate">{description}</span>
                    </span>
                    <ChevronRight size={13} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-strong)]" />
                  </button>
                ))}
              </div>
            </div>

            {/* Sign Out Footer */}
            <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-2.5">
              <button
                type="button"
                onClick={handleLogout}
                className="group/logout flex w-full items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 transition-all hover:border-rose-500/40 hover:bg-rose-500/20 hover:text-white hover:shadow-[0_0_15px_rgba(244,63,94,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <span className="flex items-center gap-2">
                  <LogOut size={14} className="transition-transform group-hover/logout:-translate-x-0.5 text-rose-400 group-hover/logout:text-white" />
                  Sign Out
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-rose-400/80">
                  End session
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
