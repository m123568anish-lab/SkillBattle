"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, HelpCircle, LogOut, Settings, User } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { getPortalKind } from "@/data/dashboard";

export default function ProfileMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);
  const portal = getPortalKind(pathname);

  useEffect(() => setAvatarError(false), [user?.avatar_url, user?.avatar]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  if (!isAuthenticated) return null;

  const displayName = user?.full_name || user?.username || "Account";
  const roleLabel = portal === "admin" ? "Platform Admin" : portal === "college" ? "College Admin" : portal === "company" ? "Recruiter" : "Student";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "QB";
  const avatarUrl = user?.avatar_url || user?.avatar || null;

  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label="Open user profile menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-10 items-center gap-2 rounded-xl px-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] md:px-2 ${open ? "bg-[var(--surface-elevated)] text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"}`}
      >
        <span className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-[11px] font-black text-[var(--accent-strong)]">
          {avatarUrl && !avatarError ? <Image src={avatarUrl} alt="" width={32} height={32} unoptimized onError={() => setAvatarError(true)} className="h-full w-full object-cover" /> : initials}
          <span aria-hidden="true" className="absolute bottom-0 right-0 h-2 w-2 rounded-full border-2 border-[var(--surface-card)] bg-[var(--status-success)]" />
        </span>
        <span className="hidden min-w-0 md:block">
          <span className="block max-w-28 truncate text-xs font-bold leading-tight text-[var(--text-primary)]">{displayName}</span>
          <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{roleLabel}</span>
        </span>
        <ChevronDown size={13} aria-hidden="true" className={`hidden text-[var(--text-muted)] transition-transform md:block ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="User account menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(20rem,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--surface-elevated)] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-sm font-black text-[var(--accent-strong)]">
                {avatarUrl && !avatarError ? <Image src={avatarUrl} alt="" width={40} height={40} unoptimized onError={() => setAvatarError(true)} className="h-full w-full object-cover" /> : initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">{displayName}</p>
                <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">{user?.email || roleLabel}</p>
              </div>
            </div>
            <div className="p-1.5">
              <button type="button" onClick={() => navigate("/profile")} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]">
                <User size={16} className="text-[var(--accent-strong)]" />My Profile
              </button>
              <button type="button" onClick={() => navigate("/settings")} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]">
                <Settings size={16} />Account Settings
              </button>
              <button type="button" onClick={() => navigate("/support")} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]">
                <HelpCircle size={16} />Help & Support
              </button>
              <button type="button" onClick={() => void handleLogout()} className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-xl border-t border-[var(--border-subtle)] px-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/10">
                <LogOut size={16} />Sign Out
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
