"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertCircle } from "lucide-react";

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
  leading?: ReactNode;
}

export default function AuthField({
  label,
  error,
  hint,
  trailing,
  leading,
  id,
  className = "",
  ...props
}: AuthFieldProps) {
  const describedBy = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
        {label}
      </label>
      <div className="relative">
        {leading && <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[var(--text-muted)]">{leading}</span>}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={`h-14 w-full rounded-[14px] border bg-[var(--surface-elevated)] px-4 text-[14px] text-[var(--text-primary)] outline-none transition-all duration-200 placeholder:text-[var(--text-muted)] ${
            leading ? "pl-11" : ""
          } ${trailing ? "pr-12" : ""} ${
            error
              ? "border-[var(--status-danger)]/70 focus:border-[var(--status-danger)] focus:ring-4 focus:ring-[var(--status-danger)]/10"
              : "border-[var(--border-default)] hover:border-[var(--border-focus)]/60 focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/10"
          } disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
          {...props}
        />
        {trailing && <span className="absolute inset-y-0 right-2 flex items-center">{trailing}</span>}
      </div>
      {hint && !error && <p id={`${id}-hint`} className="mt-2 text-xs leading-5 text-[var(--text-muted)]">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-5 text-[var(--status-danger)]">
          <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
