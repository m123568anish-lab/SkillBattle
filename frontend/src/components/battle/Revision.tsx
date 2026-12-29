"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export const plans = {
  sprint: {
    title: "Aptitude sprint",
    minutes: 5,
    hint: "5 quantitative and reasoning MCQs",
  },
  tcs: {
    title: "TCS practice",
    minutes: 12,
    hint: "6 aptitude + 4 algorithms and Python",
  },
  infosys: {
    title: "Infosys practice",
    minutes: 12,
    hint: "5 logic and number problems + 5 SQL and design",
  },
  accenture: {
    title: "Accenture practice",
    minutes: 10,
    hint: "3 aptitude + 7 web, networks and testing",
  },
  revision: {
    title: "Personal revision",
    minutes: 0,
    hint: "Retry missed questions at your own pace",
  },
};
export type Mode = keyof typeof plans;
type RecordEntry = { q: string; topic: string; correct: boolean };
export function historyFor(id: string): RecordEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem("practice:v1:" + id) || "[]");
    return Array.isArray(data)
      ? data.filter(
          (x) =>
            typeof x?.q === "string" &&
            typeof x.topic === "string" &&
            typeof x.correct === "boolean",
        )
      : [];
  } catch {
    return [];
  }
}
export function record(id: string, rows: RecordEntry[]) {
  try {
    const combined = new Map(historyFor(id).map((x) => [x.q, x]));
    for (const row of rows) combined.set(row.q, row);
    localStorage.setItem(
      "practice:v1:" + id,
      JSON.stringify([...combined.values()]),
    );
    return true;
  } catch {
    return false;
  }
}
export function weak(rows: RecordEntry[]) {
  const groups = new Map<
    string,
    { topic: string; missed: number; total: number }
  >();
  for (const row of rows) {
    const group = groups.get(row.topic) || {
      topic: row.topic,
      missed: 0,
      total: 0,
    };
    group.total++;
    if (!row.correct) group.missed++;
    groups.set(row.topic, group);
  }
  return [...groups.values()]
    .filter((x) => x.missed)
    .sort(
      (a, b) => b.missed - a.missed || b.missed / b.total - a.missed / a.total,
    );
}
export const modeLink = (m: Mode) => "/battle/round?mode=" + m;
export default function Revision({ id }: { id: string }) {
  const [rows, setRows] = useState<RecordEntry[]>([]);
  useEffect(() => {
    const read = () => setRows(historyFor(id));
    read();
    window.addEventListener("pageshow", read);
    return () => window.removeEventListener("pageshow", read);
  }, [id]);
  const topics = weak(rows);
  return (
    <section
      aria-label="Exam practice"
      className="rounded-2xl border border-[var(--border-default)] p-5 space-y-4 bg-[var(--surface-card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-bold text-xl">Exam practice</h3>
        <Link
          className="rounded-xl px-4 py-3 bg-[var(--accent)] text-[var(--text-on-accent)] font-bold"
          href={modeLink("sprint")}
        >
          Aptitude sprint · 5 min
        </Link>
      </div>
      <p className="text-sm">
        Original Qubira company practice sets. These are unofficial and use
        custom timings.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {(["tcs", "infosys", "accenture"] as const).map((key) => (
          <Link
            className="rounded-xl border border-[var(--border-default)] p-4 hover:border-[var(--accent)]"
            key={key}
            href={modeLink(key)}
          >
            <strong>{plans[key].title} ↗</strong>
            <p className="text-sm mt-2">{plans[key].hint}</p>
            <p className="text-xs mt-2">{plans[key].minutes} min</p>
          </Link>
        ))}
      </div>
      <h3 className="font-bold">Topics to revisit</h3>
      <p className="text-sm">
        Latest result per question on this device. Skips count as missed.
      </p>
      {topics.length ? (
        <>
          <div className="flex gap-2 flex-wrap">
            {topics.slice(0, 3).map((t) => (
              <span
                className="rounded-xl p-3 bg-[var(--surface-subtle)] text-sm"
                key={t.topic}
              >
                {t.topic} · {t.missed}/{t.total} missed
              </span>
            ))}
          </div>
          <Link
            href={modeLink("revision")}
            className="inline-block underline py-2"
          >
            Revise up to 5 missed questions →
          </Link>
        </>
      ) : (
        <p>
          {rows.length
            ? "No missed questions left."
            : "Complete an MCQ or aptitude round to build your revision list."}
        </p>
      )}
    </section>
  );
}
