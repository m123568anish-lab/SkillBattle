"use client";
import { covered, totals } from "@/components/battle/questionCycle";

import Revision from "./Revision";
import ArenaGoals from "./ArenaGoals";
import { localProgress, syncProgress } from "./ProgressSync";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { Braces, Brain, ListChecks, Mic, ArrowUpRight } from "lucide-react";

export const tracks = {
  MCQ: [ListChecks, "CS fundamentals", "#b5a2ff"],
  Coding: [Braces, "Python • run four tests", "#69ddff"],
  Aptitude: [Brain, "Aptitude & reasoning · MCQs", "#f9b868"],
  Interview: [Mic, "Rehearse & compare", "#69e6ba"],
} as const;
export type Track = keyof typeof tracks;
export type Progress = {
  order: number[];
  offset: number;
  rounds: number;
  days: string[];
  best: number;
  latest?: number;
  attempted?: number;
  pending?: boolean;
};
export const readProgress = localProgress;
export function dayKey() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export default function PlacementRounds() {
  const id = useAuthStore((s) => s.user?.id);
  const [stats, setStats] = useState<Partial<Record<Track, Progress>>>({});
  const [sync, setSync] = useState("Checking progress…");
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const keys = Object.keys(tracks) as Track[];
    const refresh = () =>
      setStats(Object.fromEntries(keys.map((t) => [t, readProgress(id, t)])));
    refresh();
    syncProgress(id, keys)
      .then(() => {
        if (alive) {
          refresh();
          setSync("New rounds sync across devices.");
        }
      })
      .catch(() => {
        if (alive)
          setSync(
            "Showing progress saved on this device. Reopen the arena to retry sync.",
          );
      });
    return () => {
      alive = false;
    };
  }, [id]);
  const done = Object.values(stats).filter((p) =>
    p.days.includes(dayKey()),
  ).length;
  return (
    <section aria-label="Placement rounds" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Placement rounds</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Today’s goal · Finish one round in each skill
          </p>
        </div>
        <span className="rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-sm font-bold">
          {done} / 4 today
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(tracks) as Track[]).map((t) => {
          const [Icon, hint, color] = tracks[t],
            p = stats[t];
          return (
            <Link
              key={t}
              href={"/battle/round?track=" + t}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 hover:border-[var(--accent)]"
            >
              <div className="flex items-center justify-between">
                <span
                  className="rounded-xl p-2.5 text-black"
                  style={{ backgroundColor: color }}
                >
                  <Icon size={21} />
                </span>
                <ArrowUpRight size={19} />
              </div>
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="text-sm text-[var(--text-secondary)]">{hint}</p>
              <div className="my-3 h-1 overflow-hidden rounded bg-[var(--surface-subtle)]">
                <div
                  className="h-full"
                  style={{
                    width: (100 * covered(t, p?.rounds || 0)) / totals[t] + "%",
                    backgroundColor: color,
                  }}
                />
              </div>
              <span className="text-xs">
                {covered(t, p?.rounds || 0)} / {totals[t]} covered ·{" "}
                {t === "Coding" ? 2 : 5} per round
              </span>
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Solo practice · {sync} Daily goals reset at midnight IST.
      </p>
      {id && <Revision id={id} key={"revision" + id} />}
      {id && <ArenaGoals key={id} stats={stats} />}
    </section>
  );
}
