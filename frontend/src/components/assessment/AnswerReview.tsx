"use client";

import { useState } from "react";

export type ReviewItem = {
  prompt: string;
  selected?: string;
  answer?: string;
  correct: boolean;
  explanation?: string;
  topic?: string;
};

export default function AnswerReview({ items }: { items: ReviewItem[] }) {
  const [missedOnly, setMissedOnly] = useState(false);
  if (!items.length) return null;
  const missed = items.filter(item => !item.correct).length;
  return (
    <section aria-label="Answer review" className="mt-6 space-y-4 text-left text-[var(--text-primary)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Answer review · {items.length - missed}/{items.length}</h2>
        {missed > 0 && <button type="button" aria-pressed={missedOnly} onClick={() => setMissedOnly(!missedOnly)}
          className="rounded-xl border border-[var(--border-default)] px-4 py-3 text-sm">
          {missedOnly ? "Show all questions" : `Review missed questions (${missed})`}
        </button>}
      </div>
      {items.map((q, i) => missedOnly && q.correct ? null : (
        <article key={i} className="space-y-3 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 text-sm [overflow-wrap:anywhere]">
          <div className="flex flex-wrap justify-between gap-2 font-semibold">
            <span>Question {i + 1} · {q.topic || "MCQ"}</span>
            <span className={q.correct ? "text-[var(--accent)]" : "text-[var(--status-danger)]"}>
              {q.selected == null ? "Unanswered" : q.correct ? "Correct" : "Incorrect"}
            </span>
          </div>
          <h3 className="whitespace-pre-wrap text-base font-semibold">{q.prompt}</h3>
          <p>Your answer · {q.selected ?? "No answer"}</p>
          <p className="font-semibold text-[var(--accent)]">Correct answer · {q.answer || "Unavailable"}</p>
          <div className="whitespace-pre-wrap rounded-xl bg-[var(--surface-elevated)] p-4 leading-relaxed">
            <strong className="mb-1 block">Explanation</strong>
            {q.explanation?.trim() || "An explanation is not available for this question yet."}
          </div>
        </article>
      ))}
    </section>
  );
}
