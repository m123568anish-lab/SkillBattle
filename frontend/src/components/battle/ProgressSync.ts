import { api } from "@/lib/api";
import type { Progress, Track } from "./PlacementRounds";
import { useAuthStore } from "@/store/authStore";

const endpoint = "/battle/placement/progress";
type Stats = Partial<Record<Track, Progress>>;
const key = (id: string, t: Track) => "round1:" + id + ":" + t;

export function localProgress(id: string, t: Track): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(key(id, t)) || "null");
    if (
      p?.order?.length === 50 &&
      new Set(p.order).size === 50 &&
      p.order.every((n: number) => Number.isInteger(n) && n >= 0 && n < 50) &&
      Number.isInteger(p.rounds) &&
      p.rounds >= 1 &&
      p.offset === ((p.rounds * (t === "Coding" ? 2 : 5) - 1) % 50) + 1 &&
      Array.isArray(p.days)
    )
      return p;
  } catch {}
  return { order: [], offset: 0, rounds: 0, days: [], best: 0 };
}

export async function saveProgress(id: string, track: Track, p: Progress) {
  if (useAuthStore.getState().user?.id !== id) throw Error();
  const { data } = await api.put<{ tracks: Stats }>(
    endpoint,
    {
      track,
      order: p.order,
      rounds: p.rounds,
      best: p.best,
      latest: p.latest,
      attempted: p.attempted,
    },
    { timeout: 9000 },
  );
  const confirmed = data?.tracks?.[track];
  if (!confirmed) throw Error();
  if (useAuthStore.getState().user?.id !== id) throw Error();
  if (localProgress(id, track).rounds <= confirmed.rounds)
    localStorage.setItem(key(id, track), JSON.stringify(confirmed));
}

// Arena and round navigation often need the same checkpoint within a few seconds.
// Never reuse a read for a different student or cache a failed request.
let recent: { id: string; until: number; read: Promise<Stats> } | undefined;
useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id) recent = undefined;
});

export async function syncProgress(id: string, tracks: Track[]) {
  if (useAuthStore.getState().user?.id !== id) throw Error();
  if (!recent || recent.id !== id || recent.until <= Date.now()) {
    const read = api.get<{ tracks: Stats }>(endpoint, { timeout: 4500 })
      .then(({data}) => {
        if (!data?.tracks) throw Error();
        return data.tracks;
      });
    recent = {id, until: Date.now() + 15000, read};
    void read.catch(() => { if (recent?.read === read) recent = undefined; });
  }
  const remoteTracks = await recent.read;
  if (useAuthStore.getState().user?.id !== id) throw Error();
  await Promise.all(
    tracks.map(async (t) => {
      const p = localProgress(id, t),
        remote = remoteTracks[t];
      if (remote && remote.rounds >= p.rounds)
        localStorage.setItem(key(id, t), JSON.stringify(remote));
      else if (p.pending) await saveProgress(id, t, p);
    }),
  );
}

export function lastWeek() {
  const today = Date.now();
  return Array.from({ length: 7 }, (_, i) =>
    new Date(today - (6 - i) * 86400000).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    }),
  );
}
