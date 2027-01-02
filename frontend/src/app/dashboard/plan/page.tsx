"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuthStore } from "@/store/authStore";
import {
  historyFor,
  weak,
  plans,
  modeLink,
} from "@/components/battle/Revision";
import { drills } from "@/app/practice/coding/companyDrills";
const Notebook = dynamic(() => import("./Notebook"), {
  loading: () => <p>Opening notebook…</p>,
});
const companies = ["tcs", "infosys", "accenture"] as const;
type Company = (typeof companies)[number];
type Plan = { company: Company; done: number[] };
const card =
  "rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 sm:p-7 space-y-4 min-w-0";
const action =
  "inline-flex justify-center items-center rounded-xl px-4 min-h-12 text-sm font-bold bg-[var(--accent)] text-[var(--text-on-accent)]";
const muted = "text-sm leading-6 text-[var(--text-secondary)]";
function Planner({ id }: { id: string }) {
  const key = "qubira:plan:v1:" + id;
  const [plan, set] = useState<Plan | null>(null);
  const [rows, read] = useState<ReturnType<typeof historyFor>>([]);
  const [warning, warn] = useState(false);
  const [open, show] = useState(false);
  useEffect(() => {
    const refresh = () => {
      read(historyFor(id));
      let initial: Plan = { company: "tcs", done: [] };
      try {
        const p = JSON.parse(localStorage.getItem(key) || "null");
        if (companies.includes(p?.company) && Array.isArray(p.done))
          initial = {
            company: p.company,
            done: Array.from(
              new Set<number>(
                p.done.filter(
                  (n: number) => Number.isInteger(n) && n >= 0 && n < 30,
                ),
              ),
            ),
          };
      } catch {
        warn(true);
      }
      set(initial);
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [id, key]);
  function save(next: Plan) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  if (!plan) return <p role="status">Loading your plan…</p>;
  const { company, done } = plan;
  const gaps = weak(rows);
  const missed = rows.filter((r) => !r.correct);
  const score = rows.length
    ? Math.round((100 * (rows.length - missed.length)) / rows.length)
    : null;
  const coding = drills.filter(
    (d) => d.tags[0].toLowerCase() === company + " prep",
  );
  const tasks = Array.from({ length: 30 }, (_, i) => {
    const cycle = Math.floor(i / 6);
    const drill = coding[cycle % coding.length];
    return [
      ["Aptitude sprint", modeLink("sprint")],
      ["CS fundamentals", "/battle/round?track=MCQ"],
      drill
        ? [drill.title || "Company coding", "/practice/coding?drill=" + drill.slug]
        : ["Coding challenge", "/battle/round?track=Coding"],
      ["Interview rehearsal", "/battle/round?track=Interview"],
      [plans[company].title, modeLink(company)],
      missed.length
        ? ["Review missed questions", modeLink("revision")]
        : ["Reasoning practice", "/battle/round?track=Aptitude"],
    ][i % 6];
  });
  const next = tasks.findIndex((_, i) => !done.includes(i));
  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-8">
      <Link href="/dashboard" className="underline inline-block py-3">
        ← Dashboard
      </Link>
      <section className={card}>
        <div className="flex flex-wrap justify-between gap-5 items-center">
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-[var(--accent-strong)]">
              Placement · 30 days
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold mt-2">
              {next < 0
                ? "Plan complete"
                : "Day " + (next + 1) + " · " + tasks[next][0]}
            </h1>
          </div>
          {next >= 0 && (
            <Link className={action} href={tasks[next][1]}>
              Start day {next + 1} →
            </Link>
          )}
        </div>
        <div className="flex gap-1" aria-hidden>
          {tasks.map((_, i) => (
            <span
              key={i}
              className={
                "h-2 rounded-full flex-1 " +
                (done.includes(i)
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--border-default)]")
              }
            />
          ))}
        </div>
        <p className={muted}>
          {done.length} of 30 days checked off · Saved in this browser for your
          account.
        </p>
        {warning && (
          <p role="alert">
            Storage unavailable. Changes may be lost after refresh.
          </p>
        )}
      </section>
      <div className="grid md:grid-cols-2 gap-5">
        <section className={card}>
          <h2 className="font-bold text-xl">Practice readiness</h2>
          <strong className="block text-4xl text-[var(--accent-strong)]">
            {score === null ? "No results yet" : score + "%"}
          </strong>
          <p className={muted}>
            {rows.length - missed.length} of {rows.length} unique questions
            correct. Based on your latest answer per question in Arena MCQ,
            aptitude and company practice on this device. This measures practice
            accuracy only.
          </p>
          {gaps.slice(0, 3).map((g) => (
            <div key={g.topic}>
              <div className="flex justify-between gap-2 text-sm">
                <span>{g.topic}</span>
                <span>
                  {g.total - g.missed}/{g.total} correct
                </span>
              </div>
              <progress
                aria-label={g.topic}
                className="w-full h-2 accent-[var(--accent)]"
                max={g.total}
                value={g.total - g.missed}
              />
            </div>
          ))}
          {gaps.length > 0 && (
            <Link
              className="inline-block underline py-3"
              href={modeLink("revision")}
            >
              Retry mistakes · focus on {gaps[0].topic}
            </Link>
          )}
        </section>
        <section className={card}>
          <h2 className="font-bold text-xl">Target company</h2>
          <div className="flex flex-wrap gap-2">
            {companies.map((c) => (
              <button
                key={c}
                aria-pressed={company === c}
                className={
                  company === c
                    ? action
                    : "border rounded-xl px-3 min-h-12 text-sm"
                }
                onClick={() => save({ company: c, done })}
              >
                {plans[c].title.split(" ")[0]}
              </button>
            ))}
          </div>
          <p className={muted}>
            {plans[company].hint} · {plans[company].minutes} min. These
            independent practice sets change your plan and keep completed days
            checked.
          </p>
          <Link className={action} href={modeLink(company)}>
            Start mock test
          </Link>
          {coding.map((d) => (
            <Link
              key={d.id}
              prefetch={false}
              className="block underline py-2"
              href={"/practice/coding?drill=" + d.slug}
            >
              {d.title} · {d.difficulty}
            </Link>
          ))}
        </section>
      </div>
      <section className={card}>
        <button
          className="flex w-full items-center justify-between min-h-11 text-lg font-bold"
          aria-expanded={open}
          onClick={() => show(!open)}
        >
          Mistake notebook ({missed.length}){" "}
          <span aria-hidden>{open ? "−" : "+"}</span>
        </button>
        {open &&
          (missed.length ? (
            <Notebook missed={missed} />
          ) : (
            <p>
              No missed questions saved. Start a mock test to build your
              notebook.
            </p>
          ))}
      </section>
      <section className={card}>
        <h2 className="text-xl font-bold">Daily checklist</h2>
        {Array.from({ length: 5 }, (_, j) => (
          <details key={j} open={Math.floor(next / 6) === j}>
            <summary className="cursor-pointer py-3 font-semibold">
              Days {6 * j + 1}–{6 * j + 6} ·{" "}
              {done.filter((n) => Math.floor(n / 6) === j).length}/6
            </summary>
            {tasks.slice(j * 6, j * 6 + 6).map(([title, url], k) => {
              const i = j * 6 + k;
              return (
                <div
                  key={i}
                  className="flex items-center border-t border-[var(--border-default)]"
                >
                  <label className="flex items-center justify-center w-12 h-14 shrink-0">
                    <input
                      className="size-5 accent-[var(--accent)]"
                      type="checkbox"
                      aria-label={"Day " + (i + 1) + " complete"}
                      checked={done.includes(i)}
                      onChange={(e) =>
                        save({
                          company,
                          done: e.target.checked
                            ? [...done, i]
                            : done.filter((n) => n !== i),
                        })
                      }
                    />
                  </label>
                  <Link
                    prefetch={false}
                    href={url}
                    className="py-3 underline text-sm"
                  >
                    {i + 1}. {title}
                  </Link>
                </div>
              );
            })}
          </details>
        ))}
      </section>
    </div>
  );
}
export default function Page() {
  const id = useAuthStore((s) => s.user?.id);
  return (
    <DashboardLayout>{id && <Planner key={id} id={id} />}</DashboardLayout>
  );
}
