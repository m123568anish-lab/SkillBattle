"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import Link from "next/link";
import {
  leaderboardService,
  type LeaderboardEntry as ApiLeaderboardEntry,
  type MyRankResponse,
} from "@/services/leaderboard.service";
import { useAuthStore } from "@/store/authStore";
import { Trophy, Medal, Crown, Search } from "lucide-react";

type LeaderboardEntry = ApiLeaderboardEntry & { is_current_user: boolean };

export default function LeaderboardPage() {
  const currentUser = useAuthStore((state) => state.user);

  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<MyRankResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rankFailed, setRankFailed] = useState(false);
  const [sort, setSort] = useState<"rank" | "xp" | "wins">("rank");
  const [searchQuery, setSearchQuery] = useState("");

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRankFailed(false);
    setMyRank(null);
    setBoard([]);
    try {
      const [leaderboardResponse, rankResponse] = await Promise.all([
        leaderboardService.getLeaderboard(),
        leaderboardService.getMyRank().catch(() => null),
      ]);
      const entries = leaderboardResponse.leaderboard.map((item, index) => ({
        ...item,
        rank: item.rank > 0 ? item.rank : index + 1,
        is_current_user: item.user_id === currentUser?.id,
      }));
      setBoard(entries);
      setMyRank(rankResponse);
      setRankFailed(!rankResponse);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the leaderboard.");
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const filteredBoard = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return board
      .filter(
        (entry) =>
          entry.username.toLowerCase().includes(query) ||
          (entry.full_name?.toLowerCase().includes(query) ?? false),
      )
      .sort((a, b) => (sort === "rank" ? a.rank - b.rank : b[sort] - a[sort] || a.rank - b.rank));
  }, [board, searchQuery, sort]);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Crown className="h-5 w-5 text-amber-400 fill-amber-400/20" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-slate-300" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <span className="text-xs font-mono font-bold text-slate-400 w-5 text-center">{rank}</span>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 pb-12">
        <header className="relative isolate overflow-hidden rounded-[28px] border border-amber-300/20 bg-gradient-to-br from-[#36243c] via-[#191b32] to-[#101529] p-5 text-white sm:p-8">
          <Trophy
            aria-hidden="true"
            size={185}
            className="absolute -right-4 -top-6 -z-10 -rotate-12 text-amber-200/10"
          />
          <Link href="/battle" className="text-xs font-bold uppercase tracking-widest text-amber-200">
            ← Qubira Arena
          </Link>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Qubira Rankings</h1>
          <Link
            href="/achievements"
            className="mt-4 inline-block text-sm text-slate-200 underline underline-offset-4"
          >
            View achievements →
          </Link>
          {filteredBoard.length >= 3 && !searchQuery && sort === "rank" && (
            <div aria-label="Top competitors" className="mt-6 grid items-end gap-3 sm:grid-cols-3">
              {filteredBoard.slice(0, 3).map((player, i) => (
                <div
                  key={player.user_id}
                  className={
                    "min-w-0 rounded-2xl border p-4 " +
                    (i === 0
                      ? "border-amber-200/50 bg-amber-300/10 sm:col-start-2 sm:row-start-1 sm:py-8"
                      : i === 1
                        ? "border-slate-300/25 bg-white/5 sm:col-start-1 sm:row-start-1"
                        : "border-orange-300/25 bg-orange-300/5")
                  }
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 font-bold">
                      {getRankBadge(player.rank)} #{player.rank}
                    </span>
                    <span className="text-sm font-bold text-amber-100">
                      {player.xp.toLocaleString()} XP
                    </span>
                  </div>
                  <h2 className="mt-3 break-words text-lg font-bold">
                    {player.full_name || player.username}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {player.wins} wins · {player.win_rate}% win rate · {player.streak} day streak
                  </p>
                </div>
              ))}
            </div>
          )}
        </header>
        {rankFailed && (
          <p role="status" className="text-sm text-amber-200">
            Personal rank unavailable.{" "}
            <button className="underline" onClick={() => void loadLeaderboard()}>
              Retry
            </button>
          </p>
        )}
        {/* Current User Rank Pinned Banner */}
        {myRank?.rank !== null && myRank && (
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent)]/[0.06] p-4 sm:flex-row sm:p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 font-mono text-sm font-bold text-[var(--accent-strong)]">
                #{myRank.rank}
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-strong)]">
                  Your Current Standing
                </span>
                <h4 className="text-base font-bold text-white">
                  {currentUser?.full_name || currentUser?.username || "Your account"}
                </h4>
                <span className="text-xs text-slate-400">
                  Among {myRank.total_users.toLocaleString()} eligible students
                </span>
              </div>
            </div>
            <div className="flex items-center gap-6 text-right">
              <div>
                <div className="font-mono text-base font-black text-white">
                  {myRank.xp.toLocaleString()} XP
                </div>
                <span className="text-[11px] text-slate-400">Persisted XP</span>
              </div>
              <div>
                <div className="font-mono text-base font-black text-emerald-400">{myRank.level}</div>
                <span className="text-[11px] text-slate-400">Level</span>
              </div>
            </div>
          </div>
        )}

        {/* Search & Scope Filters Bar */}
        <div className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:p-5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2" aria-label="Sort standings">
              {(["rank", "xp", "wins"] as const).map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={sort === key}
                  onClick={() => setSort(key)}
                  className={
                    "rounded-xl px-4 py-3 text-sm font-semibold " +
                    (sort === key ? "bg-amber-200 text-slate-950" : "bg-white/5 text-slate-200")
                  }
                >
                  {key === "rank" ? "Rank" : key === "xp" ? "Most XP" : "Most wins"}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search competitors by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search competitors by name"
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] py-2 pl-10 pr-4 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--border-focus)]/20"
              />
            </div>
          </div>
        </div>

        {/* Main Ranking Table */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 text-rose-200"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadLeaderboard()}
              className="mt-3 rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/15"
            >
              Retry
            </button>
          </div>
        )}
        <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)]">
          <div className="divide-y divide-[var(--border-subtle)] md:hidden">
            {loading ? (
              <p className="p-6 text-center text-sm text-[var(--text-muted)]">Loading rankings…</p>
            ) : error ? (
              <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                Leaderboard data is unavailable.
              </p>
            ) : filteredBoard.length === 0 ? (
              <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                {searchQuery
                  ? `No students found matching "${searchQuery}".`
                  : "No eligible student records are available yet."}
              </p>
            ) : (
              filteredBoard.map((entry) => (
                <article
                  key={entry.user_id}
                  className={`p-4 ${entry.is_current_user ? "bg-[var(--accent)]/[0.06]" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)]">
                        {getRankBadge(entry.rank)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {entry.full_name || entry.username}
                          {entry.is_current_user && (
                            <span className="ml-2 text-xs font-medium text-[var(--accent-strong)]">
                              You
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">@{entry.username}</p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold text-[var(--accent-strong)]">
                      {entry.rating}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 pl-12 text-xs">
                    <div>
                      <span className="block text-[var(--text-muted)]">XP</span>
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {entry.xp.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">Record</span>
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {entry.wins}W / {entry.losses}L
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">Win rate</span>
                      <span className="font-mono font-semibold text-[var(--status-success)]">
                        {entry.win_rate}%
                      </span>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 w-16 text-center">Rank</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Rating (ELO)</th>
                  <th className="py-3.5 px-4">Total XP</th>
                  <th className="py-3.5 px-4">Record (W/L)</th>
                  <th className="py-3.5 px-4 text-right">Win Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Loading latest ladder rankings...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-rose-300">
                      Leaderboard data is unavailable.
                    </td>
                  </tr>
                ) : filteredBoard.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      {searchQuery
                        ? `No students found matching "${searchQuery}".`
                        : "No eligible student records are available yet."}
                    </td>
                  </tr>
                ) : (
                  filteredBoard.map((entry) => (
                    <tr
                      key={entry.user_id}
                      className={`hover:bg-white/[0.03] transition-colors ${
                        entry.is_current_user ? "bg-[var(--accent)]/[0.06] font-bold" : ""
                      }`}
                    >
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex justify-center">{getRankBadge(entry.rank)}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center font-bold text-white text-xs">
                            {entry.username.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-white block">
                              {entry.full_name || entry.username}
                              {entry.is_current_user && (
                                <span className="ml-2 rounded border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-1.5 py-0.5 text-[10px] font-normal text-[var(--accent-strong)]">
                                  You
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] text-slate-500">@{entry.username}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-black text-[var(--accent-strong)]">
                        {entry.rating}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {entry.xp.toLocaleString()} XP
                      </td>

                      <td className="py-3.5 px-4 text-slate-400 font-mono">
                        {entry.wins}W / {entry.losses}L
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <span className="font-mono font-bold text-emerald-400">{entry.win_rate}%</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
