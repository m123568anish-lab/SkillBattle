import { useState, useEffect } from "react";
import Link from "next/link";
import { historyKey, type Card } from "./history";
import { useSaved } from "./saved";
import s from "./prep.module.css";
const days = [1, 3, 7];
export default function Revision({ account }: { account: string }) {
  const [cards, save, failed] = useSaved<Card[]>(historyKey(account), []);
  const [feedback, set] = useState<{ item: Card; pick: string } | null>(null);
  const queue = cards
    .filter((c) => !c.correct && c.step <= days.length)
    .sort((a, b) => a.due - b.due);
  const item = queue[0];
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!item || item.due <= now) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.max(0, item.due - Date.now()) + 50,
    );
    return () => clearTimeout(timer);
  }, [item, now]);
  const topics = Array.from(new Set(cards.map((c) => c.topic || "General")))
    .map((name) => {
      const rows = cards.filter((c) => (c.topic || "General") === name);
      return {
        name,
        miss: rows.filter((c) => !c.correct).length,
        total: rows.length,
      };
    })
    .sort((a, b) => b.miss / b.total - a.miss / a.total || b.miss - a.miss);
  function answer(pick: string) {
    const right = pick === item.answer;
    const next = {
      ...item,
      step: right ? item.step + 1 : 0,
      due: Date.now() + (right ? (days[item.step] || 0) * 86400000 : 60000),
    };
    save(cards.map((c) => (c === item ? next : c)));
    set({ item: next, pick });
  }
  return (
    <>
      <section className={s.card}>
        <h2>Where to focus</h2>
        {topics.length ? (
          <>
            <p>
              Latest attempt per question · up to 120 questions from practice
              and mocks. Topics with the highest miss rate appear first.
            </p>
            {topics.map((t) => (
              <p key={t.name}>
                <strong>{t.name}</strong> · {t.miss} of {t.total} missed
              </p>
            ))}
          </>
        ) : (
          <p>Finish a mock or MCQ practice session to see your weak topics.</p>
        )}
        <div className={s.row}>
          <Link href="?tab=mock">Timed mock</Link>
          <Link href="/practice/session?count=5">Practise 5 MCQs</Link>
        </div>
      </section>
      <section aria-label="Revision queue" className={s.card}>
        <h2>Revision queue · {queue.length}</h2>
        <p>
          Retry misses after a minute. Correct retries return in 1, 3 and 7 days
          before graduation.
        </p>
        {failed && <p role="alert">Review progress couldn’t be saved.</p>}
        {feedback ? (
          <div role="status">
            <strong>
              {feedback.pick === feedback.item.answer
                ? "Correct"
                : "Try again later"}
            </strong>
            <p>{feedback.item.prompt}</p>
            <p>Answer · {feedback.item.answer}</p>
            <p>{feedback.item.explanation}</p>
            <button onClick={() => set(null)}>Continue revision</button>
          </div>
        ) : !item ? (
          <p>No pending mistakes.</p>
        ) : item.due > now ? (
          <p>Next review · {new Date(item.due).toLocaleString()}</p>
        ) : (
          <>
            <h2 className="whitespace-pre-wrap">{item.prompt}</h2>
            <div className={s.list}>
              {item.options.map((o, i) => (
                <button key={i} onClick={() => answer(o)}>
                  {o}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}
