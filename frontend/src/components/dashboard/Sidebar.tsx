"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  Search, X, Code2, Swords, GraduationCap,
  Trophy,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shield,
  Building2,
  BriefcaseBusiness,
  User,
  Settings,
  HelpCircle,
  LogOut,
  Flame,
  Users,
} from "lucide-react";
import { getPortalCategories, getUserPortalKind, type PortalNavItem } from "@/data/dashboard";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { QubiraIcon, QubiraLogo } from "@/components/brand/QubiraLogo";
import { MOTION_DURATIONS, MOTION_EASINGS } from "@/lib/motion";
import { getDashboardPath } from "@/lib/auth-routing";

interface SidebarProps {
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ isMobile = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const displayUser = hasHydrated ? user : null;
  const portal = getUserPortalKind(displayUser, pathname);
  const portalCategories = getPortalCategories(portal);

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const filter = isMobile || !isCollapsed ? query.trim().toLowerCase() : "";
  const matches = portalCategories.flatMap(category => category.items)
    .filter(item => item.available)
    .flatMap(item => [item, ...(item.children ?? [])])
    .filter(item => item.available && item.href && item.title.toLowerCase().includes(filter))
    .filter((item, i, all) => all.findIndex(other => other.href === item.href) === i);
  const [profileOpen, setProfileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [activeTooltip, setActiveTooltip] = useState<{ title: string; badge?: string; top: number } | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);

  // LocalStorage persistence for sidebar collapsed preference
  useEffect(() => {
    if (!isMobile && typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("skillbattle_sidebar_collapsed");
        if (saved !== null) {
          setIsCollapsed(saved === "true");
        }
      } catch {}
    }
  }, [isMobile]);

  const toggleCollapsed = () => {
    if (isMobile) return;
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("skillbattle_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
    setProfileOpen(false);
    setActiveTooltip(null);
  };

  // Keyboard shortcut: Ctrl+B / Cmd+B toggles sidebar
  useEffect(() => {
    if (isMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobile]);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  // Intelligent active route detection
  const isActive = (href?: string) => {
    if (!href) return false;
    const [targetPath, query = ""] = href.split("?");
    const normalizedPath = pathname || "/";

    if (
      targetPath === "/dashboard" ||
      targetPath === "/college/dashboard" ||
      targetPath === "/company/dashboard" ||
      targetPath === "/admin"
    ) {
      if (query) {
        if (normalizedPath !== targetPath) return false;
        const targetParams = new URLSearchParams(query);
        return Array.from(targetParams.entries()).every(
          ([key, val]) => searchParams.get(key) === val
        );
      }
      if (searchParams.get("view") || searchParams.get("tab")) return false;
      return normalizedPath === targetPath;
    }

    if (query) {
      if (normalizedPath !== targetPath) return false;
      const targetParams = new URLSearchParams(query);
      return Array.from(targetParams.entries()).every(
        ([key, val]) => searchParams.get(key) === val
      );
    }

    return normalizedPath === targetPath || normalizedPath.startsWith(`${targetPath}/`);
  };

  const portalBadge = (() => {
    if (portal === "admin") return "SYSTEM";
    if (portal === "college") return "CAMPUS";
    if (portal === "company") return "ENTERPRISE";
    return "STUDENT";
  })();

  const handleLogout = async () => {
    setProfileOpen(false);
    onCloseMobile?.();
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  const displayName = displayUser?.full_name || displayUser?.username || "Account";
  const userInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "QB";

  const avatarUrl = displayUser?.avatar_url || displayUser?.avatar || null;
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  const roleDisplay = portal === "admin"
    ? "Platform Admin"
    : portal === "college"
      ? "College Admin"
      : portal === "company"
        ? "Recruiter"
        : "Student";

  const effectiveCollapsed = isMobile ? false : isCollapsed;
  const showCollapsedTooltip = (title: string, badge: string | undefined, element: HTMLElement) => {
    if (!effectiveCollapsed) return;
    const rect = element.getBoundingClientRect();
    setActiveTooltip({ title, badge, top: rect.top + rect.height / 2 });
  };

  const renderNavItem = (item: PortalNavItem, depth = 0): React.ReactNode => {
    if (!item.available) return null;
    const children = item.children ?? [];
    const childActive = children.some((child) => isActive(child.href));
    const active = isActive(item.href) || childActive;
    const expanded = openGroups[item.title] ?? childActive;
    const Icon = item.icon;
    const content = (
      <>
        {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-[var(--accent)]" />}
        <Icon size={20} className={`relative z-10 shrink-0 ${active ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"}`} />
        <motion.span aria-hidden={effectiveCollapsed} initial={false} animate={{ width: effectiveCollapsed ? 0 : "auto", opacity: effectiveCollapsed ? 0 : 1, x: effectiveCollapsed ? -4 : 0 }} className="relative z-10 min-w-0 flex-1 truncate text-xs">
          {item.title}
        </motion.span>
        {!effectiveCollapsed && children.length > 0 && <ChevronDown size={14} className={`relative z-10 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />}
        {active && !effectiveCollapsed && children.length === 0 && <span className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />}
      </>
    );

    const parent = children.length > 0 ? item.href ? (
      <div className={`group relative flex h-12 w-full items-center rounded-2xl text-sm font-semibold transition-colors ${active ? "bg-[var(--accent)]/[0.15] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
        {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-[var(--accent)]" />}
        <Link
          href={item.href}
          onClick={() => { setQuery(""); setActiveTooltip(null); onCloseMobile?.(); }}
          onMouseEnter={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)}
          onFocus={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)}
          onMouseLeave={() => setActiveTooltip(null)}
          onBlur={() => setActiveTooltip(null)}
          title={effectiveCollapsed ? item.title : undefined}
          aria-label={item.title}
          aria-current={isActive(item.href) ? "page" : undefined}
          className={`relative flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 ${effectiveCollapsed ? "justify-center" : ""}`}
        >
          <Icon size={20} className={`relative z-10 shrink-0 ${active ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"}`} />
          <motion.span aria-hidden={effectiveCollapsed} initial={false} animate={{ width: effectiveCollapsed ? 0 : "auto", opacity: effectiveCollapsed ? 0 : 1, x: effectiveCollapsed ? -4 : 0 }} className="relative z-10 min-w-0 flex-1 truncate text-xs">
            {item.title}
          </motion.span>
        </Link>
        {!effectiveCollapsed && (
          <button
            type="button"
            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.title} submenu`}
            aria-expanded={expanded}
            onClick={() => setOpenGroups((current) => ({ ...current, [item.title]: !expanded }))}
            className="mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            <ChevronDown size={14} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
    ) : (
      <button type="button" onClick={() => setOpenGroups((current) => ({ ...current, [item.title]: !expanded }))} title={effectiveCollapsed ? item.title : undefined} aria-expanded={expanded} className={`group relative flex h-12 w-full items-center gap-3 rounded-lg px-2.5 text-left text-xs font-semibold transition-colors ${effectiveCollapsed ? "justify-center" : ""} ${active ? "bg-[var(--accent)]/[0.15] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
        {content}
      </button>
    ) : item.href ? (
      <Link href={item.href} onClick={() => { setQuery(""); setActiveTooltip(null); onCloseMobile?.(); }} onMouseEnter={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)} onFocus={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)} onMouseLeave={() => setActiveTooltip(null)} onBlur={() => setActiveTooltip(null)} title={effectiveCollapsed ? item.title : undefined} aria-label={item.title} aria-current={active ? "page" : undefined} className={`group relative flex h-12 items-center gap-3 rounded-lg px-2.5 text-sm font-semibold transition-colors ${effectiveCollapsed ? "justify-center" : ""} ${active ? "bg-[var(--accent)]/[0.15] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
        {content}
      </Link>
    ) : null;

    return <div key={`${depth}-${item.title}`}>
      {parent}
      {!effectiveCollapsed && expanded && children.length > 0 && <div className="ml-5 space-y-1 border-l border-[var(--border-subtle)] pl-2">{children.map((child) => renderNavItem(child, depth + 1))}</div>}
    </div>;
  };

  return (
    <>
      <motion.aside
        suppressHydrationWarning
        initial={false}
        animate={{ width: isMobile ? "100%" : effectiveCollapsed ? 76 : 278 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.22, ease: MOTION_EASINGS.command }
        }
        className={`shrink-0 flex-col select-none relative ${
          isMobile
            ? "flex h-full w-full rounded-r-[28px] border-r border-[var(--border-default)] bg-[var(--surface-sidebar,var(--surface-card))] pt-[env(safe-area-inset-top)] text-[var(--text-primary)]"
            : "hidden lg:flex my-3 ml-3 rounded-[26px] border border-[var(--border-default)] bg-[var(--surface-sidebar,var(--surface-card))] text-[var(--text-primary)] shadow-[8px_0_24px_rgba(0,0,0,0.12)] overflow-hidden"
        }`}
      >
        {/* Top Header / Branding */}
        <div className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-default)] bg-[var(--surface-sidebar,var(--surface-card))] px-3.5">
          {isMobile ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                aria-expanded="true"
                aria-controls="mobile-navigation-drawer"
                title="Close navigation menu"
                data-drawer-close
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] transition-colors hover:border-[var(--accent)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <QubiraIcon size={27} />
              </button>
              <Link
                href={displayUser ? getDashboardPath(displayUser) ?? "/support" : portal === "admin" ? "/admin" : portal === "college" ? "/college/dashboard" : portal === "company" ? "/company/dashboard" : "/dashboard"}
                onClick={onCloseMobile}
                aria-label="Go to your Qubira dashboard"
                className="truncate rounded px-1 py-2 text-sm font-black tracking-[0.12em] text-[var(--text-primary)] transition-colors hover:text-[var(--accent-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                QUBIRA
              </Link>
            </div>
          ) : (
            <Link
              href={displayUser ? getDashboardPath(displayUser) ?? "/support" : portal === "admin" ? "/admin" : portal === "college" ? "/college/dashboard" : portal === "company" ? "/company/dashboard" : "/dashboard"}
              aria-label="Qubira home"
              className={`flex items-center gap-2.5 transition-opacity hover:opacity-90 ${effectiveCollapsed ? "mx-auto" : ""}`}
              title="Qubira — Learn. Build. Compete."
            >
              <QubiraLogo
                variant={effectiveCollapsed ? "icon" : "full"}
                size={effectiveCollapsed ? "md" : "sm"}
                portalBadge={portalBadge}
              />
            </Link>
          )}

          {/* Desktop Collapse / Expand Button */}
          {!isMobile && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={effectiveCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
              title={effectiveCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] active:scale-95"
            >
              {effectiveCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
            </button>
          )}

        </div>

        {/* Scrollable Navigation Body */}
        {!effectiveCollapsed && (
          <div className="shrink-0 px-4 pt-4">
            <div className="flex h-12 items-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-canvas)] pl-3 focus-within:ring-2 focus-within:ring-[var(--accent)]">
              <Search size={17} aria-hidden="true" />
              <input aria-label="Find a page" className="min-w-0 flex-1 bg-transparent text-base outline-none lg:text-sm" placeholder="Find a page" value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => { if (event.key === "Escape" && query) { event.stopPropagation(); setQuery(""); } }} />
              {query && <button type="button" className="grid size-11 place-items-center" aria-label="Clear page search" onClick={() => setQuery("")}><X size={16}/></button>}
            </div>
          </div>
        )}
        <nav
          aria-label="Main Navigation"
          className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-4 overscroll-contain scrollbar-thin scrollbar-thumb-white/10"
        >
          {filter ? (
            <div className="space-y-1">
              <p role="status" className="px-3 py-2 text-sm">{matches.length ? matches.length + (matches.length === 1 ? " page" : " pages") : "No pages found. Try another name."}</p>
              {matches.map(item => renderNavItem({...item, children: []}))}
            </div>
          ) : <>
          {!effectiveCollapsed && portal === "student" && (
            <div className="grid grid-cols-3 gap-1 rounded-[20px] bg-gradient-to-br from-[#182747] to-[#102031] p-2 text-white">
              {([["Code", "/practice/coding", Code2, "#83e7dc"], ["Compete", "/battle", Swords, "#c7baff"], ["Prepare", "/placement-studio", GraduationCap, "#ffce88"]] as const).map(([label, href, Icon, color]) =>
                <Link key={href} href={href} onClick={onCloseMobile} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl bg-white/5 text-[11px] font-semibold text-white hover:bg-white/15 focus-visible:ring-2">
                  <Icon size={21} color={color} aria-hidden="true"/>{label}
                </Link>)}
            </div>
          )}
          {portalCategories.map((category) => {
            return (
              <div key={category.id} className="space-y-1">
                {/* Minimal Section Label (Expanded mode only) */}
                {!effectiveCollapsed && portalCategories.length > 1 && (
                  <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {category.label}
                  </div>
                )}

                <div className="space-y-1">
                  {category.items.map((item) => renderNavItem(item))}
                </div>
              </div>
            );
          })}
          </>}
        </nav>

        {/* Footer: User Profile Block with Account Menu */}
        <div ref={profileRef} className="relative mx-2 mb-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            aria-label="User account menu"
            className={`group flex w-full items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
              effectiveCollapsed ? "justify-center" : "text-left"
            }`}
          >
            {/* Avatar with subtle lime hover ring */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-bold text-[var(--accent-strong)]">
              {avatarUrl && !avatarError ? (
                <Image
                  src={avatarUrl}
                  alt={displayName}
                  fill
                  unoptimized
                  onError={() => setAvatarError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                userInitials
              )}
              <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[var(--status-success)] ring-2 ring-[var(--surface-card)]" />
            </div>

            {!effectiveCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text-primary)] leading-tight">
                  {displayName}
                </p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">
                  {roleDisplay}
                </p>
              </div>
            )}

            {!effectiveCollapsed && (
              <ChevronDown
                size={13}
                className={`text-[var(--text-muted)] transition-transform duration-200 ${
                  profileOpen ? "rotate-180 text-[var(--accent-strong)]" : ""
                }`}
              />
            )}
          </button>

          {/* Profile Popover / Dropdown Menu */}
          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASINGS.command }}
                role="menu"
                aria-label="User navigation"
                className={`absolute z-50 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-1.5 shadow-2xl shadow-black/70 backdrop-blur-md ${
                  effectiveCollapsed
                    ? "bottom-2 left-[76px] w-52"
                    : "bottom-full left-2 right-2 mb-2"
                }`}
              >
                <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-2.5 py-2">
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-xs font-bold text-[var(--accent-strong)]">
                    {avatarUrl && !avatarError ? (
                      <Image
                        src={avatarUrl}
                        alt=""
                        fill
                        unoptimized
                        onError={() => setAvatarError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      userInitials
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--text-primary)]">{displayName}</p>
                    <p className="truncate text-[10px] text-[var(--text-muted)]">{displayUser?.email || "Signed In"}</p>
                  </div>
                </div>

                <div className="py-1 text-xs font-medium space-y-0.5">
                  <Link
                    href="/profile"
                    onClick={() => {
                      setProfileOpen(false);
                      onCloseMobile?.();
                    }}
                    role="menuitem"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition"
                  >
                    <User size={13} className="text-[var(--accent-strong)]" />
                    <span>View Profile</span>
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => {
                      setProfileOpen(false);
                      onCloseMobile?.();
                    }}
                    role="menuitem"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition"
                  >
                    <Settings size={13} className="text-[var(--accent-secondary)]" />
                    <span>Settings</span>
                  </Link>
                  <Link
                    href="/faq"
                    onClick={() => {
                      setProfileOpen(false);
                      onCloseMobile?.();
                    }}
                    role="menuitem"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition"
                  >
                    <HelpCircle size={13} className="text-[var(--status-warning)]" />
                    <span>Help & FAQ</span>
                  </Link>
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition"
                  >
                    <LogOut size={13} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      {/* Floating Unclipped Tooltip for Collapsed Sidebar */}
      <AnimatePresence>
        {effectiveCollapsed && activeTooltip && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -6 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -4 }}
            transition={{ duration: 0.12 }}
            role="tooltip"
            className="fixed left-[76px] z-[9999] pointer-events-none -translate-y-1/2 flex items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-2xl shadow-black/80 backdrop-blur-md"
            style={{ top: `${activeTooltip.top}px` }}
          >
            <span>{activeTooltip.title}</span>
            {activeTooltip.badge && (
              <span className="rounded-md bg-[var(--accent)]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-strong)]">
                {activeTooltip.badge}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
