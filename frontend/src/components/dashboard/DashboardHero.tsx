"use client";

import Horizon, { primary, secondary } from "@/components/student/Horizon";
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
  const level = Math.max(1, Number.isFinite(stats.level) ? stats.level : 1);
  const progress = Number.isFinite(stats.level_progress_percent)
    ? Math.min(100, Math.max(0, stats.level_progress_percent))
    : 0;

  const initials = (user.full_name || user.username || "QB")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const avatarUrl = user.avatar_url || user.avatar || null;
  return (
    <>
      <Horizon tone="home" title={"Welcome back, " + firstName} label="Student dashboard">
        <p className="mt-4 break-words text-sm leading-6 text-slate-200">
          {nextAction || "Start a practice session or challenge a friend in the arena."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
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
      </Horizon>
      <section
        aria-label="Learning progress"
        className="grid items-center gap-5 rounded-2xl border border-white/10 bg-[#121928] p-5 text-white lg:grid-cols-[1fr_1fr_auto]"
      >
        <div className="flex min-w-0 items-center gap-3">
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
          <div className="min-w-0">
            <p className="text-xs text-slate-400">Current goal</p>
            <p className="break-words font-semibold">{learningGoal || "Build a practice habit"}</p>
          </div>
        </div>
        <div>
          <div className="flex justify-between text-sm">
            <b>Level {level}</b>
            <span>{formatDashboardNumber(stats.xp)} XP</span>
          </div>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-700">
            <div className="h-full rounded-full bg-[#dcfc70]" style={{ width: progress + "%" }} />
          </div>
          <p className="text-xs text-slate-300">
            {formatDashboardNumber(stats.xp_to_next_level)} XP to level {level + 1}
          </p>
        </div>
        <p className="text-sm leading-6 text-slate-300">
          {stats.battles_won} wins / {stats.battles_played} battles
          <br />
          {stats.streak} days active in a row · Best {stats.longest_streak}
        </p>
      </section>
    </>
  );
}
