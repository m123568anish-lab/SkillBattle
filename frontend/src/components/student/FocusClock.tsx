"use client";
import { useState, useEffect } from "react";
export default function FocusClock() {
  const [minutes, setMinutes] = useState(25);
  const [remaining, setRemaining] = useState(1500);
  const [deadline, setDeadline] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) return;
    function tick() {
      if (!deadline) return;
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setDeadline(null);
    }
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [deadline]);
  function reset(n: number) {
    setMinutes(n);
    setRemaining(n * 60);
    setDeadline(null);
  }
  return (
    <section
      aria-label="Focus timer"
      className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-teal-200/15 bg-[#102429] p-5 text-white sm:p-6"
    >
      <div>
        <h2 className="font-bold text-teal-200">Focus timer</h2>
        <p className="text-xs text-slate-300" role="status">
          {remaining === 0
            ? "Session complete. Take a break."
            : "Keep this dashboard open during your session."}
        </p>
      </div>
      <div className="flex gap-2">
        {[10, 25, 45].map((n) => (
          <button
            key={n}
            disabled={!!deadline}
            aria-pressed={n === minutes}
            type="button"
            onClick={() => reset(n)}
            className={
              "rounded-xl px-3 py-3 text-sm disabled:opacity-70 " +
              (minutes === n ? "bg-teal-200 text-slate-950" : "bg-white/10")
            }
          >
            {n} min
          </button>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <span role="timer" className="font-mono text-3xl tabular-nums">
          {String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}
        </span>
        <button
          type="button"
          className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-slate-950"
          onClick={() => {
            if (deadline) {
              setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
              setDeadline(null);
            } else {
              const seconds = remaining || minutes * 60;
              setRemaining(seconds);
              setDeadline(Date.now() + seconds * 1000);
            }
          }}
        >
          {deadline ? "Pause" : remaining > 0 && remaining < minutes * 60 ? "Resume" : "Start"}
        </button>
        <button type="button" onClick={() => reset(minutes)} className="text-sm underline">
          Reset
        </button>
      </div>
    </section>
  );
}
