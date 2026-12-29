"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import type { DashboardResponse } from "@/types/dashboard";

export default function PlacementPlan({
  dashboard,
}: {
  dashboard: DashboardResponse;
}) {
  const state = dashboard.command_center?.student_state;
  const target = state?.target_company?.trim();
  const gap = dashboard.command_center?.skill_gaps?.[0]?.skill_name;
  const minutes = Math.max(5, Math.round(state?.study_hours?.minutes || 30));
  const chunk = Math.floor(minutes / 3);
  const base = "/practice/placement";
  const tasks = [
    ["Warm up", "/practice/session?count=5", chunk],
    [
      target ? "Prepare for " + target : "Solve a coding problem",
      target
        ? base + "?company=" + encodeURIComponent(target)
        : "/practice/coding",
      minutes - 2 * chunk,
    ],
    ["Review mistakes", base + "?tab=review", chunk],
  ] as const;
  const [day, setDay] = useState("");
  useEffect(() => {
    const update = () =>
      setDay(
        new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
      );
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section
      aria-label="Daily placement plan"
      className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5"
    >
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="text-xl font-bold">
          Today’s placement plan · {minutes} min
        </h2>
        <Link className="underline" href={base + "?tab=mock"}>
          Take a timed mock →
        </Link>
      </div>
      {gap && <p className="mt-2">Focus today on {gap}.</p>}
      {day && (
        <Checks
          key={dashboard.user.id + day}
          account={dashboard.user.id}
          day={day}
          tasks={tasks}
        />
      )}
    </section>
  );
}
function Checks({
  account,
  day,
  tasks,
}: {
  account: string;
  day: string;
  tasks: readonly (readonly [string, string, number])[];
}) {
  const key = "qubira:daily:" + account;
  const [done, setDone] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v?.day === day && Array.isArray(v.done) ? v.done : [];
    } catch {
      return [];
    }
  });
  const [saved, setSaved] = useState(true);
  return (
    <>
      <div className="my-3 grid gap-3 md:grid-cols-3">
        {tasks.map(([title, url, time]) => (
          <div
            key={url}
            className="flex items-center rounded-xl border border-[var(--border-default)]"
          >
            <label className="grid min-h-12 min-w-11 place-items-center">
              <input
                aria-label={"Done: " + title}
                type="checkbox"
                checked={done.includes(url)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...done, url]
                    : done.filter((x) => x !== url);
                  setDone(next);
                  try {
                    localStorage.setItem(
                      key,
                      JSON.stringify({ day, done: next }),
                    );
                    setSaved(true);
                  } catch {
                    setSaved(false);
                  }
                }}
              />
            </label>
            <Link
              className="flex-1 break-words py-3 pr-2 font-semibold"
              href={url}
            >
              {title} · {time}m →
            </Link>
          </div>
        ))}
      </div>
      <small>
        {tasks.filter(([, url]) => done.includes(url)).length}/3 completed ·{" "}
        {saved
          ? "On this device · resets at midnight IST"
          : "Temporary progress only"}
      </small>
    </>
  );
}
