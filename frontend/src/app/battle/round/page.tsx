"use client";
import { covered, totals, questionIndex } from "@/components/battle/questionCycle";

import Link from "next/link";
import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import shell from "@/components/arena/BattleShell.module.css";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  dayKey,
  readProgress,
  tracks,
  type Track,
} from "@/components/battle/PlacementRounds";
import { useAuthStore } from "@/store/authStore";
import { useJudgeReadiness } from "../useJudgeReadiness";
import { practiceService } from "@/services/practice.service";
import { saveProgress, syncProgress } from "@/components/battle/ProgressSync";
import AptitudeRoom from "./AptitudeRoom";
import Exam from "./Exam";
import {record,plans,type Mode} from "@/components/battle/Revision";
import bank from "./questions.json";

type Item = {
  q: string;
  guide: string;
  answer?: string;
  options?: string[];
  topic?: string;
  start?: string;
  samples?: { input: string; output: string }[];
};
type Attempt = { item: Item; text: string; correct?: boolean; detail?: string };
function shuffle<T>(values: T[]) {
  const a = values.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const button =
  "rounded-xl px-5 py-3 font-bold bg-[var(--accent)] text-[var(--text-on-accent)] disabled:opacity-50";
const panel =
  "space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 sm:p-7";

function Round({ track, id, restart }: { track: Track; id: string; restart: () => void }) {
  const judge = useJudgeReadiness(track);
  const size = track === "Coding" ? 2 : 5;
  const [{ progress, items }] = useState(() => {
    const progress = readProgress(id, track);
    if (!progress.order.length || progress.offset === 50) {
      const last = progress.order.slice(-size);
      const fresh = shuffle(
        Array.from({ length: 50 }, (_, i) => i).filter(
          (i) => !last.includes(i),
        ),
      );
      progress.order = [
        ...fresh.slice(0, size),
        ...shuffle([...fresh.slice(size), ...last]),
      ];
      if (track==="Aptitude") {
        // Interleave reasoning and numerical slots throughout every 50-question set.
        const even=progress.order.filter(i=>i%2===0);
        const odd=progress.order.filter(i=>i%2===1);
        progress.order=even.flatMap((v,i)=>[v,odd[i]]);
      }
      progress.offset = 0;
    }
    const items = progress.order
      .slice(progress.offset, progress.offset + size)
      .map((i) => {
        const item: Item = bank[track][questionIndex(track, progress.rounds, i)];
        return {
          ...item,
          options: item.options ? shuffle(item.options) : undefined,
        };
      });
    return { progress, items };
  });
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [text, setText] = useState(items[0].start || "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{ passed: boolean; detail: string }>();
  const current = items[attempts.length];
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [focused, setFocused] = useState(false);
  const review = attempts.filter(a => a.correct === false || flags[a.item.q]);
  const score = attempts.filter((a) => a.correct).length;
  function edit(value: string) {
    setText(value);
    setResult(undefined);
    setNotice("");
  }
  async function run() {
    if (!current.samples || busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (!(await judge.check(setNotice, "python"))) return;
      const rows = await practiceService.runSamples({
        language: "python",
        code: text,
        samples: current.samples,
      });
      if (rows.length !== current.samples.length) throw Error();
      const passed = rows.every((row) => row.passed);
      setResult({
        passed,
        detail: rows
          .map((row) =>
            row.passed
              ? "Passed: " + row.input
              : "Input: " +
                row.input +
                " · Expected: " +
                row.expected_output +
                " · Received: " +
                (row.error || row.actual_output || row.status),
          )
          .join("\n"),
      });
    } catch {
      setNotice(
        "Runner unavailable. Your code is here. Retry or skip this task.",
      );
    } finally {
      setBusy(false);
    }
  }
  function next(skip = false) {
    if (!current || busy) return;
    const correct =
      track === "Interview"
        ? undefined
        : skip
          ? false
          : current.samples
            ? result?.passed
            : text === current.answer;
    const updated = [
      ...attempts,
      {
        item: current,
        text: skip ? "Skipped" : text,
        correct,
        detail: result?.detail,
      },
    ];
    commitAttempts(updated);
  }
  function commitAttempts(updated:Attempt[]) {
    setAttempts(updated);
    edit(items[updated.length]?.start || "");
    if (updated.length === items.length) {
      if(track==="Aptitude"||track==="MCQ"){
        record(id,updated.map(a=>({q:a.item.q,topic:a.item.topic!,correct:a.correct===true})));
      }
      const attempted = updated.filter((a) => a.text !== "Skipped").length;
      const p = {
        ...progress,
        offset: progress.offset + size,
        rounds: progress.rounds + 1,
        best: Math.max(progress.best, updated.filter((a) => a.correct).length),
        days: Array.from(
          new Set([...progress.days, ...(attempted ? [dayKey()] : [])]),
        ).slice(-7),
        latest: updated.filter((a) => a.correct).length,
        attempted,
        pending: true,
      };
      try {
        localStorage.setItem("round1:" + id + ":" + track, JSON.stringify(p));
        setNotice("Saving progress…");
        void saveProgress(id, track, p)
          .then(() => setNotice("Progress synced."))
          .catch(() =>
            setNotice("Saved on this device. Reopen the arena to retry sync."),
          );
      } catch {
        setNotice("Browser storage unavailable. Progress was not saved.");
      }
    }
    document.getElementById("main-content")?.scrollTo(0, 0);
  }
  return (
    <div className={track==="Aptitude" ? "mx-auto max-w-5xl space-y-3 sm:px-3 sm:py-5" : "mx-auto max-w-3xl space-y-5 px-3 py-6"}>
      <header className={shell.round}><Link href="/battle" aria-label="Back to Battle Arena">
        ←
      </Link>
      <h1 className="text-3xl font-bold">
        {track} · Round {progress.rounds + 1}
      </h1></header>
      {notice && <p role="alert">{notice}</p>}
      {judge.status}
      {current && track==="Aptitude" ? (
        <AptitudeRoom items={items} notes={notes} flags={flags} setNotes={setNotes} setFlags={setFlags}
          submit={answers=>commitAttempts(items.map((item,i)=>({item,text:answers[i]||"Skipped",correct:answers[i]===item.answer})))}/>
      ) : current ? (
        <section className={panel} key={current.q}>
          <div className="flex gap-2" aria-hidden>
            {items.map((_, i) => (
              <span
                key={i}
                className="h-1 flex-1 rounded"
                style={{
                  background:
                    i <= attempts.length
                      ? tracks[track][2]
                      : "var(--border-default)",
                }}
              />
            ))}
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Question {attempts.length + 1} of {size} ·{" "}
            {track === "Interview"
              ? "Answer in your own words"
              : "Review after the round"}
          </p>
          <h2 className="text-lg font-semibold">{current.q}</h2>
          {current.options ? (
            current.options.map((option) => (
              <button
                key={option}
                aria-pressed={text === option}
                onClick={() => edit(option)}
                className={
                  "block w-full rounded-xl border p-4 text-left " +
                  (option === text
                    ? "border-[var(--accent)] bg-[var(--surface-subtle)]"
                    : "border-[var(--border-default)]")
                }
              >
                {option}
              </button>
            ))
          ) : (
            <>
              {current.samples && (
                <pre className="overflow-auto rounded-xl bg-black p-4 text-white">
                  Example input: {current.samples[0].input}
                  {"\n"}Expected output: {current.samples[0].output}
                </pre>
              )}
              <textarea
                aria-label={
                  current.samples ? "Python solution" : "Interview answer"
                }
                disabled={busy}
                value={text}
                onChange={(e) => edit(e.target.value)}
                rows={8}
                placeholder="Write your answer here…"
                className={
                  "w-full rounded-xl border bg-transparent p-4 " +
                  (current.samples ? "font-mono" : "")
                }
              />
              {current.samples && (
                <>
                  <button
                    className="block min-h-12 w-full rounded-xl border border-[var(--accent)] px-4 py-3 font-bold"
                    disabled={busy || !text.trim()}
                    onClick={run}
                  >
                    {busy ? "Running…" : "Run Python tests"}
                  </button>
                  {result && (
                    <pre
                      role="status"
                      className="whitespace-pre-wrap break-words text-sm"
                    >
                      {result.detail}
                    </pre>
                  )}
                </>
              )}
            </>
          )}
          <div className="flex items-center justify-between">
            {track !== "Interview" ? (
              <button disabled={busy} onClick={() => next(true)}>
                Skip
              </button>
            ) : (
              <span />
            )}
            <button
              className={button}
              disabled={
                busy || !text.trim() || Boolean(current.samples && !result)
              }
              onClick={() => next()}
            >
              {attempts.length + 1 === size ? "Review round" : "Next"}
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className={panel}>
            <h2 className="text-2xl font-bold">
              {track === "Interview"
                ? "Compare your answers"
                : score + " / " + size + " correct"}
            </h2>
            <p>
              {covered(track, progress.rounds + 1)} of {totals[track]} covered{" "}
              {track !== "Interview" &&
                " · Personal best " +
                  Math.max(progress.best, score) +
                  "/" +
                  size}
            </p>
            <button className={button} onClick={restart}>
              Next round
            </button>
            {attempts.some(a=>a.correct===false && a.item.topic) && (
              <Link href="/battle/round?mode=revision" className="inline-block py-3 px-4 font-semibold underline">
                Practise missed questions
              </Link>
            )}
          </section>
          {track === "Aptitude" && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{attempts.filter(a=>a.text==="Skipped").length} skipped · {attempts.filter(a=>flags[a.item.q]).length} flagged</span>
              {review.length > 0 && <button className="min-h-11 rounded-xl border px-3 font-bold"
                onClick={()=>setFocused(!focused)}>
                {focused ? "Show all answers" : "Missed or flagged (" + review.length + ")"}
              </button>}
            </div>
          )}
          {(focused ? review : attempts).map((a) => (
            <article key={a.item.q} className={panel}>
              <strong>
                {a.correct === undefined
                  ? "Reflection"
                  : a.correct
                    ? "Correct"
                    : "Review"}
              </strong>
              {flags[a.item.q] && <span className="ml-3 text-sm">Flagged</span>}
              {a.item.topic && <p className="text-sm text-[var(--text-secondary)]">{a.item.topic}</p>}
              <h3 className="font-semibold">{a.item.q}</h3>
              {notes[a.item.q]?.trim() && <details>
                <summary className="cursor-pointer">Your working</summary>
                <p className="whitespace-pre-wrap break-words">{notes[a.item.q]}</p>
              </details>}
              <p className="whitespace-pre-wrap break-words">
                Your answer · {a.text}
              </p>
              {a.item.answer && (
                <p className="font-bold">Answer · {a.item.answer}</p>
              )}
              <p className="whitespace-pre-wrap break-words">
                {a.item.samples
                  ? "Python solution\n"
                  : track === "Interview"
                    ? "Answer guide · "
                    : ""}
                {a.item.guide}
              </p>
            </article>
          ))}
        </>
      )}
    </div>
  );
}
function SyncedRound({ track, id }: { track: Track; id: string }) {
  const [ready, setReady] = useState(false);
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    let alive = true;
    syncProgress(id, [track])
      .catch(() => {})
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [id, track]);
  return ready ? (
    <Round key={cycle} track={track} id={id} restart={() => {
      setCycle(n=>n+1);
      document.getElementById("main-content")?.scrollTo(0,0);
    }} />
  ) : (
    <p role="status">Loading round…</p>
  );
}
function Content() {
  const mode=useSearchParams().get("mode") as Mode;
  const track = useSearchParams().get("track") as Track;
  const id = useAuthStore((s) => s.user?.id);
  if(mode && Object.hasOwn(plans,mode)) return id?<Exam key={id+mode} id={id} mode={mode}/>:<p>Loading test…</p>;
  if (!Object.hasOwn(tracks, track))
    return <Link href="/battle">Choose a skill</Link>;
  return id ? (
    <SyncedRound key={id + track} track={track} id={id} />
  ) : (
    <p role="status">Loading round…</p>
  );
}
export default function Page() {
  return (
    <DashboardLayout>
      <Suspense>
        <Content />
      </Suspense>
    </DashboardLayout>
  );
}
