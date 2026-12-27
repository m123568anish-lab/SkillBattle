"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { currentDestination, getPortalCategories, getUserPortalKind, type PortalNavItem } from "@/data/dashboard";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { QubiraLogo } from "@/components/brand/QubiraLogo";
import { MOTION_EASINGS } from "@/lib/motion";
import { getDashboardPath } from "@/lib/auth-routing";

interface SidebarProps {
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ isMobile = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const shouldReduceMotion = useReducedMotion();

  const user = useAuthStore((state) => state.user);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const displayUser = hasHydrated ? user : null;
  const portal = getUserPortalKind(displayUser, pathname);
  const portalCategories = getPortalCategories(portal);

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [activeTooltip, setActiveTooltip] = useState<{ title: string; badge?: string; top: number } | null>(null);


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
    setActiveTooltip(null);
  };

  // Keyboard shortcut: Ctrl+B / Cmd+B toggles sidebar
  useEffect(() => {
    if (isMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!window.matchMedia("(min-width: 1024px)").matches || (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable=true]"))) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobile]);

  const selected = currentDestination(portalCategories.flatMap(c=>c.items), pathname, searchParams);
  const isActive = (href?: string) => Boolean(href && href === selected?.href);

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
      <div className={`group relative flex h-11 w-full items-center rounded-2xl text-sm font-semibold transition-colors ${active ? "bg-[var(--wash)] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
        {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-[var(--accent)]" />}
        <Link
          href={item.href}
          onClick={() => { setActiveTooltip(null); onCloseMobile?.(); }}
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
      <button type="button" onClick={() => setOpenGroups((current) => ({ ...current, [item.title]: !expanded }))} title={effectiveCollapsed ? item.title : undefined} aria-expanded={expanded} className={`group relative flex h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-xs font-semibold transition-colors ${effectiveCollapsed ? "justify-center" : ""} ${active ? "bg-[var(--wash)] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
        {content}
      </button>
    ) : item.href ? (
      <Link href={item.href} onClick={() => { setActiveTooltip(null); onCloseMobile?.(); }} onMouseEnter={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)} onFocus={(e) => showCollapsedTooltip(item.title, item.badge, e.currentTarget)} onMouseLeave={() => setActiveTooltip(null)} onBlur={() => setActiveTooltip(null)} title={effectiveCollapsed ? item.title : undefined} aria-label={item.title} aria-current={active ? "page" : undefined} className={`group relative flex h-11 items-center gap-3 rounded-lg px-2.5 text-sm font-semibold transition-colors ${effectiveCollapsed ? "justify-center" : ""} ${active ? "bg-[var(--wash)] text-[var(--text-primary)] font-bold" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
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
        data-sidebar={isMobile ? "mobile" : effectiveCollapsed ? "compact" : "expanded"}
        suppressHydrationWarning
        initial={false}
        animate={{ width: isMobile ? "100%" : effectiveCollapsed ? 76 : 256 }}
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
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] transition-colors hover:border-[var(--accent)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <X size={21} aria-hidden="true" />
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
          ) : effectiveCollapsed ? null : (
            <Link
              href={displayUser ? getDashboardPath(displayUser) ?? "/support" : portal === "admin" ? "/admin" : portal === "college" ? "/college/dashboard" : portal === "company" ? "/company/dashboard" : "/dashboard"}
              aria-label="Go to your Qubira dashboard"
              className={`flex items-center gap-2.5 transition-opacity hover:opacity-90 ${effectiveCollapsed ? "mx-auto" : ""}`}
              title="Qubira — Learn. Build. Compete."
            >
              <QubiraLogo
                variant="full"
                size="sm"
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
        <nav
          aria-label="Main Navigation"
          className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-2 overscroll-contain scrollbar-thin scrollbar-thumb-white/10"
        >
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
        </nav>


        <Link href="/profile" onClick={onCloseMobile} aria-label="View profile" aria-current={pathname==="/profile"?"page":undefined}
          title={effectiveCollapsed ? "Profile" : undefined}
          className="mx-2 mb-2 flex min-h-14 shrink-0 items-center justify-center gap-3 rounded-xl border border-[var(--border-default)] p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] hover:bg-[var(--wash)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
            {/* Avatar with subtle lime hover ring */}
            <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-[var(--accent)] border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-bold text-[var(--accent-strong)]">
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

            </div>

            {!effectiveCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text-primary)] leading-tight">
                  {displayName}
                </p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">
                  {roleDisplay} · Profile
                </p>
              </div>
            )}
        </Link>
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
              <span className="rounded-md bg-[var(--wash)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-strong)]">
                {activeTooltip.badge}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
