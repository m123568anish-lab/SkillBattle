"use client";

import { useId } from "react";
import Link from "next/link";

export interface QubiraLogoProps {
  variant?: "full" | "icon" | "wordmark";
  size?: "sm" | "md" | "lg" | "xl";
  href?: string;
  showTagline?: boolean;
  portalBadge?: string;
  className?: string;
  tone?: "default" | "white" | "dark";
}

const symbolPath =
  "M22 6h16l20 20v12L40 56H24L6 38V22L22 6Zm1 10-11 11v9l14 14h13l11-11v-9L34 16H23Z";

export function QubiraIcon({
  size = 32,
  className = "",
  tone = "default",
}: {
  size?: number;
  className?: string;
  tone?: "default" | "white" | "dark";
}) {
  const gradientId = useId().replace(/:/g, "");
  const monochrome = tone !== "default";
  const foreground = tone === "white" ? "#F4F6FC" : "#090B10";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="7" y1="8" x2="57" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B7CFF" />
          <stop offset=".54" stopColor="#5B8CFF" />
          <stop offset="1" stopColor="#45D6E8" />
        </linearGradient>
      </defs>
      <path
        d={symbolPath}
        fill={monochrome ? foreground : `url(#${gradientId})`}
        fillRule="evenodd"
        clipRule="evenodd"
      />
      <path
        d="m37 37 19 19"
        stroke={monochrome ? foreground : `url(#${gradientId})`}
        strokeWidth="7"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function QubiraLogo({
  variant = "full",
  size = "md",
  href,
  showTagline = false,
  portalBadge,
  className = "",
  tone = "default",
}: QubiraLogoProps) {
  const iconSizeMap = { sm: 30, md: 38, lg: 48, xl: 60 };
  const textStyleMap = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-xl",
    xl: "text-3xl",
  };
  const wordmarkColor = tone === "white"
    ? "text-[#F4F6FC]"
    : tone === "dark"
      ? "text-[#090B10]"
      : "text-[var(--text-primary)]";

  const content = (
    <span className={`group inline-flex items-center gap-2.5 select-none ${className}`}>
      {variant !== "wordmark" && (
        <QubiraIcon size={iconSizeMap[size]} tone={tone} />
      )}

      {variant !== "icon" && (
        <span className="flex flex-col leading-none">
          <span className="flex items-center gap-1.5">
            <span className={`font-black tracking-[0.16em] transition-colors group-hover:text-[var(--accent-strong)] ${textStyleMap[size]} ${wordmarkColor}`}>
              QUBIRA
            </span>
            {portalBadge && (
              <span className="rounded border border-[var(--border-default)] bg-[var(--accent)]/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-[var(--accent-strong)]">
                {portalBadge}
              </span>
            )}
          </span>
          {showTagline && (
            <span className="mt-1.5 text-[9px] font-semibold tracking-[0.18em] uppercase text-[var(--text-muted)]">
              Learn. Build. Compete.
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="Qubira — Learn. Build. Compete."
        title="Qubira — Learn. Build. Compete."
        className="transition-opacity hover:opacity-95"
      >
        {content}
      </Link>
    );
  }

  return content;
}

export default QubiraLogo;
