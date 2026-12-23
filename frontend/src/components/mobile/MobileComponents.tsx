"use client";

import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

export function MobilePageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-3 lg:hidden">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-strong)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1 text-[22px] font-black leading-tight tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-[30rem] text-xs leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function MobileCard({
  children,
  className = "",
  as = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  const Component = as;
  return (
    <Component
      className={`rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.12)] ${className}`}
    >
      {children}
    </Component>
  );
}

export function MobileEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--surface-card)] px-5 text-center">
      {icon ? <div className="mb-3 text-[var(--accent-strong)]">{icon}</div> : null}
      <p className="text-sm font-bold text-[var(--text-primary)]">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function MobileLoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-44 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)]">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
        <LoaderCircle className="h-4 w-4 animate-spin text-[var(--accent-strong)]" />
        {label}
      </div>
    </div>
  );
}
