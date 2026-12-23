"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, LogOut, Settings, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuthStore } from "@/store/authStore";
import { getPortalCategories, getUserPortalKind } from "@/data/dashboard";
import { usePathname } from "next/navigation";

export default function MobileNavigationSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const sheetRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const portal = getUserPortalKind(user, pathname);
  const categories = getPortalCategories(portal);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    sheetRef.current?.querySelector<HTMLElement>("[data-sheet-close]")?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [open, onClose]);

  const handleLogout = async () => {
    onClose();
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.button
            type="button"
            aria-label="Close navigation sheet"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
          />
          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={reduceMotion ? { opacity: 0 } : { y: "100%" }}
            animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-0 left-0 w-[min(86vw,22rem)] max-h-[82dvh] overflow-y-auto rounded-tr-[28px] border-r border-t border-[var(--border-default)] bg-[var(--surface-elevated)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[24px_-24px_80px_rgba(0,0,0,0.48)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--text-muted)]/50" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-strong)]">Qubira</p>
                <h2 className="text-lg font-black text-[var(--text-primary)]">Explore</h2>
              </div>
              <button
                type="button"
                data-sheet-close
                onClick={onClose}
                aria-label="Close navigation sheet"
                className="grid h-11 w-11 place-items-center rounded-full border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5">
              {categories.map((category) => (
                <section key={category.id} aria-labelledby={`mobile-nav-${category.id}`}>
                  <h3 id={`mobile-nav-${category.id}`} className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {category.label}
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {category.items.filter((item) => item.available && item.href).map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={`${category.id}-${item.title}`}
                          href={item.href!}
                          onClick={onClose}
                          className="flex min-h-12 items-center gap-3 rounded-xl border border-transparent px-3 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
                        >
                          <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)]">
                            <Icon size={17} className="text-[var(--accent-strong)]" />
                          </span>
                          <span className="min-w-0 flex-1">{item.title}</span>
                          <ChevronRight size={16} className="text-[var(--text-muted)]" />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Link href="/settings" onClick={onClose} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-bold text-[var(--text-secondary)]">
                <Settings size={16} /> Settings
              </Link>
              <button type="button" onClick={() => void handleLogout()} className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 text-xs font-bold text-rose-300">
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
