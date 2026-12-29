"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { grade } from "./grade";
import type { paper } from "./papers";

const style =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-default)] px-4 text-sm font-semibold hover:underline";

export default function Challenge({
  set,
  today,
  questions,
}: {
  set: number;
  today: number;
  questions: ReturnType<typeof paper>;
}) {
  const link = (channel: string) =>
    "https://www.qubira.in/placement-preparation?via=" +
    channel +
    "&set=" +
    (set + 1);
  const invite =
    "Can you solve three placement questions in three minutes? Try aptitude, reasoning and coding on Qubira. Worked answers included. No sign-in needed.";
  const classInvite =
    "Class warm-up · Take three minutes to solve the questions individually. Compare your approach with a partner before opening the worked answers. Which solution would you explain differently?\n" +
    link("class");
  const [picks, choose] = useState([-1, -1, -1]);
  const [results, show] = useState<Awaited<ReturnType<typeof grade>> | null>(
    null,
  );
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [completed, mark] = useState<number[]>([]);
  const [saved, persist] = useState(true);
  const key = "qubira:public:sets:v1";
  function history(): number[] {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value)
        ? Array.from(
            new Set<number>(
              value.filter((n) => Number.isInteger(n) && n >= 0 && n < 7),
            ),
          )
        : [];
    } catch {
      return [];
    }
  }
  useEffect(() => {
    mark(history());
  }, []);
  async function finish() {
    wait(true);
    fail("");
    try {
      const review = await grade(set, picks);
      show(review);
      setDeadline(0);
      const done = Array.from(new Set([...history(), ...completed, set]));
      mark(done);
      try {
        localStorage.setItem(key, JSON.stringify(done));
      } catch {
        persist(false);
      }
    } catch {
      fail("Couldn’t load your score. Check your connection and submit again.");
    } finally {
      wait(false);
    }
  }
  const count = picks.filter((n) => n >= 0).length;
  const score = results?.filter((r) => r.correct).length;
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(180);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  const [native, setNative] = useState(false);
  useEffect(() => {
    setNative(typeof navigator.share === "function");
  }, []);
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) setDeadline(0);
    }, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  async function copy(value: string) {
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      setMessage(
        value === classInvite
          ? "Class invite copied."
          : "Challenge link copied.",
      );
    } catch {
      setManual(value);
      setMessage("Select and copy the text below.");
    }
  }
  async function share() {
    try {
      await navigator.share({
        title: "Qubira placement challenge",
        text: invite,
        url: link("share"),
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        await copy(link("share"));
    }
  }
  return (
    <>
      <nav aria-label="Practice sets" className="mb-5">
        <div className="flex flex-wrap justify-between gap-2 font-bold">
          <span>
            {set === today ? "Today’s challenge" : "Practice challenge"} · Set{" "}
            {set + 1}
          </span>
          <span>{completed.length}/7 completed</span>
        </div>
        <div className="my-3 flex flex-wrap gap-2">
          {Array.from({ length: 7 }, (_, i) => (
            <Link
              key={i}
              href={"/placement-preparation?set=" + (i + 1)}
              aria-current={i === set ? "page" : undefined}
              aria-label={
                "Set " +
                (i + 1) +
                (i === today ? ", today" : "") +
                (completed.includes(i) ? ", completed" : "")
              }
              className={
                style +
                " " +
                (i === set
                  ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                  : "")
              }
            >
              {i + 1}
              {completed.includes(i) ? " ✓" : ""}
            </Link>
          ))}
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Seven sets rotate at midnight IST.{" "}
          {saved
            ? "Completed sets are saved in this browser."
            : "Progress is temporary in this browser."}
        </p>
      </nav>
      <section
        aria-label="Three-minute challenge"
        className="mb-6 rounded-2xl border border-[var(--border-default)] p-4"
      >
        {!results && (
          <div className="flex flex-wrap items-center gap-4">
            <span
              role="timer"
              className="font-mono text-3xl font-bold tabular-nums"
            >
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
            <button
              className="min-h-11 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--text-on-accent)]"
              onClick={() => {
                setSeconds(180);
                setDeadline(deadline ? 0 : Date.now() + 180000);
              }}
            >
              {deadline ? "Reset timer" : seconds ? "Start timer" : "Try again"}
            </button>
            <span role="status">
              {seconds === 0 ? "Time’s up. Finish at your own pace." : ""}
            </span>
          </div>
        )}
        <details className="mt-3 border-t border-[var(--border-default)]">
          <summary className="cursor-pointer py-3 font-semibold">
            Challenge a friend or your class
          </summary>
          <p className="mb-3 text-sm">
            Share the same questions. Your answers and timer stay private.
          </p>
          <div className="flex flex-wrap gap-2">
            {native && (
              <button className={style} onClick={share}>
                Share
              </button>
            )}
            <button className={style} onClick={() => copy(link("copy"))}>
              Copy link
            </button>
            <button className={style} onClick={() => copy(classInvite)}>
              Copy class invite
            </button>
            <a
              className={style}
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(invite + " " + link("whatsapp"))
              }
            >
              WhatsApp ↗
            </a>
            <a
              className={style}
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://www.linkedin.com/sharing/share-offsite/?url=" +
                encodeURIComponent(link("linkedin"))
              }
            >
              LinkedIn ↗
            </a>
          </div>
          <p className="mt-2 text-sm" role="status">
            {message}
          </p>
          {manual && (
            <textarea
              aria-label="Invitation to copy"
              className="w-full rounded-lg bg-transparent p-2"
              rows={5}
              readOnly
              onFocus={(e) => e.target.select()}
              value={manual}
            />
          )}
        </details>
      </section>
      {results && (
        <section
          role="status"
          className="mb-5 rounded-2xl border border-[var(--accent)] p-5"
        >
          <h2 className="text-2xl font-bold">Your score · {score}/3</h2>
          <p>
            {score === 3
              ? "All correct. Try a different set."
              : "Review " +
                questions
                  .filter((_, i) => !results[i].correct)
                  .map((q) => q.topic)
                  .join(" and ") +
                " below."}
          </p>
        </section>
      )}
      {questions.map(({ prompt, topic, options }, i) => {
        const review = results?.[i];
        return (
          <article
            key={topic}
            className="mb-4 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5"
          >
            <h2 className="font-bold text-[var(--accent)]">
              0{i + 1} · {topic}
            </h2>
            <fieldset disabled={busy || !!review} className="mt-3 min-w-0">
              <legend className="mb-4 text-lg font-semibold">{prompt}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((option, j) => (
                  <label
                    key={option}
                    className={
                      "flex min-h-12 items-center gap-3 rounded-xl border p-3 " +
                      (picks[i] === j
                        ? "border-[var(--accent)] font-bold"
                        : "border-[var(--border-default)]")
                    }
                  >
                    <input
                      type="radio"
                      name={topic}
                      value={j}
                      checked={picks[i] === j}
                      onChange={() =>
                        choose((old) => old.map((v, k) => (k === i ? j : v)))
                      }
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
            {review && (
              <div className="mt-4 border-t border-[var(--border-default)] pt-4">
                <strong>
                  {review.correct ? "Correct" : "Incorrect"} ·{" "}
                  {options[review.answer]}
                </strong>
                <p className="mt-2">{review.why}</p>
              </div>
            )}
          </article>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        {!results ? (
          <>
            <button
              type="button"
              className="min-h-12 rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--text-on-accent)] disabled:opacity-60"
              disabled={count !== 3 || busy}
              onClick={finish}
            >
              {busy ? "Checking…" : "Check my score"}
            </button>
            <span>{count}/3 answered</span>
          </>
        ) : (
          <>
            <button
              className={style}
              onClick={() => {
                choose([-1, -1, -1]);
                show(null);
                setSeconds(180);
                window.scrollTo(0, 0);
              }}
            >
              Retry set
            </button>
            <Link
              className={style}
              href={"/placement-preparation?set=" + (((set + 1) % 7) + 1)}
            >
              Next set →
            </Link>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}
