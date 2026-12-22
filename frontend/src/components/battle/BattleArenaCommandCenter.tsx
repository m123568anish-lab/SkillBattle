"use client";

import Horizon, { primary, secondary } from "@/components/student/Horizon";
import Warmup from "@/components/student/Warmup";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  BrainCircuit,
  Flame,
  CheckCircle2,
  Swords,
  Gauge,
  Users,
  Trophy,
  Code2,
  BookOpen,
} from "lucide-react";
import type { BattleHistoryItem } from "@/services/battle.service";

type Skill = {
  skill: string;
  score: number;
  attempts: number;
  verified?: boolean;
  sources?: string[];
};

type UserProfileStats = {
  rating: number | null;
  total_xp: number | null;
  level: number | null;
  battles_count: number | null;
  xp_to_next_level: number | null;
  level_progress_percent: number | null;
  win_rate?: number;
};

export default function BattleArenaCommandCenter({
  skillList,
  averageSkill,
  weakSkills,
  loading,
  profileLoadFailed,
  historyLoadFailed,
  userStats,
  history,
  onRetry,
}: {
  skillList: Skill[];
  averageSkill: number;
  weakSkills: Skill[];
  loading: boolean;
  profileLoadFailed: boolean;
  historyLoadFailed: boolean;
  userStats: UserProfileStats;
  history: BattleHistoryItem[];
  onRetry: () => void;
}) {
  const router = useRouter();

  // Rating Tier Calculation
  const getRatingTier = (rating: number) => {
    if (rating >= 1800)
      return { label: "Grandmaster", color: "text-[#F5F5F5] border-[#D8FF3E]/40 bg-[#D8FF3E]/10" };
    if (rating >= 1500)
      return { label: "Master", color: "text-[#F5F5F5] border-[#D8FF3E]/30 bg-[#D8FF3E]/10" };
    if (rating >= 1300)
      return { label: "Diamond", color: "text-[#D8FF3E] border-[#D8FF3E]/30 bg-[#D8FF3E]/10" };
    if (rating >= 1100)
      return { label: "Platinum", color: "text-[#E4E4E7] border-[#252525] bg-[#101010]" };
    return { label: "Competitor", color: "text-[#A1A1AA] border-[#252525] bg-[#101010]" };
  };

  const ratingTier =
    userStats.rating === null
      ? {
          label: profileLoadFailed ? "Unavailable" : "No data",
          color: "text-slate-300 border-slate-700 bg-slate-800/50",
        }
      : getRatingTier(userStats.rating);
  const levelProgressPercent = Math.min(100, Math.max(0, userStats.level_progress_percent ?? 0));

  return (
    <div className="space-y-6 pb-12 text-white sm:space-y-8">
      <Horizon tone="arena" label="Qubira / Competition" title="Battle Arena">
        <p className="mt-3 max-w-md text-sm leading-6 text-slate-200">
          Test your recall in a solo round or join the multiplayer queue for a live match.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={primary} onClick={() => router.push("/battle/solo?mode=mcq")}>
            Start MCQ Practice
          </button>
          <Link className={secondary} href="/battle/lobby">
            Join queue →
          </Link>
        </div>
      </Horizon>
      <section aria-label="Choose your battle" className="grid gap-3 sm:grid-cols-2">
        {(
          [
            [
              BookOpen,
              "MCQ Practice",
              "Choose a topic, difficulty and round length.",
              "/battle/solo?mode=mcq",
            ],
            [
              Code2,
              "Start Coding Battle",
              "Choose your language and check judge availability.",
              "/battle/solo?mode=coding",
            ],
            [Users, "Multiplayer Queue", "Find an opponent for a head-to-head match.", "/battle/lobby"],
            [Trophy, "Tournaments", "Browse events and competition schedules.", "/tournament"],
          ] as const
        ).map(([Icon, title, description, href]) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#121928] p-5 transition hover:border-orange-300/70"
          >
            <Icon className="shrink-0 text-orange-300" size={24} />
            <div>
              <h2 className="font-bold">{title}</h2>
              <p className="mt-1 text-sm text-slate-300">{description}</p>
            </div>
            <span className="ml-auto group-hover:text-orange-300">↗</span>
          </Link>
        ))}
      </section>
      <Warmup />
      <div className="flex flex-wrap gap-3">
        <Link className={secondary} href="/battle/placement-prep">
          Placement Prep
        </Link>
        <Link className={secondary} href="/analytics">
          Battle History
        </Link>
      </div>
      {/* ── 2. Competitive Profile Metrics ── */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="min-w-0 rounded-2xl border border-[#252525] bg-[#101010] p-3.5 sm:rounded-[24px] sm:p-5"
        >
          <div className="flex min-h-10 flex-wrap items-start justify-between gap-2 sm:items-center">
            <span className="text-[9px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-[#A1A1AA] sm:text-xs sm:tracking-[0.2em]">
              Competitive Rating
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${ratingTier.color}`}
            >
              {ratingTier.label}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="break-all text-2xl font-black text-white sm:text-3xl">
              {userStats.rating ?? (profileLoadFailed ? "Unavailable" : "—")}
            </span>
            <span className="text-[10px] text-slate-400 sm:text-xs">Elo points</span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-400 sm:text-xs">
            Current account rating
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="min-w-0 rounded-2xl border border-[#252525] bg-[#101010] p-3.5 sm:rounded-[24px] sm:p-5"
        >
          <div className="flex min-h-10 flex-wrap items-start justify-between gap-2 sm:items-center">
            <span className="text-[9px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-[#A1A1AA] sm:text-xs sm:tracking-[0.2em]">
              Verified XP & Level
            </span>
            <span className="rounded-full border border-[#D8FF3E]/40 bg-[#D8FF3E]/10 px-2 py-0.5 text-[9px] font-bold text-[#D8FF3E] sm:px-2.5 sm:text-[10px]">
              Level {userStats.level ?? (profileLoadFailed ? "Unavailable" : "—")}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="break-all text-2xl font-black text-[#F5F5F5] sm:text-3xl">
              {userStats.total_xp === null
                ? profileLoadFailed
                  ? "Unavailable"
                  : "—"
                : userStats.total_xp.toLocaleString()}
            </span>
            <span className="text-[10px] text-[#A1A1AA] sm:text-xs">XP</span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#1a1a1a] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#D8FF3E] transition-all duration-500"
              style={{ width: `${levelProgressPercent}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[#A1A1AA]">
            {userStats.xp_to_next_level === null
              ? "Progress unavailable"
              : `${userStats.xp_to_next_level} XP to next level`}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="min-w-0 rounded-2xl border border-[#252525] bg-[#101010] p-3.5 sm:rounded-[24px] sm:p-5"
        >
          <div className="flex min-h-10 items-start justify-between gap-2 sm:items-center">
            <span className="text-[9px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-[#A1A1AA] sm:text-xs sm:tracking-[0.2em]">
              Battles Completed
            </span>
            <div className="rounded-xl border border-[#D8FF3E]/40 bg-[#D8FF3E]/10 p-1.5 text-[#D8FF3E]">
              <Swords size={14} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="break-all text-2xl font-black text-[#F5F5F5] sm:text-3xl">
              {userStats.battles_count ?? (profileLoadFailed ? "Unavailable" : "—")}
            </span>
            <span className="text-[10px] text-[#A1A1AA] sm:text-xs">Total duels</span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#A1A1AA] sm:text-xs">
            Persisted completed battle records
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="min-w-0 rounded-2xl border border-[#252525] bg-[#101010] p-3.5 sm:rounded-[24px] sm:p-5"
        >
          <div className="flex min-h-10 items-start justify-between gap-2 sm:items-center">
            <span className="text-[9px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-[#A1A1AA] sm:text-xs sm:tracking-[0.2em]">
              Placement Score
            </span>
            <div className="rounded-xl border border-[#D8FF3E]/40 bg-[#D8FF3E]/10 p-1.5 text-[#D8FF3E]">
              <Gauge size={14} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="break-all text-2xl font-black text-[#F5F5F5] sm:text-3xl">
              {profileLoadFailed ? "Unavailable" : skillList.length ? `${averageSkill}%` : "No evidence"}
            </span>
            <span className="text-[10px] text-[#A1A1AA] sm:text-xs">Readiness</span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#A1A1AA] sm:text-xs">
            Calculated from verified skill evidence
          </p>
        </motion.div>
      </section>
      {/* ── 5. Skill Intelligence & Placement Readiness ── */}
      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[24px] border border-[#252525] bg-[#101010] p-4 sm:rounded-[28px] sm:p-6"
        >
          <div className="mb-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#D8FF3E]">
                Verified Skill Signals
              </p>
              <h3 className="mt-1 text-xl font-black text-white sm:text-2xl">
                Placement Competency Matrix
              </h3>
            </div>
            <div className="rounded-full border border-[#D8FF3E]/30 bg-[#D8FF3E]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#D8FF3E]">
              {loading ? "Syncing" : "Server Verified"}
            </div>
          </div>

          <div className="space-y-3.5">
            {profileLoadFailed ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 text-sm text-rose-300"
              >
                <span>Skill evidence could not be retrieved from the server.</span>
                <button type="button" onClick={onRetry} className="font-bold underline">
                  Retry
                </button>
              </div>
            ) : skillList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
                No skill signals recorded yet. Complete an MCQ or Coding battle to establish your
                verified placement matrix.
              </div>
            ) : (
              skillList.map((skill) => (
                <div key={skill.skill} className="rounded-2xl border border-white/5 bg-slate-900/60 p-4">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{skill.skill}</span>
                      {skill.verified ? <ShieldCheck size={14} className="text-emerald-400" /> : null}
                    </div>
                    <span className="font-bold text-[#D8FF3E]">{skill.score}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D8FF3E] transition-all duration-500"
                      style={{ width: `${Math.max(6, Math.min(100, skill.score))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                    <span>{skill.attempts} verified attempts</span>
                    <span>Recorded evidence</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>

        {/* AI Guidance & Weakest Links */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col justify-between rounded-[24px] border border-[#252525] bg-[#101010] p-4 sm:rounded-[28px] sm:p-6"
        >
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 text-amber-300">
                <BrainCircuit size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-200">
                  Skill Gap Diagnosis
                </p>
                <h3 className="text-xl font-black text-white sm:text-2xl">Recommended Focus Areas</h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Based on your battle performance and assessment submissions, these subjects require
              reinforcement:
            </p>

            <div className="mt-4 space-y-2.5">
              {weakSkills.length === 0 ? (
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 text-xs text-slate-400">
                  Complete battle challenges to diagnose your weaknesses.
                </div>
              ) : (
                weakSkills.map((skill) => (
                  <div
                    key={skill.skill}
                    className="rounded-2xl border border-white/5 bg-slate-950/60 p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-white text-sm">{skill.skill}</p>
                      <p className="text-[11px] text-slate-400">{skill.attempts} attempts logged</p>
                    </div>
                    <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                      {skill.score}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#D8FF3E]/20 bg-[#D8FF3E]/10 p-4">
            <div className="flex items-center gap-2 text-[#D8FF3E] text-xs font-bold uppercase tracking-wider">
              <Flame size={14} />
              <span>Recommended Next Move</span>
            </div>
            <p className="mt-2 text-xs text-slate-200 leading-relaxed">
              {weakSkills[0]?.skill
                ? `Launch an adaptive session targeting ${weakSkills[0].skill} to close this skill gap before placement evaluations.`
                : "Complete an available practice session to build verified skill evidence."}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => router.push("/battle/solo?mode=mcq")}
                className="rounded-xl bg-[#D8FF3E]/15 border border-[#D8FF3E]/30 px-3 py-1.5 text-xs font-bold text-[#EAFCCB] hover:bg-[#D8FF3E]/25 transition"
              >
                Target with MCQ Practice →
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── 6. Recent Battle Activity (Real Authenticated Data) ── */}
      <section className="rounded-[28px] border border-white/10 bg-[#0b1220]/90 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#D8FF3E]">
              Activity Log
            </p>
            <h3 className="mt-1 text-2xl font-black text-white">Recent Battle Activity</h3>
          </div>
          <button
            type="button"
            onClick={() => router.push("/analytics")}
            className="text-xs font-semibold text-[#D8FF3E] hover:text-[#EAFCCB] transition"
          >
            View Full Analytics →
          </button>
        </div>

        {historyLoadFailed ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-8 text-center text-rose-200"
          >
            <p>Battle history could not be retrieved from the server.</p>
            <button type="button" onClick={onRetry} className="mt-3 font-bold underline">
              Retry
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-slate-400 space-y-3">
            <p className="text-base font-semibold text-white">No battle history recorded yet</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Complete an available practice session or server-created coding battle to record activity
              and build verified skill evidence.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => router.push("/battle/solo?mode=mcq")}
                className="rounded-xl bg-[#D8FF3E] px-4 py-2 text-xs font-bold text-[#101010] hover:bg-[#EAFCCB] transition"
              >
                Play MCQ Practice
              </button>
              <button
                type="button"
                onClick={() => router.push("/battle/solo?mode=coding")}
                className="rounded-xl bg-[#D8FF3E] px-4 py-2 text-xs font-bold text-[#101010] hover:bg-[#EAFCCB] transition"
              >
                Play Coding Battle
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pl-2">Battle</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">Score</th>
                  <th className="pb-3">Result</th>
                  <th className="pb-3">Verified XP</th>
                  <th className="pb-3 pr-2 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {history.map((item) => (
                  <tr key={item.battle_id} className="transition hover:bg-white/[0.02]">
                    <td className="py-3.5 pl-2 font-medium text-white">{item.title || "Battle"}</td>
                    <td className="py-3.5">
                      <span className="rounded-lg bg-white/5 border border-white/10 px-2 py-0.5 text-xs text-slate-300">
                        {item.battle_type || "General"}
                      </span>
                    </td>
                    <td className="py-3.5 font-bold text-white">{item.score} pts</td>
                    <td className="py-3.5">
                      {item.is_winner ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          <CheckCircle2 size={12} /> Winner
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400">
                          {item.rank ? `Rank #${item.rank}` : "Completed"}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 font-bold text-yellow-300">+{item.xp_earned} XP</td>
                    <td className="py-3.5 pr-2 text-right text-xs text-slate-400">
                      {item.created_at ? new Date(item.created_at).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
