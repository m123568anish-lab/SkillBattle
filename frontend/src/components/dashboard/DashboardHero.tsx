"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Flame,
  Swords,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import type { UserSummary, DashboardStats } from "@/types/dashboard";
import { formatDashboardNumber } from "@/lib/dashboard-data.mjs";
import styles from "./StudentCard.module.css";

type Props = {
  user: Pick<UserSummary, "full_name" | "avatar" | "avatar_url"> & {
    username?: string;
  };
  stats?: DashboardStats;
  learningGoal?: string;
  nextAction?: string;
};
export default function DashboardHero({
  user,
  stats,
  learningGoal,
  nextAction,
}: Props) {
  const [failed, setFailed] = useState("");
  const name = user.full_name?.trim() || user.username || "Learner";
  const avatar = user.avatar_url || user.avatar;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const percent =
    stats && Number.isFinite(stats.level_progress_percent)
      ? Math.max(0, Math.min(100, stats.level_progress_percent))
      : null;
  const links = [
    ["Practice", "/practice", BookOpen],
    ["Arena", "/battle", Swords],
    ["AI Coach", "/coach", Bot],
    ["Friends", "/friends", Users],
  ] as const;
  return (
    <section className={styles.card} aria-label="Student overview">
      <svg className={styles.art} aria-hidden viewBox="0 0 500 260" fill="none">
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d={`M -5 ${220 + i * 5} C 170 ${245 - i * 9} 240 ${-100 + i * 17} 530 ${36 + i * 6}`}
            stroke="currentColor"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div className={styles.content}>
        <div className={styles.identity}>
          <Link
            href="/profile"
            aria-label="Open my profile"
            className={styles.avatar}
          >
            {avatar && failed !== avatar ? (
              <Image
                src={avatar}
                alt=""
                width={76}
                height={76}
                unoptimized
                onError={() => setFailed(avatar)}
              />
            ) : (
              initials
            )}
            <span>
              <ArrowUpRight size={14} />
            </span>
          </Link>
          <div className="min-w-0">
            <p className={styles.label}>Welcome back</p>
            <h1>{name}</h1>
            {user.username && <p className={styles.handle}>@{user.username}</p>}
          </div>
        </div>
        <div className={styles.progress}>
          <div className="flex items-center justify-between gap-2">
            <strong>Level {stats?.level ?? "—"}</strong>
            <span>
              {stats && Number.isFinite(stats.xp)
                ? formatDashboardNumber(stats.xp)
                : "—"}{" "}
              XP
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Level progress"
            aria-valuenow={percent ?? undefined}
            aria-valuemin={0}
            aria-valuemax={100}
            className={styles.track}
          >
            <div style={{ width: (percent ?? 0) + "%" }} />
          </div>
          <div className="flex justify-between gap-2 text-xs">
            <span>
              {stats &&
              Number.isFinite(stats.xp_to_next_level) &&
              Number.isFinite(stats.level)
                ? formatDashboardNumber(stats.xp_to_next_level) +
                  " XP to level " +
                  (stats.level + 1)
                : "Progress unavailable"}
            </span>
            <b>{percent !== null ? Math.round(percent) + "%" : "—"}</b>
          </div>
        </div>
      </div>
      <div className={styles.stats}>
        <div>
          <Flame size={17} color="#ffc27a" />
          <strong>{stats?.streak ?? "—"}</strong> day streak{" "}
          <span>· Best {stats?.longest_streak ?? "—"}</span>
        </div>
        <div>
          <Trophy size={16} color="#b4baff" />
          <strong>{stats?.battles_won ?? "—"}</strong> wins in{" "}
          {stats?.battles_played ?? "—"} battles
        </div>
      </div>
      {(learningGoal || nextAction) && (
        <div className={styles.goal}>
          <Target size={18} className="shrink-0 mt-0.5" />
          <div>
            {learningGoal && (
              <p>
                <strong>Current goal</strong> · {learningGoal}
              </p>
            )}
            {nextAction && <p>{nextAction}</p>}
          </div>
        </div>
      )}
      <nav aria-label="Student shortcuts" className={styles.actions}>
        {links.map(([label, href, Icon]) => (
          <Link key={href} href={href}>
            <Icon size={18} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </section>
  );
}
