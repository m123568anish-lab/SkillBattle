import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import AnswerReview, {
  type ReviewItem,
} from "@/components/assessment/AnswerReview";
import { gradeMock, startMock } from "./actions";
import { useSaved } from "./saved";
import { record } from "./history";
import s from "./prep.module.css";

type Attempt = Awaited<ReturnType<typeof startMock>> & {
  deadline: number;
  index: number;
  flags: number[];
  picks: Record<number, string>;
  results?: ReviewItem[];
  elapsed?: number;
};
const limit = 12 * 60;
export default function Mock({ account }: { account: string }) {
  const [a, save, failed] = useSaved<Attempt | null>(account + ":mock1", null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [now, tick] = useState(Date.now);
  const lock = useRef(false);
  const remaining = a
    ? Math.max(0, Math.ceil((a.deadline - now) / 1000))
    : limit;
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Connection interrupted. Retry when online.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function begin() {
    void run(async () => {
      const paper = await startMock(a?.form ?? -1);
      const time = Date.now();
      tick(time);
      save({
        ...paper,
        deadline: time + limit * 1000,
        index: 0,
        picks: {},
        flags: [],
      });
    });
  }
  function finish() {
    if (!a || a.results) return;
    const elapsed = Math.min(
      limit,
      Math.max(0, limit - Math.ceil((a.deadline - Date.now()) / 1000)),
    );
    void run(async () => {
      const results = await gradeMock(a.form, a.picks);
      save({ ...a, results, elapsed });
      record(
        account,
        results.map((r, i) => ({ ...r, options: a.questions[i].options })),
        a.deadline - limit * 1000,
      );
    });
  }
  useEffect(() => {
    if (!a || a.results) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [a]);
  useEffect(() => {
    if (!remaining && !error && !busy) finish();
  });
  const notice = (
    <p role="status">
      {error ||
        (failed
          ? "Storage unavailable. Stay on this page."
          : busy
            ? "Connecting…"
            : "")}
    </p>
  );
  const start = (
    <button className={s.primary} disabled={busy} onClick={begin}>
      {a ? "Start alternate paper" : "Start 12-minute mock"}
    </button>
  );
  if (!a)
    return (
      <section className={s.card}>
        <h2>Placement screening</h2>
        <p>9 questions · 12 minutes · 3 sections</p>
        <p>
          Quantitative aptitude, logical reasoning and technical fundamentals.
          Each correct answer earns one point. No penalty for skipping. Two
          alternating practice papers, no XP.
        </p>
        <p>
          The clock keeps running if you leave. On timeout, saved answers are
          submitted when this page is open and online.
        </p>
        {start}
        {notice}
      </section>
    );
  if (a.results) {
    const results = a.results;
    return (
      <>
        <section className={s.card}>
          <h2>
            Mock complete · {results.filter((r) => r.correct).length}/
            {results.length}
          </h2>
          <p>
            {a.elapsed}s used · {results.filter((r) => !r.selected).length}{" "}
            skipped
          </p>
          {Array.from(new Set(results.map((r) => r.topic))).map((topic) => {
            const group = results.filter((r) => r.topic === topic);
            return (
              <p key={topic}>
                {topic} · {group.filter((r) => r.correct).length}/{group.length}
              </p>
            );
          })}
          <div className={s.row}>
            <Link href="?tab=review">Revise mistakes →</Link>
            {start}
          </div>
          {notice}
        </section>
        <AnswerReview items={results} />
      </>
    );
  }
  const q = a.questions[a.index],
    flag = a.flags.includes(a.index);
  function change(delta: Partial<Attempt>) {
    if (a && !lock.current && Date.now() < a.deadline) save({ ...a, ...delta });
  }
  return (
    <section className={s.card}>
      {notice}
      <div className={s.row}>
        <strong>
          {q.topic} · {a.index + 1}/9
        </strong>
        <span role="timer">
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}{" "}
          left
        </span>
      </div>
      <fieldset disabled={busy || !remaining}>
        <legend className="text-lg font-bold">{q.prompt}</legend>
        <div className={s.list}>
          {q.options.map((o) => (
            <button
              key={o}
              aria-pressed={a.picks[q.id] === o}
              onClick={() => change({ picks: { ...a.picks, [q.id]: o } })}
            >
              {o}
            </button>
          ))}
        </div>
        <div className={s.row}>
          <button
            disabled={!a.index}
            onClick={() => change({ index: a.index - 1 })}
          >
            Previous
          </button>
          <button
            aria-pressed={flag}
            onClick={() =>
              change({
                flags: flag
                  ? a.flags.filter((i) => i !== a.index)
                  : [...a.flags, a.index],
              })
            }
          >
            {flag ? "Unflag" : "Flag"}
          </button>
          <button
            className={s.primary}
            disabled={a.index === 8}
            onClick={() => change({ index: a.index + 1 })}
          >
            Next
          </button>
        </div>
        <div className={s.row}>
          {a.questions.map((item, i) => (
            <button
              key={i}
              aria-current={a.index === i ? "page" : undefined}
              onClick={() => change({ index: i })}
            >
              {i + 1}
              {a.picks[item.id] ? " ✓" : ""}
              {a.flags.includes(i) ? " ⚑" : ""}
            </button>
          ))}
        </div>
      </fieldset>
      <p>
        {Object.keys(a.picks).length} answered · {a.flags.length} flagged
      </p>
      <button
        disabled={busy}
        onClick={() => {
          if (
            !remaining ||
            confirm("Finish and grade all nine questions, including skips?")
          )
            finish();
        }}
      >
        {remaining ? "Finish mock" : "Retry submission"}
      </button>
    </section>
  );
}
