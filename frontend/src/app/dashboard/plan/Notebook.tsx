import { useState } from "react";
import bank from "@/app/battle/round/questions.json";
const questions = new Map([...bank.MCQ, ...bank.Aptitude].map((q) => [q.q, q]));
export default function Notebook({
  missed,
}: {
  missed: { q: string; topic: string }[];
}) {
  const [topic, set] = useState("");
  const list = missed.filter((x) => !topic || x.topic === topic);
  return (
    <>
      <select
        aria-label="Filter mistakes"
        className="w-full bg-[var(--surface-card)] border rounded-xl px-3 h-12"
        value={topic}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">All topics</option>
        {Array.from(new Set(missed.map((x) => x.topic)))
          .sort()
          .map((t) => (
            <option key={t}>{t}</option>
          ))}
      </select>
      {list.map((x) => {
        const item = questions.get(x.q);
        return (
          <details key={x.q}>
            <summary className="cursor-pointer py-3">{x.q}</summary>
            {item ? (
              <p className="pb-3">
                <strong>{item.answer}</strong> · {item.guide}
              </p>
            ) : (
              <p>Question retired.</p>
            )}
          </details>
        );
      })}
    </>
  );
}
