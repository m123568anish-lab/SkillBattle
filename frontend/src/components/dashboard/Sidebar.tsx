"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Settings, User, HelpCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getPortalCategories, getUserPortalKind, type PortalNavItem } from "@/data/dashboard";
import { useAuthStore } from "@/store/authStore";
import { getDashboardPath } from "@/lib/auth-routing";
import { QubiraLogo } from "@/components/brand/QubiraLogo";

interface SidebarProps {
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ isMobile = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const portal = getUserPortalKind(user, pathname);
  const categories = getPortalCategories(portal);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [avatarError, setAvatarError] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState<{ title: string; top: number } | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMobile) {
      try {
        setCollapsed(localStorage.getItem("skillbattle_sidebar_collapsed") === "true");
      } catch {}
    }
  }, [isMobile]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!isMobile && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setCollapsed((current) => {
          const next = !current;
          try {
            localStorage.setItem("skillbattle_sidebar_collapsed", String(next));
          } catch {}
          return next;
        });
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isMobile]);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("keydown", closeEscape);
    };
  }, [profileOpen]);

  useEffect(() => setAvatarError(false), [user?.avatar_url, user?.avatar]);

  const isActive = (href?: string) => {
    if (!href) return false;
    const [targetPath, query = ""] = href.split("?");
    if (query) {
      if (pathname !== targetPath) return false;
      const targetParams = new URLSearchParams(query);
      return Array.from(targetParams.entries()).every(([key, value]) => searchParams.get(key) === value);
    }
    if (["/dashboard", "/college/dashboard", "/company/dashboard", "/admin"].includes(targetPath)) {
      if (searchParams.get("view") || searchParams.get("tab")) return false;
      return pathname === targetPath;
    }
    return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
  };

  const effectiveCollapsed = isMobile ? false : collapsed;
  const displayName = user?.full_name || user?.username || "Account";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "QB";
  const avatarUrl = user?.avatar_url || user?.avatar || null;
  const roleLabel = portal === "admin" ? "Platform Admin" : portal === "college" ? "College Admin" : portal === "company" ? "Recruiter" : "Student";

  const handleLogout = async () => {
    setProfileOpen(false);
    onCloseMobile?.();
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  const renderItem = (item: PortalNavItem, depth = 0) => {
    if (!item.available) return null;
    const children = item.children ?? [];
    const childActive = children.some((child) => isActive(child.href));
    const active = isActive(item.href) || childActive;
    const expanded = openGroups[item.title] ?? childActive;
    const Icon = item.icon;

    const linkContent = (
      <>
        {active ? <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[var(--accent)]" /> : null}
        <Icon size={18} strokeWidth={active ? 2.4 : 2} className={`shrink-0 ${active ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)]"}`} />
        {!effectiveCollapsed ? <span className="min-w-0 flex-1 truncate">{item.title}</span> : null}
        {!effectiveCollapsed && children.length ? (
          <ChevronDown size={14} className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
        ) : null}
      </>
    );

    return (
      <div key={`${depth}-${item.title}`}>
        {children.length ? (
          <div className={`group relative flex h-11 items-center rounded-xl ${active ? "bg-[var(--accent)]/10 text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}>
            {item.href ? (
              <Link
                href={item.href}
                onClick={() => onCloseMobile?.()}
                onMouseEnter={(event) => {
                  if (!effectiveCollapsed) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  setActiveTooltip({ title: item.title, top: rect.top + rect.height / 2 });
                }}
                onMouseLeave={() => setActiveTooltip(null)}
                onFocus={(event) => {
                  if (!effectiveCollapsed) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  setActiveTooltip({ title: item.title, top: rect.top + rect.height / 2 });
                }}
                onBlur={() => setActiveTooltip(null)}
                aria-current={active ? "page" : undefined}
                title={effectiveCollapsed ? item.title : undefined}
                aria-label={item.title}
                className={`relative flex h-full min-w-0 flex-1 items-center gap-3 rounded-xl px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--border-focus)] ${effectiveCollapsed ? "justify-center px-0" : ""}`}
              >
                {linkContent}
              </Link>
            ) : (
              <button type="button" aria-label={item.title} className="relative flex h-full w-full items-center gap-3 rounded-xl px-3 text-xs font-semibold" onClick={() => setOpenGroups((current) => ({ ...current, [item.title]: !expanded }))}>
                {linkContent}
              </button>
            )}
            {!effectiveCollapsed ? (
              <button
                type="button"
                aria-label={`${expanded ? "Collapse" : "Expand"} ${item.title} submenu`}
                aria-expanded={expanded}
                onClick={() => setOpenGroups((current) => ({ ...current, [item.title]: !expanded }))}
                className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <ChevronDown size={14} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
            ) : null}
          </div>
        ) : item.href ? (
          <Link
            href={item.href}
            onClick={() => onCloseMobile?.()}
            onMouseEnter={(event) => {
              if (!effectiveCollapsed) return;
              const rect = event.currentTarget.getBoundingClientRect();
              setActiveTooltip({ title: item.title, top: rect.top + rect.height / 2 });
            }}
            onMouseLeave={() => setActiveTooltip(null)}
            onFocus={(event) => {
              if (!effectiveCollapsed) return;
              const rect = event.currentTarget.getBoundingClientRect();
              setActiveTooltip({ title: item.title, top: rect.top + rect.height / 2 });
            }}
            onBlur={() => setActiveTooltip(null)}
            aria-current={active ? "page" : undefined}
            title={effectiveCollapsed ? item.title : undefined}
            aria-label={item.title}
            className={`relative flex h-11 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--border-focus)] ${effectiveCollapsed ? "justify-center px-0" : ""} ${active ? "bg-[var(--accent)]/10 text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}
          >
            {linkContent}
          </Link>
        ) : null}
        {!effectiveCollapsed && expanded && children.length ? (
          <div className="ml-5 mt-1 space-y-1 border-l border-[var(--border-subtle)] pl-2">
            {children.map((child) => renderItem(child, depth + 1))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: isMobile ? "100%" : effectiveCollapsed ? 76 : 248 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`relative flex h-full flex-col overflow-hidden bg-[var(--surface-sidebar)] text-[var(--text-primary)] ${
        isMobile ? "w-full" : "hidden border-r border-[var(--border-default)] lg:flex"
      }`}
    >
      <header className="flex h-[68px] shrink-0 items-center border-b border-[var(--border-subtle)] px-3.5">
        {isMobile ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={onCloseMobile} aria-label="Close navigation menu" className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--accent-strong)]">
              <ChevronLeft size={18} />
            </button>
            <QubiraLogo variant="full" size="sm" />
          </div>
        ) : (
          <>
            <Link href={user ? getDashboardPath(user) ?? "/dashboard" : "/dashboard"} aria-label="Qubira home" className={`flex min-w-0 items-center ${effectiveCollapsed ? "mx-auto" : ""}`}>
              <QubiraLogo variant={effectiveCollapsed ? "icon" : "full"} size={effectiveCollapsed ? "md" : "sm"} portalBadge={!effectiveCollapsed ? undefined : undefined} />
            </Link>
            {!effectiveCollapsed ? (
              <button type="button" onClick={() => setCollapsed(true)} aria-label="Collapse sidebar (Ctrl+B)" title="Collapse sidebar" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]">
                <ChevronLeft size={16} />
              </button>
            ) : (
              <button type="button" onClick={() => setCollapsed(false)} aria-label="Expand sidebar (Ctrl+B)" title="Expand sidebar" className="absolute left-[58px] top-[18px] grid h-8 w-8 place-items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-muted)] shadow-lg">
                <ChevronRight size={14} />
              </button>
            )}
          </>
        )}
      </header>

      <nav aria-label="Main Navigation" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
        {categories.map((category) => (
          <section key={category.id} className="mb-4" aria-label={category.label}>
            {!effectiveCollapsed ? <h2 className="mb-1.5 px-3 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">{category.label}</h2> : null}
            <div className="space-y-0.5">{category.items.map((item) => renderItem(item))}</div>
          </section>
        ))}
      </nav>

      <footer ref={profileRef} className="relative shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 py-2">
        <button type="button" onClick={() => setProfileOpen((current) => !current)} aria-haspopup="menu" aria-expanded={profileOpen} aria-label="User account menu" className={`flex w-full items-center rounded-xl px-2 py-1.5 text-left transition hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${effectiveCollapsed ? "justify-center" : "gap-2.5"}`}>
          <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-black text-[var(--accent-strong)]">
            {avatarUrl && !avatarError ? <Image src={avatarUrl} alt="" fill unoptimized onError={() => setAvatarError(true)} className="object-cover" /> : initials}
          </span>
          {!effectiveCollapsed ? (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-[var(--text-primary)]">{displayName}</span>
              <span className="mt-0.5 block truncate text-[10px] text-[var(--text-muted)]">{roleLabel}</span>
            </span>
          ) : null}
          {!effectiveCollapsed ? <ChevronDown size={14} className={`shrink-0 text-[var(--text-muted)] transition-transform ${profileOpen ? "rotate-180" : ""}`} /> : null}
        </button>
        <AnimatePresence>
          {profileOpen ? (
            <motion.div role="menu" aria-label="User account menu" initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} className={`absolute z-50 mb-2 w-56 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-1.5 shadow-2xl ${effectiveCollapsed ? "bottom-2 left-[68px]" : "bottom-[58px] left-2"}`}>
              <Link href="/profile" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"><User size={15} className="text-[var(--accent-strong)]" />My Profile</Link>
              <Link href="/settings" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"><Settings size={15} />Account Settings</Link>
              <Link href="/support" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"><HelpCircle size={15} />Help & Support</Link>
              <button type="button" role="menuitem" onClick={() => void handleLogout()} className="mt-1 flex min-h-10 w-full items-center gap-2.5 rounded-lg border-t border-[var(--border-subtle)] px-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"><LogOut size={15} />Sign Out</button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </footer>
      <AnimatePresence>
        {effectiveCollapsed && activeTooltip ? (
          <motion.div
            role="tooltip"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            className="pointer-events-none fixed left-[68px] z-[9999] -translate-y-1/2 rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-xl"
            style={{ top: activeTooltip.top }}
          >
            {activeTooltip.title}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.aside>
  );
}
