"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  clearBattleCreationKey,
  createBattleWithRetry,
  getBattleCreationKey,
} from "@/services/battle.service";

export default function CreateBattleClient() {
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const router = useRouter();

  async function create() {
    try {
      const request = { title, difficulty };
      const idempotencyKey = getBattleCreationKey("legacy-create", request);
      const battle = await createBattleWithRetry<{ id: string }>(request, idempotencyKey);
      clearBattleCreationKey("legacy-create", idempotencyKey);
      toast.success("Battle created");
      router.push(`/battle/${battle.id}`);
    } catch (e) {
      console.error(e);
      toast.error("Failed to create");
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 text-[var(--text-primary)] sm:px-6 sm:py-12">
      <header className="relative overflow-hidden rounded-[28px] border border-violet-400/20 bg-[radial-gradient(circle_at_top_right,rgba(91,140,255,0.2),transparent_38%),linear-gradient(135deg,#121824,#0b1020_58%,#10172a)] p-6 shadow-2xl shadow-violet-950/20 sm:p-9">
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Battle Arena · Custom room</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Create Custom Battle</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
            Set the challenge level and name your room before inviting others to compete.
          </p>
        </div>
        <div aria-hidden="true" className="absolute -bottom-16 -right-10 h-48 w-48 rounded-full bg-violet-500/15 blur-3xl" />
      </header>

      <section className="grid gap-6 rounded-[28px] border border-white/10 bg-[#121824] p-5 shadow-xl sm:p-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Match configuration</p>
          <h2 className="mt-2 text-xl font-bold text-white">Choose your battle settings</h2>
          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="battle-title" className="mb-2 block text-sm font-semibold text-slate-200">Battle title</label>
              <input
                id="battle-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Dynamic Programming Faceoff"
                className="min-h-12 w-full rounded-xl border border-white/10 bg-[#090B10] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/15"
              />
            </div>
            <div>
              <label htmlFor="battle-difficulty" className="mb-2 block text-sm font-semibold text-slate-200">Difficulty</label>
              <select
                id="battle-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-white/10 bg-[#090B10] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/15 sm:max-w-xs"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <button
              onClick={create}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-violet-500 via-indigo-500 to-blue-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-950/30 transition hover:brightness-110 sm:w-auto"
            >
              Create Battle Room
            </button>
          </div>
        </div>

        <aside className="rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-cyan-400/[0.08] to-violet-400/[0.06] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Difficulty guide</p>
          <dl className="mt-4 space-y-4 text-sm">
            <div><dt className="font-semibold text-white">Easy</dt><dd className="mt-1 text-slate-400">Warm up with core concepts.</dd></div>
            <div><dt className="font-semibold text-white">Medium</dt><dd className="mt-1 text-slate-400">Test your problem-solving flow.</dd></div>
            <div><dt className="font-semibold text-white">Hard</dt><dd className="mt-1 text-slate-400">Push into advanced challenges.</dd></div>
          </dl>
        </aside>
      </section>
    </main>
  );
}
