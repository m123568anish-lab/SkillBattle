"use client";
import { useEffect, useRef, useState } from "react";
import { Flag, PencilLine, Timer, Check, ArrowRight } from "lucide-react";
type Problem = { q: string; topic?: string; options?: string[] };
type Dict<T> = Record<string, T>;
export default function AptitudeRoom({
  items,
  notes,
  flags,
  setNotes,
  setFlags,
  submit,
}: {
  items: Problem[];
  notes: Dict<string>;
  flags: Dict<boolean>;
  setNotes: (value: Dict<string>) => void;
  setFlags: (value: Dict<boolean>) => void;
  submit: (answers: string[]) => void;
}) {
  const [index, select] = useState(0);
  const [answers, set] = useState<string[]>(() => items.map(() => ""));
  const [elapsed, time] = useState(0);
  const [confirm, ask] = useState(false);
  const started = useRef(0);
  useEffect(() => {
    started.current = Date.now();
    const timer = setInterval(
      () => time(Math.floor((Date.now() - started.current) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const current = items[index],
    q = current.q;
  const count = answers.filter(Boolean).length;
  const last = index === items.length - 1;
  function go(i: number) {
    select(i);
    ask(false);
    document.getElementById("main-content")?.scrollTo(0, 0);
  }
  function advance() {
    if (!last) return go(index + 1);
    if (count < items.length && !confirm) return ask(true);
    submit(answers);
  }
  return (
    <section aria-label="Aptitude workspace" className="apt-workspace">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{current.topic}</span>
        <span
          className="flex items-center gap-2 font-mono text-sm text-[var(--text-secondary)]"
          title="Elapsed time"
        >
          <Timer size={16} />
          {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </span>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_15rem]">
        <aside className="space-y-3 lg:order-last">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>
              {count} of {items.length} answered
            </span>
            <span>{Object.values(flags).filter(Boolean).length} flagged</span>
          </div>
          <nav aria-label="Question navigator" className="flex gap-2">
            {items.map((item, i) => (
              <button
                key={item.q}
                aria-label={
                  "Go to question " +
                  (i + 1) +
                  (answers[i] ? ", answered" : "") +
                  (flags[item.q] ? ", flagged" : "")
                }
                aria-current={i === index ? "step" : undefined}
                data-filled={!!answers[i]}
                onClick={() => go(i)}
                className="relative min-h-11 flex-1 rounded-xl border font-semibold"
              >
                {i + 1}
                {flags[item.q] && (
                  <Flag
                    size={11}
                    className="absolute right-1 top-1"
                    fill="currentColor"
                  />
                )}
              </button>
            ))}
          </nav>
          <p className="hidden lg:block text-sm text-[var(--text-secondary)]">
            Jump to any number to change an answer. Your time is for practice
            only.
          </p>
        </aside>
        <div className="min-w-0 space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Question {index + 1} of {items.length} · Choose one
          </p>
          <h2
            className="text-lg sm:text-xl leading-relaxed font-semibold"
            aria-live="polite"
          >
            {q}
          </h2>
          <div className="grid gap-2">
            {current.options?.map((value, i) => (
              <button
                className="apt-option"
                key={q + value}
                aria-pressed={answers[index] === value}
                onClick={() => {
                  set(answers.map((old, j) => (j === index ? value : old)));
                  ask(false);
                }}
              >
                <span aria-hidden>{"ABCD"[i]}</span>
                {value}
                {answers[index] === value && (
                  <Check aria-hidden className="ml-auto shrink-0" size={18} />
                )}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 justify-between items-start text-sm">
            <details key={q} className="flex-1 min-w-32">
              <summary className="cursor-pointer py-3">
                <PencilLine size={16} className="inline mr-1" />
                Scratchpad
              </summary>
              <textarea
                className="w-full border rounded-xl p-3 bg-transparent text-base"
                aria-label="Working notes"
                rows={3}
                value={notes[q] || ""}
                maxLength={1500}
                placeholder="Private working for this round"
                onChange={(e) => setNotes({ ...notes, [q]: e.target.value })}
              />
            </details>
            <button
              className="py-3"
              onClick={() => setFlags({ ...flags, [q]: !flags[q] })}
            >
              <Flag
                size={16}
                fill={flags[q] ? "currentColor" : "none"}
                className="inline mr-1"
              />
              {flags[q] ? "Remove flag" : "Flag for review"}
            </button>
          </div>
          {confirm && (
            <p role="alert">
              {items.length - count} unanswered. Select a question above or
              submit with blanks.
            </p>
          )}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3">
            <button
              className="min-h-11 disabled:opacity-40"
              disabled={!index}
              onClick={() => go(index - 1)}
            >
              Previous
            </button>
            {!answers[index] && !last && (
              <button className="min-h-11" onClick={advance}>
                Skip
              </button>
            )}
            <button
              className="rounded-xl min-h-11 px-4 bg-[var(--accent)] text-[var(--text-on-accent)] font-bold disabled:opacity-40"
              onClick={advance}
              disabled={!last && !answers[index]}
            >
              {last ? (confirm ? "Submit anyway" : "Review round") : "Next"}{" "}
              <ArrowRight aria-hidden size={16} className="inline" />
            </button>
          </footer>
        </div>
      </div>
    </section>
  );
}
