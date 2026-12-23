"use client";

import { useEffect, useState, Suspense } from "react";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import { getMobileNavigation, getUserPortalKind } from "@/data/dashboard";
import { usePathname, useSearchParams } from "next/navigation";
import GridBackground from "@/components/background/GridBackground";
import PageTransition from "@/components/common/PageTransition";
import { useAuthStore } from "@/store/authStore";
import MobileBottomNavigation from "@/components/mobile/MobileBottomNavigation";
import MobileNavigationSheet from "@/components/mobile/MobileNavigationSheet";

interface Props {
  children: React.ReactNode;
}

function DashboardLayoutInner({ children }: Props) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [textEntryFocused, setTextEntryFocused] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const portal = getUserPortalKind(user, pathname);
  const mobileNavigation = getMobileNavigation(portal);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    const updateTextEntryFocus = () => {
      const activeElement = document.activeElement;
      const isEditableInput =
        activeElement instanceof HTMLInputElement &&
        !activeElement.readOnly &&
        !["button", "checkbox", "radio", "reset", "submit"].includes(activeElement.type);
      setTextEntryFocused(
        isEditableInput ||
          (activeElement instanceof HTMLTextAreaElement && !activeElement.readOnly) ||
          (activeElement instanceof HTMLElement && activeElement.isContentEditable)
      );
    };
    const handleFocusOut = () => window.requestAnimationFrame(updateTextEntryFocus);
    document.addEventListener("focusin", updateTextEntryFocus);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", updateTextEntryFocus);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  const hideDock =
    textEntryFocused ||
    (portal === "student" &&
      ((pathname === "/tasks" && searchParams.has("problem")) ||
        pathname === "/battle/company-speedrun" ||
        (pathname.startsWith("/battle/") &&
          !["/battle/solo", "/battle/lobby", "/battle/new", "/battle/queue", "/battle/waiting", "/battle/create"].includes(pathname))));

  return (
    <main suppressHydrationWarning className="q-shell relative flex h-dvh min-h-dvh overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <GridBackground />
      <Sidebar />
      <MobileNavigationSheet open={mobileDrawerOpen} onClose={() => setMobileDrawerOpen(false)} />

      <section
        id="main-content"
        tabIndex={-1}
        className="relative z-10 min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-transparent outline-none"
      >
        <div className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col px-3 sm:px-6 lg:px-10">
          <TopNavbar
            onToggleMobileNav={() => setMobileDrawerOpen((open) => !open)}
            mobileNavExpanded={mobileDrawerOpen}
          />
          <div className="flex-1 py-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:py-7 sm:pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10">
            <PageTransition>{children}</PageTransition>
          </div>
        </div>
      </section>

      {!hideDock ? (
        <MobileBottomNavigation
          items={mobileNavigation}
          onMore={() => setMobileDrawerOpen(true)}
        />
      ) : null}
    </main>
  );
}

export default function DashboardLayout({ children }: Props) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] text-[var(--text-secondary)]">
          <div className="flex items-center gap-3 text-sm">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
            Loading workspace…
          </div>
        </div>
      }
    >
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </Suspense>
  );
}
