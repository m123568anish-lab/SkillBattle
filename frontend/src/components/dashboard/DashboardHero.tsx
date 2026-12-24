"use client";

import { primary, secondary } from "@/components/student/Horizon";
import Image from "next/image";
import Link from "next/link";
import type { UserSummary, DashboardStats } from "@/types/dashboard";
import { formatDashboardNumber } from "@/lib/dashboard-data.mjs";
interface DashboardHeroProps {
  user: UserSummary;
  stats: DashboardStats;
  learningGoal?: string;
  nextAction?: string;
}

export default function DashboardHero({ user, stats, learningGoal, nextAction }: DashboardHeroProps) {
  const firstName = user.full_name?.trim().split(/\s+/)[0] || user.username || "Learner";
  const level = Number.isFinite(stats.level) ? stats.level : null;
  const progress = Number.isFinite(stats.level_progress_percent)
    ? Math.min(100, Math.max(0, stats.level_progress_percent))
    : null;

  const initials = (user.full_name || user.username || "QB")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const avatarUrl = user.avatar_url || user.avatar || null;
  return (
    <div className="grid min-w-0 gap-4 text-white xl:grid-cols-[minmax(0,1.65fr)_minmax(17rem,1fr)]">
      <section className="q-illustration relative isolate overflow-hidden rounded-[28px] border border-white/10 bg-[#21244a] p-6 sm:p-9">
        <svg
          className="absolute inset-0 -z-10 h-full w-full opacity-30 sm:opacity-100"
          aria-hidden="true"
          viewBox="0 0 620 350"
          preserveAspectRatio="xMaxYMid slice"
        >
          <defs>
            <radialGradient id="qbNebula">
              <stop stopColor="#9374ff" />
              <stop offset="1" stopColor="#21244a" />
            </radialGradient>
          </defs>
          <circle cx="570" cy="50" r="290" fill="url(#qbNebula)" />
          {Array.from({ length: 20 }, (_, i) => (
            <ellipse
              key={i}
              cx="565"
              cy="42"
              rx={65 + i * 9}
              ry={30 + i * 5}
              transform="rotate(-45 565 42)"
              fill="none"
              stroke="white"
              opacity=".21"
            />
          ))}
          <circle cx="530" cy="80" r="22" fill="#83caff" />
          <circle cx="445" cy="52" r="6" fill="#fff" />
        </svg>
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt=""
                width={48}
                height={48}
                unoptimized
                className="h-12 w-12 rounded-xl border border-[var(--accent)]/30 object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="grid h-12 w-12 place-items-center rounded-xl border border-[var(--accent)]/30 bg-[var(--surface-elevated)] font-mono text-base font-bold text-[var(--accent-strong)]"
              >
                {initials || "QB"}
              </div>
            )}
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-100">Student dashboard</p>
        </div>
        <h1 className="mt-7 max-w-lg break-words text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Welcome back, <span className="text-[#a9cdff]">{firstName}</span>
        </h1>
        <p className="mt-4 max-w-md break-words text-sm leading-6 text-slate-100">
          {nextAction || "Pick up a problem, challenge a friend or plan your next study session."}
        </p>
        <div className="mt-7 flex flex-wrap gap-2">
          <Link className={primary} href="/practice">
            Practice & Learn →
          </Link>
          <Link className={secondary} href="/battle">
            Battle Arena
          </Link>
          <Link className={secondary} href="/coach">
            AI Coach
          </Link>
        </div>
      </section>
      <section
        aria-label="Learning progress"
        className="flex flex-col justify-between gap-4 rounded-[28px] border border-white/10 bg-[#111b2e] p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Level progress</h2>
          <span className="text-sm text-[var(--accent-strong)]">{Number.isFinite(stats.xp) ? formatDashboardNumber(stats.xp) : "—"} XP</span>
        </div>
        <div className="relative mx-auto grid h-36 w-36 place-items-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
            <circle cx="70" cy="70" r="60" fill="none" stroke="#29344c" strokeWidth="10" />
            <circle
              cx="70"
              cy="70"
              r="60"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="10"
              pathLength="100"
              strokeDasharray={(progress ?? 0) + " 100"}
              strokeLinecap="round"
            />
            <circle cx="70" cy="70" r="49" fill="none" stroke="#8891ad" strokeDasharray="1 5" />
          </svg>
          <div className="text-center">
            <b className="block text-xl">Level {level ?? "—"}</b>
            <span className="text-sm text-slate-300">{progress == null ? "—" : `${Math.round(progress)}%`}</span>
          </div>
        </div>
        <p className="text-center text-sm text-slate-300">
          {level != null && Number.isFinite(stats.xp_to_next_level) ? `${formatDashboardNumber(stats.xp_to_next_level)} XP to level ${level + 1}` : "Progress unavailable"}
        </p>
        <div className="border-t border-white/10 pt-4">
          <p className="text-xs uppercase tracking-widest text-slate-400">Current goal</p>
          <p className="mt-1 break-words font-semibold">{learningGoal || "No goal set"}</p>
          <p className="mt-2 text-xs text-slate-300">
            {stats.battles_won ?? "—"} wins / {stats.battles_played ?? "—"} battles · {stats.streak ?? "—"} day streak · Best{" "}
            {stats.longest_streak ?? "—"}
          </p>
        </div>
      </section>
    </div>
  );
}
