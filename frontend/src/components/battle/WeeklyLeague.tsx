"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { battleService } from "@/services/battle.service";
type Player = { id: string; points: number; games: number; label: string };
function Table({ id }: { id: string }) {
  const [players, set] = useState<Player[] | null>(null);
  const [loading, busy] = useState(false);
  const [error, warn] = useState(false);
  async function load() {
    if (loading) return;
    busy(true);
    warn(false);
    try {
      const monday = new Date();
      monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      const { history } = await battleService.getHistory(50);
      const rooms = history
        .filter(
          (r) =>
            r.created_at &&
            Date.parse(r.created_at) >= +monday &&
            ["finalized", "finished", "completed"].includes(
              r.status.toLowerCase(),
            ),
        )
        .slice(0, 5);
      const rounds = await Promise.all(
        rooms.map((r) => battleService.getParticipants(r.battle_id)),
      );
      const scores = new Map<string, Player>();
      let number = 0;
      for (const round of rounds) {
        if (
          round.length !== 2 ||
          !round.some((p) => p.user_id === id) ||
          round[0].user_id === round[1].user_id
        )
          continue;
        round.forEach((p, i) => {
          const entry = scores.get(p.user_id) ?? {
            id: p.user_id,
            label: p.user_id === id ? "You" : "Rival " + ++number,
            games: 0,
            points: 0,
          };
          entry.games++;
          entry.points +=
            p.score > round[1 - i].score
              ? 3
              : p.score === round[1 - i].score
                ? 1
                : 0;
          scores.set(p.user_id, entry);
        });
      }
      set([...scores.values()].sort((a, b) => b.points - a.points));
    } catch {
      warn(true);
      set(null);
    } finally {
      busy(false);
    }
  }
  const points = players?.find((p) => p.id === id)?.points ?? 0;
  return (
    <div className="space-y-4 mt-4">
      <p className="text-sm leading-6 text-[var(--text-secondary)]">
        Your rivals since Monday, local time. Counts two-player rooms among your
        five latest finished matches from the last 50 rooms created. Higher
        score earns 3 points, a tie earns 1. Weekly badges unlock at 3, 6 and 9
        points.
      </p>
      <button
        disabled={loading}
        className="min-h-11 px-4 rounded-xl font-bold bg-[var(--accent)] text-[var(--text-on-accent)]"
        onClick={load}
      >
        {loading
          ? "Checking matches…"
          : players
            ? "Refresh standings"
            : "Show standings"}
      </button>
      <div aria-live="polite">
        {error && <p>Couldn’t load matches. Please retry.</p>}
        {players &&
          (players.length ? (
            <>
              <p className="font-bold py-3">
                {points >= 9
                  ? "🏆 Gold"
                  : points >= 6
                    ? "🥈 Silver"
                    : points >= 3
                      ? "🥉 Bronze"
                      : "Bronze in " + (3 - points) + " points"}
              </p>
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-default)] py-3"
                >
                  <strong>
                    #{players.findIndex((x) => x.points === p.points) + 1}{" "}
                    {p.label}
                  </strong>
                  <span>
                    {p.games} played · {p.points} pts
                  </span>
                </div>
              ))}
            </>
          ) : (
            <p>No eligible duels yet. Invite a friend to play.</p>
          ))}
      </div>
    </div>
  );
}
export default function WeeklyLeague() {
  const id = useAuthStore((s) => s.user?.id);
  return (
    <section className="p-4 sm:p-6 border border-[var(--border-default)] rounded-3xl bg-[var(--surface-card)]">
      <div className="flex flex-wrap gap-x-6 items-center text-sm font-semibold">
        <Link
          className="underline py-3"
          prefetch={false}
          href="/battle/lobby#invite"
        >
          Challenge a friend
        </Link>
        <Link className="underline py-3" prefetch={false} href="/tournament">
          Tournaments
        </Link>
        <Link className="underline py-3" prefetch={false} href="/leaderboard">
          Global rankings
        </Link>
        <Link
          className="underline py-3"
          prefetch={false}
          href="/dashboard/plan"
        >
          Mistake notebook
        </Link>
      </div>
      <details className="border-t border-[var(--border-default)]">
        <summary className="cursor-pointer font-bold pt-4 pb-2">
          Weekly league · Your rivals
        </summary>
        {id && <Table key={id} id={id} />}
      </details>
    </section>
  );
}
