"use client";
import { covered, totals } from "@/components/battle/questionCycle";

import { HubLinks } from "@/components/student/StudentChoices";
import styles from "@/components/student/LearningHub.module.css";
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
  const today = dayKey();
  const remaining = (Object.keys(tracks) as Track[]).filter(
    (t) => !stats[t]?.days.includes(today),
  );
  const done = Object.keys(tracks).length - remaining.length;
  const next = remaining.sort(
    (a, b) => (stats[a]?.rounds ?? 0) - (stats[b]?.rounds ?? 0),
  )[0];
  return (
    <section aria-label="Placement rounds" className="space-y-4">
      <div className={styles.goal}>
        <div>
          <h2>Placement rounds</h2>
          <b>{done} / 4 today</b>
        </div>
        <div aria-hidden="true">
          {Object.keys(tracks).map((t, i) => (
            <i key={t} data-done={i < done} />
          ))}
        </div>
        <p>
          {done === 4
            ? "Daily goal complete. Replay any skill or review mistakes."
            : "Finish one round in each skill today."}
        </p>
      </div>
      <div className={styles.rounds}>
        {(Object.keys(tracks) as Track[]).map((t) => {
          const [Icon, hint, color] = tracks[t],
            p = stats[t];
          return (
            <Link key={t} href={"/battle/round?track=" + t} prefetch={false}>
              <div className="flex items-center justify-between">
                <span
                  className="rounded-xl p-2.5 text-black"
                  style={{ backgroundColor: color }}
                >
                  <Icon size={21} />
                </span>
                {p?.days.includes(today) ? (
                  <b>✓ Today</b>
                ) : next === t && done > 0 ? (
                  <b>Next →</b>
                ) : (
                  <ArrowUpRight size={19} />
                )}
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
      <HubLinks battle />
      {id && <Revision id={id} key={"revision" + id} />}
      {id && <ArenaGoals key={id} stats={stats} />}
    </section>
  );
}
