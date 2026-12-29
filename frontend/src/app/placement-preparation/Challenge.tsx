"use client";

import { useEffect, useState } from "react";

const link = (channel: string) => "https://www.qubira.in/placement-preparation?via=" + channel;
const invite = "Can you solve three placement questions in three minutes? Try aptitude, reasoning and coding on Qubira. Worked answers included. No sign-in needed.";
const classInvite = "Class warm-up · Take three minutes to solve the questions individually. Compare your approach with a partner before opening the worked answers. Which solution would you explain differently?\n" + link("class");
const style = "inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-default)] px-4 text-sm font-semibold hover:underline";

export default function Challenge() {
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(180);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  const [native, setNative] = useState(false);
  useEffect(() => { setNative(typeof navigator.share === "function"); }, []);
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
      setMessage(value === classInvite ? "Class invite copied." : "Challenge link copied.");
    } catch {
      setManual(value);
      setMessage("Select and copy the text below.");
    }
  }
  async function share() {
    try { await navigator.share({ title: "Qubira placement challenge", text: invite, url: link("share") }); }
    catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) await copy(link("share"));
    }
  }
  return <section aria-label="Three-minute challenge" className="mb-6 rounded-2xl border border-[var(--border-default)] p-4">
    <div className="flex flex-wrap items-center gap-4">
      <span role="timer" className="font-mono text-3xl font-bold tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,"0")}</span>
      <button className="min-h-11 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--text-on-accent)]" onClick={() => {
        setSeconds(180);
        setDeadline(deadline ? 0 : Date.now() + 180000);
      }}>{deadline ? "Reset timer" : seconds ? "Start timer" : "Try again"}</button>
      <span role="status">{seconds === 0 ? "Time’s up. Compare your answers below." : ""}</span>
    </div>
    <details className="mt-3 border-t border-[var(--border-default)]">
      <summary className="cursor-pointer py-3 font-semibold">Challenge a friend or your class</summary>
      <p className="mb-3 text-sm">Share the same questions. Your answers and timer stay private.</p>
      <div className="flex flex-wrap gap-2">
        {native && <button className={style} onClick={share}>Share</button>}
        <button className={style} onClick={() => copy(link("copy"))}>Copy link</button>
        <button className={style} onClick={() => copy(classInvite)}>Copy class invite</button>
        <a className={style} target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text=" + encodeURIComponent(invite + " " + link("whatsapp"))}>WhatsApp ↗</a>
        <a className={style} target="_blank" rel="noopener noreferrer" href={"https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(link("linkedin"))}>LinkedIn ↗</a>
      </div>
      <p className="mt-2 text-sm" role="status">{message}</p>
      {manual && <textarea aria-label="Invitation to copy" className="w-full rounded-lg bg-transparent p-2" rows={5} readOnly onFocus={e=>e.target.select()} value={manual} />}
    </details>
  </section>;
}
