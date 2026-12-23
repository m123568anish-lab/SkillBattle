"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { PortalNavItem } from "@/data/dashboard";

export default function MobileBottomNavigation({
  items,
  onMore,
}: {
  items: PortalNavItem[];
  onMore: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();

  const isActive = (href?: string) => {
    if (!href) return false;
    const [targetPath, query = ""] = href.split("?");
    if (query) {
      if (pathname !== targetPath) return false;
      const targetParams = new URLSearchParams(query);
      return Array.from(targetParams.entries()).every(([key, val]) => searchParams.get(key) === val);
    }
    if (["/dashboard", "/college/dashboard", "/company/dashboard", "/admin"].includes(targetPath)) {
      return pathname === targetPath;
    }
    return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
  };

  return (
    <nav aria-label="Primary mobile navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-default)] bg-[var(--surface-card)]/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_-12px_36px_rgba(0,0,0,0.28)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid h-[58px] max-w-[32rem] grid-cols-5 items-center">
        {items.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          const content = (
            <>
              {active ? (
                <motion.span layoutId="mobile-nav-active" className="absolute inset-0 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/12" transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 30 }} />
              ) : null}
              <Icon size={20} strokeWidth={active ? 2.5 : 2} className="relative z-10" />
              <span className="relative z-10 max-w-full truncate">{item.title}</span>
            </>
          );

          if (!item.href) {
            return (
              <button key={item.title} type="button" onClick={onMore} aria-label="Open more navigation" className="relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold text-[var(--text-muted)] active:scale-[0.96]">
                {content}
              </button>
            );
          }

          return (
            <Link key={item.title} href={item.href} aria-current={active ? "page" : undefined} className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${active ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)]"}`}>
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
