"use client";

import { useState } from "react";
import { secondary } from "./Horizon";

const questions = [
  {
    q: "Which structure removes the oldest item first?",
    options: ["Stack", "Queue", "Max heap"],
    correct: 1,
    why: "A queue processes items in arrival order.",
  },
  {
    q: "How many times can you halve 64 before reaching 1?",
    options: ["6", "7", "8"],
    correct: 0,
    why: "64 is 2 to the sixth power. This is why binary search scales logarithmically.",
  },
  {
    q: "What does COUNT(column) skip in SQL?",
    options: ["Duplicates", "Zeroes", "NULL values"],
    correct: 2,
    why: "COUNT(column) counts non-null entries. COUNT(*) counts every row.",
  },
  {
    q: "Which traversal finds shortest paths in an unweighted graph?",
    options: ["Breadth first", "Depth first", "Inorder"],
    correct: 0,
    why: "Breadth-first search explores vertices one distance layer at a time.",
  },
  {
    q: "Which HTTP status means a service is temporarily unavailable?",
    options: ["404", "503", "201"],
    correct: 1,
    why: "503 signals temporary unavailability. A client can check Retry-After.",
  },
];
export default function Warmup() {
  const [index, setIndex] = useState(-1);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const item = questions[index];
  function start() {
    setScore(0);
    setPick(null);
    setIndex(0);
  }
  return (
    <section
      aria-label="Quick warm-up"
      className="rounded-2xl border border-white/10 bg-[#121928] p-5 text-white sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-300">
            Quick warm-up · Unranked · No XP
          </p>
          <h2 className="mt-2 text-lg font-bold">
            {index < 0
              ? "Five questions, instant explanations"
              : item
                ? index + 1 + " / " + questions.length + " · " + item.q
                : "You scored " + score + " / " + questions.length}
          </h2>
        </div>
        {!item ? (
          <button type="button" className={secondary} onClick={start}>
            {index < 0 ? "Start warm-up" : "Play again"}
          </button>
        ) : (
          <button type="button" onClick={() => setIndex(-1)} className="text-sm underline">
            End warm-up
          </button>
        )}
      </div>
      {item && (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {item.options.map((answer, i) => (
              <button
                type="button"
                key={answer}
                disabled={pick !== null}
                className={secondary}
                onClick={() => {
                  setPick(i);
                  if (i === item.correct) setScore((v) => v + 1);
                }}
              >
                {pick !== null && (i === item.correct ? "✓ " : i === pick ? "✕ " : "")}
                {answer}
              </button>
            ))}
          </div>
          {pick !== null && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="max-w-lg text-sm text-slate-200">
                {pick === item.correct ? "Correct. " : "Answer — " + item.options[item.correct] + ". "}
                {item.why}
              </p>
              <button
                type="button"
                className={secondary}
                onClick={() => {
                  setPick(null);
                  setIndex(index + 1);
                }}
              >
                {index === questions.length - 1 ? "See score" : "Next question"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
