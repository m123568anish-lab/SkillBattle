"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import Link from "next/link";
import api from "@/services/api";
import { Lock, Unlock } from "lucide-react";

interface AchievementRecord {
  id: number;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  earned_at: string | null;
}

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAchievements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<AchievementRecord[]>("/achievements/user");
      setAchievements(response.data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load achievements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAchievements();
  }, [loadAchievements]);

  const unlocked = achievements.filter((a) => a.unlocked);
  const locked = achievements.filter((a) => !a.unlocked);
  const [filter, setFilter] = useState<"All" | "Earned" | "Locked">("All");
  const percent = achievements.length ? Math.round((100 * unlocked.length) / achievements.length) : 0;
  return (
    <DashboardLayout>
      <header className="mb-6 grid gap-6 rounded-[28px] border border-teal-200/20 bg-[radial-gradient(ellipse_at_top_right,#164644,#0e182c_70%)] p-6 text-white sm:grid-cols-[1fr_auto] sm:p-9">
        <div>
          <Link
            href="/leaderboard"
            className="text-xs font-semibold uppercase tracking-widest text-teal-200"
          >
            Rankings ↗
          </Link>
          <h1 className="my-3 text-3xl font-bold tracking-tight sm:text-5xl">Achievements Gallery</h1>
          <p className="text-sm text-slate-300">
            Explore the skills behind each badge and see what to unlock next.
          </p>
        </div>
        {!loading && !error && (
          <div
            className="grid h-32 w-32 place-items-center rounded-full"
            style={{ background: "conic-gradient(#94f1cc " + percent + "%, #ffffff1a 0)" }}
          >
            <div className="grid h-28 w-28 content-center rounded-full bg-[#101b2b] text-center">
              <b className="text-xl">
                {unlocked.length} / {achievements.length}
              </b>
              <span className="text-xs text-teal-200">Unlocked</span>
            </div>
          </div>
        )}
      </header>
      <div className="mb-6 flex gap-2">
        {(["All", "Earned", "Locked"] as const).map((key) => (
          <button
            type="button"
            key={key}
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={
              "rounded-xl px-4 py-3 text-sm font-bold " +
              (filter === key ? "bg-teal-200 text-slate-950" : "bg-white/10 text-white")
            }
          >
            {key}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-slate-200"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadAchievements()}
            className="mt-4 rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/15"
          >
            Retry
          </button>
        </div>
      ) : achievements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-slate-900/30 p-8 text-slate-400">
          No achievements have been recorded for this account yet.
        </div>
      ) : (
        <div className="space-y-8">
          {(["Earned", "Locked"] as const)
            .filter((key) => filter === "All" || key === filter)
            .map((key) => {
              const earned = key === "Earned",
                list = earned ? unlocked : locked,
                Icon = earned ? Unlock : Lock;
              return (
                <section key={key}>
                  <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-100">
                    <Icon size={18} />
                    {key} Achievements ({list.length})
                  </h2>
                  {!list.length && (
                    <p className="text-sm text-slate-300">
                      {earned ? "Your first badge will appear here." : "All available badges unlocked."}
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {list.map((ach) => (
                      <article
                        key={ach.id}
                        className={
                          "rounded-3xl border p-6 text-center text-white motion-safe:transition-transform motion-safe:hover:-translate-y-1 " +
                          (earned
                            ? "border-teal-300/30 bg-gradient-to-b from-teal-400/10 to-[#101728]"
                            : "border-white/10 bg-[#121a2a]")
                        }
                      >
                        <div
                          aria-hidden="true"
                          className={
                            "mx-auto mb-5 grid h-20 w-20 place-items-center rounded-full border-4 border-double text-4xl " +
                            (earned
                              ? "border-amber-200/60 bg-amber-300/10"
                              : "border-slate-500 grayscale")
                          }
                        >
                          {ach.icon || <Icon />}
                        </div>
                        <h3 className="font-bold">{ach.title}</h3>
                        <p className="my-3 text-sm leading-6 text-slate-300">{ach.description}</p>
                        <p className="text-xs font-bold text-teal-200">
                          {earned
                            ? ach.earned_at
                              ? "Earned " + new Date(ach.earned_at).toLocaleDateString()
                              : "Recorded"
                            : "Not yet unlocked"}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
      )}
    </DashboardLayout>
  );
}
