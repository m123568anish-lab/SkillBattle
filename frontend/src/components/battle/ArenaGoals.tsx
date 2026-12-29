"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { lastWeek } from "./ProgressSync";
import type { Track, Progress } from "./PlacementRounds";
import {
  getBattleCreationKey,
  clearBattleCreationKey,
  createBattleWithRetry,
} from "@/services/battle.service";
import { useJudgeReadiness } from "@/app/battle/useJudgeReadiness";

type League = {
  period?: string;
  rank: number | null;
  points: number;
  leaders: number[];
};
const box =
  "rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 space-y-2";
const action =
  "rounded-xl px-4 py-3 bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold disabled:opacity-60";
export function FriendDuel({
  previous,
  coding = false,
  difficulty = "medium",
}: {
  previous?: string;
  coding?: boolean;
  difficulty?: string;
}) {
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const judge = useJudgeReadiness(previous || "challenge");
  const url = room
    ? window.location.origin + "/battle/lobby?room=" + encodeURIComponent(room)
    : "";
  async function create() {
    setBusy(true);
    setNote("");
    try {
      if (coding && !(await judge.check(setNote, "python"))) return;
      const request = {
        title: previous ? "Rematch" : "Friend challenge",
        battle_mode: "duo",
        max_players: 2,
        battle_type: "general",
        difficulty,
        question_type: coding ? "coding" : "mcq",
        question_count: coding ? 1 : 5,
      };
      const scope = previous ? "repeat-" + previous : "friendly";
      const key = getBattleCreationKey(scope, request);
      const result = await createBattleWithRetry<{ id: string }>(request, key);
      if (!result.id) throw Error();
      clearBattleCreationKey(scope, key);
      setRoom(result.id);
    } catch {
      setNote(
        "Room unavailable. Check the multiplayer lobby for an active room or try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={box}>
      <h3 className="font-bold">
        {previous ? "Play again" : "Challenge a friend"}
      </h3>
      <p className="text-sm text-[var(--text-secondary)]">
        {coding ? "One coding problem" : "Five MCQs"} · {difficulty} · Two
        players. Share the link with a signed-in opponent. Anyone with the link
        can join an open spot.
      </p>
      {judge.status}
      {room ? (
        <>
          <input
            className="w-full rounded-lg border bg-transparent p-2 text-sm"
            aria-label="Invite link"
            readOnly
            onFocus={(e) => e.target.select()}
            value={url}
          />
          <div className="flex flex-wrap items-center gap-4">
            <button
              className={action}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setNote("Link copied.");
                } catch {
                  setNote("Select and copy the link above.");
                }
              }}
            >
              Copy link
            </button>
            <Link
              href={"/battle/" + encodeURIComponent(room)}
              className="underline"
            >
              Enter room
            </Link>
          </div>
        </>
      ) : (
        <button disabled={busy} className={action} onClick={create}>
          {busy
            ? "Preparing…"
            : previous
              ? "Create rematch"
              : "Create challenge"}
        </button>
      )}
      {note && <p role="status">{note}</p>}
    </section>
  );
}
export default function ArenaGoals({
  stats,
}: {
  stats: Partial<Record<Track, Progress>>;
}) {
  const [daily, setDaily] = useState(false);
  const [league, setLeague] = useState<League>();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    setLeague(undefined);
    setOffline(false);
    api
      .get<League>("/battle/placement/league" + (daily ? "?period=day" : ""))
      .then(({ data }) => {
        if (!Array.isArray(data?.leaders) || (daily && data.period !== "day"))
          throw Error();
        if (alive) setLeague(data);
      })
      .catch(() => {
        if (alive) setOffline(true);
      });
    return () => {
      alive = false;
    };
  }, [daily]);
  const week = lastWeek();
  const days = new Set(Object.values(stats).flatMap((p) => p.days));
  let streak = 0;
  for (let i = days.has(week[6]) ? 6 : 5; i >= 0 && days.has(week[i]); i--)
    streak++;
  const scored = (["MCQ", "Aptitude", "Coding"] as const)
    .map((t) => ({ t, p: stats[t], size: t === "Coding" ? 2 : 5 }))
    .filter((x) => x.p?.latest !== undefined);
  const score = scored.length
    ? Math.round(
        (scored.reduce((n, x) => n + (x.p?.latest || 0) / x.size, 0) * 100) /
          scored.length,
      )
    : null;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <section className={box}>
          <h3 className="font-bold">7-day streak</h3>
          <p className="text-2xl font-bold">{streak} / 7 days</p>
          <div className="flex gap-1">
            {week.map((day) => (
              <span
                key={day}
                title={day}
                aria-label={day + (days.has(day) ? " active" : " inactive")}
                className={
                  "flex-1 rounded-md py-2 text-center text-xs " +
                  (days.has(day)
                    ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                    : "bg-[var(--surface-subtle)]")
                }
              >
                {new Date(day + "T12:00:00+05:30").toLocaleDateString("en-US", {
                  weekday: "short",
                  timeZone: "Asia/Kolkata",
                })}
              </span>
            ))}
          </div>
          <p className="text-xs">
            {days.has(week[6])
              ? "Today counts. Come back tomorrow."
              : "Finish a round with at least one attempt today."}
          </p>
        </section>
        <section className={box}>
          <h3 className="font-bold">Placement readiness</h3>
          <p className="text-2xl font-bold">
            {score === null ? "No scores yet" : score + "%"}{" "}
            <span className="text-xs">{scored.length}/3 skills</span>
          </p>
          <p className="text-xs">
            Average of your latest MCQ, aptitude and coding percentages where
            available. Interviews are self-review only.
          </p>
          {scored.map(({ t, p, size }) => (
            <Link
              className="mr-3 inline-block text-sm underline"
              key={t}
              href={"/battle/round?track=" + t}
            >
              {t} {p?.latest}/{size}
            </Link>
          ))}
        </section>
        <section className={box}>
          <h3 className="font-bold">
            {daily ? "Daily rankings" : "Weekly league"}
          </h3>
          <button
            className="min-h-11 underline"
            onClick={() => setDaily(!daily)}
          >
            {daily ? "View weekly league" : "View daily rankings"}
          </button>
          <p className="text-xl font-bold">
            {offline
              ? "Standings unavailable"
              : !league
                ? "Loading…"
                : league.rank
                  ? "#" + league.rank + " · " + league.points + " pts"
                  : "Unranked"}
          </p>
          {league && league.leaders.length > 0 && (
            <p className="text-xs">Top scores · {league.leaders.join(" / ")}</p>
          )}
          <p className="text-xs">
            Total points in completed general multiplayer battles since{" "}
            {daily ? "today at" : "Monday at"}
            midnight IST. Equal scores share rank.
          </p>
          <Link className="inline-block underline" href="/battle/lobby">
            Play multiplayer
          </Link>
        </section>
      </div>
      <FriendDuel />
    </>
  );
}
