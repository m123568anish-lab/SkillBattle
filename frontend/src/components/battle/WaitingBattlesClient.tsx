"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import Link from "next/link";
import { AlertCircle, Clock3, RefreshCw, Swords, Users } from "lucide-react";

type WaitingBattle = {
  id: string;
  title?: string;
  players?: unknown[];
  max_players?: number;
  difficulty?: string;
};

export default function WaitingBattlesClient() {
  const [battles, setBattles] = useState<WaitingBattle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const resp = await api.get<WaitingBattle[]>("/battle/waiting");
        if (!mounted) return;
        if (!Array.isArray(resp.data)) throw new Error("The waiting battle list was not valid.");
        setBattles(resp.data);
        setLoadError(null);
      } catch (error: unknown) {
        console.error("Could not load waiting battles:", error);
        if (mounted) setLoadError("Waiting battles could not be loaded. We will retry automatically.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    const int = window.setInterval(() => void load(), 5000);
    return () => { mounted = false; clearInterval(int); };
  }, []);

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 text-white sm:px-6 sm:py-12">
      <header className="relative overflow-hidden rounded-[28px] border border-cyan-400/20 bg-[radial-gradient(circle_at_top_right,rgba(69,214,232,0.16),transparent_38%),linear-gradient(135deg,#121824,#0b1020_58%,#10172a)] p-6 shadow-2xl shadow-cyan-950/20 sm:p-9">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Battle Arena · Live lobby</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Waiting battles</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
              Join an open room and get ready to compete. The lobby refreshes automatically.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-300 sm:self-auto">
            <Clock3 size={15} className="text-cyan-300" /> Refreshes every 5 seconds
          </div>
        </div>
        <Swords aria-hidden="true" className="absolute -bottom-7 right-6 h-32 w-32 rotate-12 text-cyan-200/[0.06] sm:right-12 sm:h-40 sm:w-40" />
      </header>

      <section className="rounded-[28px] border border-white/10 bg-[#121824] p-5 shadow-xl sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Open rooms</p>
            <h2 className="mt-1 text-xl font-bold text-white">{battles.length} available</h2>
          </div>
          <Link href="/battle/create" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-300/25 bg-violet-400/10 px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-300/50 hover:bg-violet-400/15">
            Create a room
          </Link>
        </div>

        {loading && battles.length === 0 ? (
          <div role="status" className="flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-8 text-sm text-slate-300">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent" />
            Loading open rooms…
          </div>
        ) : loadError ? (
          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-400/20 bg-rose-400/[0.06] p-4 text-sm text-rose-100">
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{loadError}</span>
            <RefreshCw aria-hidden="true" className="ml-auto h-4 w-4 shrink-0 text-rose-300" />
          </div>
        ) : battles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-12 text-center">
            <Swords aria-hidden="true" className="mx-auto h-10 w-10 text-cyan-300/70" />
            <h2 className="mt-4 text-lg font-bold text-white">No battles are waiting</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
              Start a custom room and invite a friend, or check back as new challenges appear.
            </p>
            <Link href="/battle/create" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-violet-500 to-blue-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-950/30 transition hover:brightness-110">
              Create custom battle
            </Link>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {battles.map((battle) => (
              <li key={battle.id}>
                <Link href={`/battle/${encodeURIComponent(battle.id)}`} className="group flex min-h-24 items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#090B10] p-4 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.03]">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-300/15 bg-cyan-300/[0.07] text-cyan-200">
                      <Swords size={19} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-white">{battle.title || "Battle room"}</span>
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                        <Users size={13} aria-hidden="true" />
                        {battle.players?.length ?? 0}{battle.max_players ? ` / ${battle.max_players}` : ""} players
                        {battle.difficulty ? ` · ${battle.difficulty}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-cyan-200 transition group-hover:text-white">Join</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
