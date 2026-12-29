"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Trophy, Swords, Clock, CheckCircle2, AlertCircle, Users, Flame } from "lucide-react";
import {
  battleService,
  type BattleParticipant,
  type BattleRecord,
  type BattleTimerData,
} from "@/services/battle.service";
import { FriendDuel } from "./ArenaGoals";
import BattleDetailClient from "@/components/battle/BattleDetailClient";
import { SpotlightCard } from "@/components/ui/spotlight";
import { useAuthStore } from "@/store/authStore";

interface BattleDetailsProps {
  battleId: string;
  initialLanguage: string | undefined;
}

export default function BattleDetails({ battleId, initialLanguage }: BattleDetailsProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [battle, setBattle] = useState<BattleRecord | null>(null);
  const [participants, setParticipants] = useState<BattleParticipant[]>([]);
  const [timer, setTimer] = useState<BattleTimerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const currentUserId = useAuthStore(state => state.user?.id ?? null);
  const [starting, setStarting] = useState(false);

  const version = useRef(0);
  const playerRequest = useRef<Promise<BattleParticipant[]> | null>(null);
  const timerRequest = useRef<Promise<BattleTimerData> | null>(null);
  const [playersUnavailable, setPlayersUnavailable] = useState(false);
  const [timerUnavailable, setTimerUnavailable] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  async function copyRoom() {
    try {
      await navigator.clipboard.writeText(battleId);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Select the ID to copy it manually.");
    }
  }
  const loadBattle = useCallback(async () => {
    const request = ++version.current;
    // The question is ready independently of the scoreboard and clock.
    const room = battleService.getBattle(battleId);
    // A slow auxiliary request can span multiple polls. Reuse it until it settles.
    const players = playerRequest.current ??= battleService.getParticipants(battleId);
    const clock = timerRequest.current ??= battleService.getTimer(battleId);
    void players.then(data => {
      if (request !== version.current) return;
      setParticipants(data);
      setPlayersUnavailable(false);
    }, () => {
      if (request === version.current) setPlayersUnavailable(true);
    }).finally(() => {
      if (playerRequest.current === players) playerRequest.current = null;
    });
    void clock.then(data => {
      if (request !== version.current) return;
      setTimer(data);
      setTimerUnavailable(false);
    }, () => {
      if (request !== version.current) return;
      setTimer(null);
      setTimerUnavailable(true);
    }).finally(() => {
      if (timerRequest.current === clock) timerRequest.current = null;
    });
    const data = await room;
    if (request !== version.current) return;
    setBattle(data);
    setLoading(false);
    setError(null);
    return data.status;
  }, [battleId]);
  const refreshRoom = useCallback(async () => { await loadBattle(); }, [loadBattle]);

  useEffect(() => {
    let active = true;
    let done = false;
    let polling = false;
    let timeout: number | undefined;
    const refresh = async () => {
      if (!active || done || polling || document.hidden) return;
      polling = true;
      const expected = version.current + 1;
      try {
        const status = await loadBattle();
        done = status === "completed" || status === "finished" || status === "finalized";
      } catch (err: any) {
        if (active && expected === version.current) {
          setError(err?.response?.data?.detail || "Unable to load battle details.");
        }
      } finally {
        polling = false;
        if (active) {
          setLoading(false);
          if (!done && !document.hidden) timeout = window.setTimeout(refresh, 2000);
        }
      }
    };
    const handleVisibility = () => {
      window.clearTimeout(timeout);
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    void refresh();
    return () => {
      active = false;
      ++version.current;
      playerRequest.current = null;
      timerRequest.current = null;
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadBattle]);

  const handleStart = async () => {
    setStarting(true);
    setActionError(null);
    try {
      await battleService.startBattle(battleId);
      await loadBattle();
    } catch (err: any) {
      setActionError(err?.response?.data?.detail || "Unable to start this battle.");
    } finally {
      setStarting(false);
    }
  };

  const handleLeave = async () => {
    try {
      await battleService.leaveBattle(battleId);
      router.push("/battle");
    } catch (err: any) {
      setActionError(err?.response?.data?.detail || "Unable to leave battle.");
    }
  };

  if (loading)
    return (
      <div className="flex items-center gap-3 py-12 text-sm text-[var(--text-muted)]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        Connecting to battle room…
      </div>
    );
  if (error && !battle)
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        <div className="flex items-center gap-2 font-bold">
          <AlertCircle size={18} /> Error loading battle
        </div>
        <p className="mt-1 text-xs text-rose-200/80">{error}</p>
        <button
          onClick={() => router.push("/battle")}
          className="mt-4 rounded-xl border border-rose-400/30 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/20"
        >
          Return to Arena Lobby
        </button>
      </div>
    );
  if (!battle) return <div className="py-12 text-sm text-[var(--text-muted)]">Battle not found.</div>;

  const remainingSeconds = timer?.remaining_seconds ?? 0;
  const isUrgentTimer = remainingSeconds <= 10 && remainingSeconds > 0;
  const isMatchCompleted = battle.status === "completed";
  const seconds = Math.max(0, Math.ceil(remainingSeconds));
  const quiz = battle.questions_data?.some(s => s.question_type === "mcq");
  const playing = battle.status === "running";
  const examMode = playing && quiz;
  const highestScore = Math.max(1, ...participants.map((p) => p.score));
  const standings = [...participants].sort((a, b) => b.score - a.score);
  const isHost = currentUserId !== null && battle.creator_id === currentUserId;
  const canStart =
    isHost && !playersUnavailable &&
    participants.length === battle.max_players &&
    (battle.status === "waiting" || battle.status === "ready");
  const activeSection = battle.questions_data?.[battle.current_section_index ?? 0];

  return (
    <div className="space-y-6">
      {error && (
        <p
          role="status"
          className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100"
        >
          Reconnecting… Scores and time may be out of date. Your editor is still open.
        </p>
      )}
      {(timerUnavailable || playersUnavailable) && !isMatchCompleted && (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          {timerUnavailable && "Timer unavailable. The match clock is still controlled by the server. "}
          {playersUnavailable && "The player list may be out of date. "}
          Reconnecting…
        </p>
      )}
      {/* Match Completion Celebration Banner */}
      <AnimatePresence>
        {isMatchCompleted && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -8 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -8 }}
            className="relative overflow-hidden rounded-[24px] border border-[var(--accent)]/40 bg-[var(--surface-card)] p-4 shadow-xl sm:rounded-3xl sm:p-6"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[var(--accent)]/10 via-[var(--accent-strong)]/5 to-transparent pointer-events-none"
            />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)]/20 text-[var(--accent-strong)] border border-[var(--accent)]/40 shadow-[0_0_16px_rgba(200,239,114,0.3)]">
                  <Trophy size={26} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-[var(--text-primary)] tracking-tight">
                    Match Concluded
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    The server marked this match complete. Check your results below.
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/40 px-3.5 py-1 text-xs font-bold text-[var(--accent-strong)]">
                <CheckCircle2 size={14} /> Completed
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isMatchCompleted && battle.max_players === 2 && (battle.battle_type ?? battle.type) === "general" && (
        <FriendDuel previous={battleId} difficulty={battle.difficulty} coding={!quiz} />
      )}
      {playing ? (
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 rounded-2xl border border-teal-300/25 bg-[#0a1719] px-4 py-3 text-white shadow-lg sm:px-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-teal-200">
              <Swords size={16} />{battle.max_players===1?"Solo": "Multiplayer"} · {activeSection?.question_type || "Battle"}
            </p>
            <h1 className="mt-1 truncate font-bold sm:text-xl">{battle.title}</h1>
            <p className="mt-1 text-xs capitalize text-slate-300">{battle.difficulty} · {participants.length} {participants.length===1?"player":"players"}</p>
          </div>
          <div className={"shrink-0 rounded-xl px-3 py-2 text-center "+(isUrgentTimer?"bg-rose-950 text-rose-200":"bg-black/40 text-teal-200")}>
            <span className="text-[10px] uppercase tracking-wider">Time left</span>
            <div role="timer" className="font-mono text-2xl font-bold tabular-nums">{timer?.remaining_seconds==null?"—":String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")}</div>
          </div>
        </header>
      ) : (
      <SpotlightCard className="rounded-[24px] border border-orange-300/20 bg-[radial-gradient(ellipse_at_top_right,#522638,#101629_65%)] p-5 shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--accent-strong)]">
                Qubira · Duel room
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
            </div>
            <h1 className="mt-1 break-words text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {battle.title}
            </h1>
            <p className="mt-1.5 break-words text-[11px] font-medium leading-relaxed text-[var(--text-secondary)] sm:text-xs">
              Mode:{" "}
              <span className="text-[var(--text-primary)] font-semibold capitalize">
                {battle.mode ?? "solo"}
              </span>
              {" · "}
              {activeSection?.question_type ?? battle.battle_type ?? "Battle"} · Status:{" "}
              <span className="font-semibold uppercase tracking-wider text-[var(--accent-strong)]">
                {battle.status}
              </span>
            </p>
          </div>

          {/* Animated Countdown Clock */}
          <div
            className={`shrink-0 rounded-2xl border px-4 py-2.5 transition-colors duration-200 sm:px-5 sm:py-3 ${
              isUrgentTimer
                ? "border-rose-500/50 bg-rose-500/15 text-rose-300 motion-safe:animate-pulse shadow-[0_0_16px_rgba(244,63,94,0.3)]"
                : "border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-primary)]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
              <Clock size={12} /> Time Remaining
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums tracking-tight mt-0.5">
              {timer?.remaining_seconds == null
                ? "—"
                : String(Math.floor(seconds / 60)).padStart(2, "0") +
                  ":" +
                  String(seconds % 60).padStart(2, "0")}
            </div>
          </div>
        </div>
      </SpotlightCard>
      )}

      {canStart && (
        <div className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--surface-card)] p-4">
          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className="min-h-11 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-black disabled:opacity-60"
          >
            {starting ? "Starting…" : "Start Battle"}
          </button>
        </div>
      )}
      {battle.status === "waiting" && (
        <p
          role="status"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-3 text-xs text-[var(--text-secondary)]"
        >
          Waiting for players ({participants.length}/{battle.max_players}). Share this room ID:{" "}
          <span className="select-all break-all font-mono text-white">{battleId}</span>{" "}
          <button
            type="button"
            className="ml-2 rounded-lg bg-white/10 px-3 py-2 font-bold text-teal-200"
            onClick={copyRoom}
          >
            Copy ID
          </button>{" "}
          {copyStatus}
        </p>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-rose-300">
          {actionError}
        </p>
      )}

      <section className={playing?"grid gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]":"grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] sm:gap-6"}>
        <div className={playing ? "order-last min-w-0 space-y-4" : "min-w-0 space-y-4 sm:space-y-6"}>
          <div className="rounded-[24px] border border-[var(--border-default)] bg-[var(--surface-card)] p-4 shadow-lg sm:rounded-3xl sm:p-6 sm:shadow-xl">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Challenge Overview</h3>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {quiz ? "Answers lock when you move forward. Check your reasoning in the final review." : "Compete in real time with live score tracking."}
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Difficulty
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[var(--text-primary)] capitalize">
                    {battle.difficulty}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Max Slots
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[var(--text-primary)]">
                    {battle.max_players}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Created
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[var(--text-primary)]">
                    {battle.created_at ? new Date(battle.created_at).toLocaleDateString() : "N/A"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {examMode ? (
            <p className="rounded-xl border border-[var(--border-default)] p-4 text-sm"><span className="block">{participants.length} / {battle.max_players} Players</span>Scores and explanations appear after the match.</p>
          ) : (
          <div className="rounded-[24px] border border-[var(--border-default)] bg-[var(--surface-card)] p-4 shadow-lg sm:rounded-3xl sm:p-6 sm:shadow-xl">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Live Scoreboard</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Track live player submissions and score updates.
                </p>
              </div>
              <span className="rounded-full bg-[var(--surface-elevated)] border border-[var(--border-default)] px-3 py-1 text-xs font-bold text-[var(--accent-strong)]">
                {participants.length} / {battle.max_players} Players
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              {participants.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                  Waiting for competitors to join the lobby…
                </p>
              ) : (
                standings.map((participant) => (
                  <div
                    key={participant.id}
                    className={
                      "flex items-center justify-between gap-3 rounded-2xl border p-4 " +
                      (participant.user_id === currentUserId
                        ? "border-teal-300/40 bg-teal-300/10"
                        : "border-white/10 bg-[#11192a]")
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        Player {participant.user_id.slice(0, 6)}{" "}
                        {participant.user_id === currentUserId ? " · You" : ""}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5 font-mono">
                        Score:{" "}
                        <span className="text-[var(--accent-strong)] font-semibold">
                          {participant.score}
                        </span>{" "}
                        · Joined{" "}
                        {new Date(participant.joined_at).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </div>
                      <div
                        aria-hidden="true"
                        className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
                      >
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-400 to-lime-200 motion-safe:transition-all"
                          style={{ width: Math.max(0, (participant.score / highestScore) * 100) + "%" }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-default)] px-3 py-1.5 text-xs font-mono font-bold text-[var(--accent-strong)]">
                      #{participant.rank}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <div className={playing?"min-w-0":"rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5"}>
            {!playing && <h3 className="mb-3 text-lg font-bold">{isMatchCompleted?"Match review":"Room status"}</h3>}
            <BattleDetailClient
              key={`${battleId}:${initialLanguage ?? ""}`}
              id={battleId}
              battle={battle}
              initialLanguage={initialLanguage}
              onRefresh={refreshRoom}
            />
          </div>

          <details className="rounded-xl border border-[var(--border-default)] p-4 text-sm">
            <summary className="cursor-pointer font-semibold">How this match works</summary>
            <p className="mt-2">{quiz?"Choose one option and press Next question to lock it. Review answers after the match.":"Run the public examples first. Check boundary cases before submitting your code."} Keep the room open until your answers are saved.</p>
          </details>
        </div>
      </section>

      {/* Navigation & Leave Actions */}
      <div className="flex flex-col gap-3 sm:flex-row pt-2">
        <button
          onClick={() => router.push("/battle")}
          className="min-h-11 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-5 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]/50 hover:bg-[var(--surface-elevated)]"
        >
          Back to Battle Arena
        </button>
        <button
          onClick={handleLeave}
          className="min-h-11 rounded-xl border border-rose-500/30 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 hover:border-rose-400/50"
        >
          Leave Battle
        </button>
      </div>
    </div>
  );
}
