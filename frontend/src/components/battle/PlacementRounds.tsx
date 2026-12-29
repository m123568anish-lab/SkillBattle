"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { Braces, Brain, ListChecks, Mic, ArrowUpRight } from "lucide-react";

export const tracks = {
  MCQ: [ListChecks, "CS fundamentals", "#b5a2ff"],
  Coding: [Braces, "Python • run four tests", "#69ddff"],
  Aptitude: [Brain, "Quantitative reasoning", "#f9b868"],
  Interview: [Mic, "Rehearse & compare", "#69e6ba"],
} as const;
export type Track = keyof typeof tracks;
export type Progress = {
  order: number[];
  offset: number;
  rounds: number;
  days: string[];
  best: number;
};
export function readProgress(id: string, track: Track): Progress {
  try {
    const p = JSON.parse(
      localStorage.getItem("round1:" + id + ":" + track) || "null",
    );
    if (
      p?.order?.length === 50 &&
      new Set(p.order).size === 50 &&
      p.order.every((i: number) => Number.isInteger(i) && i >= 0 && i < 50) &&
      Number.isInteger(p.offset) &&
      p.offset >= 0 &&
      p.offset <= 50 &&
      Array.isArray(p.days)
    )
      return p;
  } catch {}
  return { order: [], offset: 0, rounds: 0, days: [], best: 0 };
}
export function dayKey() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export default function PlacementRounds() {
  const id = useAuthStore((s) => s.user?.id);
  const [stats, setStats] = useState<Partial<Record<Track, Progress>>>({});
  useEffect(() => {
    if (id)
      setStats(
        Object.fromEntries(
          (Object.keys(tracks) as Track[]).map((t) => [t, readProgress(id, t)]),
        ),
      );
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
                    width: (p?.offset || 0) * 2 + "%",
                    backgroundColor: color,
                  }}
                />
              </div>
              <span className="text-xs">
                {p?.offset || 0} / 50 covered · {t === "Coding" ? 2 : 5} per
                round
              </span>
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Solo practice · Progress stays in this browser. Daily goals reset at
        midnight IST.
      </p>
    </section>
  );
}
