"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  historyFor,
  weak,
  plans,
  record,
  modeLink,
  type Mode,
} from "@/components/battle/Revision";
import bank from "./questions.json";
type Question = (typeof bank.MCQ)[number];
const pool: Question[] = [...bank.MCQ, ...bank.Aptitude];
function shuffle<T>(items: T[]) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function build(mode: Mode, id: string) {
  const history = historyFor(id);
  const known = new Set(history.map((x) => x.q));
  function take(list: Question[], n: number, topics?: string[]) {
    return shuffle(list.filter((x) => !topics || topics.includes(x.topic)))
      .sort((a, b) => Number(known.has(a.q)) - Number(known.has(b.q)))
      .slice(0, n);
  }
  if (mode === "revision") {
    const topics = weak(history).map((x) => x.topic);
    const missed = new Set(history.filter((x) => !x.correct).map((x) => x.q));
    return shuffle(pool.filter((x) => missed.has(x.q)))
      .sort((a, b) => topics.indexOf(a.topic) - topics.indexOf(b.topic))
      .slice(0, 5);
  }
  const logic = take(bank.Aptitude, 1, ["Reasoning","Arrangements","Deduction","Family relations","Letter codes","Directions","Data sufficiency","Ranking","Sequences"]);
  const rest = bank.Aptitude.filter((x) => x !== logic[0]);
  switch (mode) {
    case "sprint":
      return [...logic, ...take(rest, 2, ["Percentages","Algebra","Speed and distance","Work and rates","Geometry"]),...take(rest,2,["Sequences","Directions","Deduction","Arrangements","Data interpretation"])];
    case "tcs":
      return [
        ...take(bank.Aptitude, 6),
        ...take(bank.MCQ, 2, ["Algorithms"]),
        ...take(bank.MCQ, 2, ["Python"]),
      ];
    case "infosys":
      return [
        ...logic,
        ...take(rest, 4, ["Number systems", "Algebra", "Reasoning","Sequences","Deduction"]),
        ...take(bank.MCQ, 3, ["SQL"]),
        ...take(bank.MCQ, 2, ["Design"]),
      ];
    case "accenture":
      return [
        ...take(bank.Aptitude, 3),
        ...take(bank.MCQ, 3, ["Web"]),
        ...take(bank.MCQ, 2, ["Testing"]),
        ...take(bank.MCQ, 2, ["Networks"]),
      ];
  }
}
type Run = {
  end: number;
  questions: Question[];
  answers: string[];
  index: number;
};
const card =
  "space-y-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-default)] p-5";
const primary =
  "rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)] px-5 py-3 font-bold";
export default function Exam({ mode, id }: { mode: Mode; id: string }) {
  const key = "exam:v1:" + id + ":" + mode;
  const plan = plans[mode];
  const [run, setRun] = useState<Run | null>(null);
  const [ready, setReady] = useState(false);
  const [finished, setFinished] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (saved?.questions?.[saved.index] && Array.isArray(saved.answers))
        setRun(saved);
    } catch {
      setWarning("This tab cannot restore a round after refresh.");
    }
    setReady(true);
  }, [key]);
  function update(next: Run) {
    setRun(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      setWarning("Keep this tab open. Refresh recovery is unavailable.");
    }
  }
  function begin() {
    const questions = shuffle(build(mode, id)).map((x) => ({
      ...x,
      options: shuffle(x.options),
    }));
    if (!questions.length) {
      setWarning(
        "Nothing to revise yet. Finish an aptitude or MCQ round first.",
      );
      return;
    }
    setSeconds(plan.minutes * 60);
    update({
      end: plan.minutes ? Date.now() + plan.minutes * 60000 : 0,
      questions,
      answers: questions.map(() => ""),
      index: 0,
    });
  }
  function finish(r: Run) {
    setFinished(true);
    try {
      sessionStorage.removeItem(key);
    } catch {}
    if (
      !record(
        id,
        r.questions.map((x, i) => ({
          q: x.q,
          topic: x.topic,
          correct: x.answer === r.answers[i],
        })),
      )
    )
      setWarning("Revision history could not be saved on this device.");
  }
  useEffect(() => {
    if (!run || !run.end || finished) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((run.end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) finish(run);
    };
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [run, finished, id, key]);
  const item = run?.questions[run.index];
  const missed =
    run?.questions.filter((x, i) => x.answer !== run.answers[i]) || [];
  const count = run?.answers.filter(Boolean).length || 0;
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3 py-5">
      <Link href="/battle" className="underline">
        ← Battle Arena
      </Link>
      <h1 className="text-2xl font-bold">{plan.title}</h1>
      {warning && <p role="status">{warning}</p>}
      {!ready ? (
        <p>Checking for a saved test…</p>
      ) : !run || !item ? (
        <section className={card}>
          <p>{plan.hint}</p>
          <p>
            {plan.minutes
              ? plan.minutes +
                " minutes from Start. The clock continues if you leave. Answers submit at zero."
              : "No timer. Correct answers clear from your revision list."}
          </p>
          <p className="text-sm">
            Original Qubira practice. These results update your device’s
            revision list only. They do not affect multiplayer rankings.
          </p>
          <button className={primary} onClick={begin}>
            Start practice
          </button>
        </section>
      ) : finished ? (
        <>
          <section className={card}>
            <h2 className="text-xl font-bold">
              {run.questions.length - missed.length} / {run.questions.length}{" "}
              correct
            </h2>
            <p>
              {run.questions.length - count} unanswered ·{" "}
              {run.end && seconds === 0 ? "Time expired" : "Submitted"}
            </p>
            {missed.length > 0 && (
              <p>
                Review · {[...new Set(missed.map((x) => x.topic))].join(", ")}
              </p>
            )}
            <div className="flex flex-wrap gap-4 items-center">
              {missed.length > 0 && (
                <a className={primary} href={modeLink("revision")}>
                  Personal revision
                </a>
              )}
              <Link className="underline" href="/dashboard/plan">Check readiness and mistakes</Link>
              <a className="underline" href="/battle">
                Back to arena
              </a>
            </div>
          </section>
          {run.questions.map((x, i) => (
            <article key={x.q} className={card}>
              <strong>
                {run.answers[i] === x.answer ? "Correct" : "Review"} · {x.topic}
              </strong>
              <h3>{x.q}</h3>
              <p>Your answer · {run.answers[i] || "Unanswered"}</p>
              <p className="font-bold">Answer · {x.answer}</p>
              <p>{x.guide}</p>
            </article>
          ))}
        </>
      ) : (
        <section className={card}>
          <header className="flex justify-between items-center gap-2">
            <span>
              Question {run.index + 1} of {run.questions.length}
            </span>
            {run.end > 0 && (
              <strong
                role="timer"
                className={seconds <= 30 ? "text-rose-400" : "font-mono"}
              >
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </strong>
            )}
          </header>
          <h2 className="text-lg font-bold">{item.q}</h2>
          {item.options.map((x, i) => (
            <button
              key={item.q + x}
              aria-pressed={run.answers[run.index] === x}
              className="block w-full rounded-xl border border-[var(--border-default)] p-3 text-left aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--surface-subtle)]"
              onClick={() => {
                if (run.end && Date.now() >= run.end) return finish(run);
                const answers = run.answers.slice();
                answers[run.index] = x;
                update({ ...run, answers });
              }}
            >
              <span aria-hidden className="mr-3 font-bold">
                {"ABCD"[i]}
              </span>
              {x}
            </button>
          ))}
          <div className="flex items-center justify-between">
            <button
              className="py-3 disabled:opacity-40"
              disabled={!run.index}
              onClick={() => {
                setConfirm(false);
                update({ ...run, index: run.index - 1 });
              }}
            >
              Previous
            </button>
            {run.index + 1 < run.questions.length ? (
              <button
                className={primary}
                onClick={() => update({ ...run, index: run.index + 1 })}
              >
                Next
              </button>
            ) : (
              <button
                className={primary}
                onClick={() =>
                  run.answers.includes("") && !confirm
                    ? setConfirm(true)
                    : finish(run)
                }
              >
                {confirm ? "Submit anyway" : "Submit test"}
              </button>
            )}
          </div>
          {confirm && count < run.questions.length && (
            <p role="alert">
              {run.questions.length - count} unanswered. Use Previous to review
              or submit anyway.
            </p>
          )}
          <p className="text-sm">
            {count} answered · Review answers after submission
          </p>
        </section>
      )}
    </div>
  );
}
