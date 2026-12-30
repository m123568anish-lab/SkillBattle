"use client";
import { useEffect, useState, useRef } from "react";
import { UserPlus, Search, Users, Copy } from "lucide-react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import {
  identity,
  UsernameForm,
  primary,
  type Identity,
} from "./PlayerIdentity";

type Person = {
  id: string;
  username: string;
  following: boolean;
  follower: boolean;
};
const tabs = ["Friends", "Following", "Followers"] as const;
type Tab = (typeof tabs)[number];
type Direction = "follower" | "following" | "both";
const secondary =
  "min-h-11 px-3 border border-[var(--border-default)] rounded-xl font-semibold text-sm";
const card =
  "rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:p-6";

export default function FriendPanel() {
  const id = useAuthStore((s) => s.user?.id);
  return id ? (
    <Network key={id} id={id} />
  ) : (
    <p role="status">Loading friends…</p>
  );
}
function Network({ id }: { id: string }) {
  const [self, update] = useState<Identity>();
  const [edit, editing] = useState(false);
  const [list, setList] = useState<Person[]>([]);
  const [tab, view] = useState<Tab>("Friends");
  const [query, search] = useState("");
  const prefix = query.trim().replace(/^@/, "").toLowerCase();
  const [matches, results] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, wait] = useState(true);
  const [looking, find] = useState(false);
  const [failure, error] = useState("");
  const [notice, tell] = useState("");
  const [reload, retry] = useState(0);
  const [confirm, ask] = useState<{ person: Person; direction: Direction }>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let alive = true;
    wait(true);
    error("");
    Promise.all([
      identity(id),
      api.get<{ people: Person[] }>("/friend/network"),
    ])
      .then(([me, { data }]) => {
        if (!alive) return;
        if (!Array.isArray(data.people)) throw Error();
        setList(data.people);
        update(me);
        editing(!me.confirmed);
      })
      .catch(() => {
        if (alive) error("Could not load your network.");
      })
      .finally(() => {
        if (alive) wait(false);
      });
    return () => {
      alive = false;
    };
  }, [id, reload]);
  useEffect(() => {
    results([]);
    tell("");
    if (!/^[a-z0-9_]{3,30}$/.test(prefix)) {
      find(false);
      return;
    }
    find(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ people: Person[] }>(
          "/friend/network",
          { params: { q: prefix }, signal: controller.signal },
        );
        if (!controller.signal.aborted) results(data.people);
      } catch {
        if (!controller.signal.aborted)
          tell("Search failed. Check your connection and try again.");
      } finally {
        if (!controller.signal.aborted) find(false);
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [prefix, reload]);
  useEffect(() => {
    if (confirm && !dialog.current?.open) dialog.current?.showModal();
  }, [confirm]);
  async function change(person: Person, direction?: Direction) {
    if (busy || useAuthStore.getState().user?.id !== id) return;
    setBusy(true);
    tell("");
    try {
      if (direction)
        await api.delete("/friend/" + encodeURIComponent(person.id), {
          params: { direction },
        });
      else await api.post("/friend/", { friend_id: person.id });
      const next = {
        ...person,
        following: !direction || (direction === "follower" && person.following),
        follower:
          direction === "follower" || direction === "both"
            ? false
            : person.follower,
      };
      const replace = (p: Person) => (p.id === person.id ? next : p);
      results((prev) => prev.map(replace));
      setList((prev) =>
        [
          ...prev.filter((p) => p.id !== person.id),
          ...(next.following || next.follower ? [next] : []),
        ].sort((a, b) => a.username.localeCompare(b.username)),
      );
      tell(
        direction
          ? "Connection updated."
          : next.follower
            ? "You are now friends."
            : "Following @" + person.username,
      );
    } catch {
      tell(
        "Could not update this connection. Refresh your list and try again.",
      );
    } finally {
      ask(undefined);
      setBusy(false);
    }
  }
  const groups = {
    Friends: list.filter((x) => x.following && x.follower),
    Following: list.filter((x) => x.following),
    Followers: list.filter((x) => x.follower),
  };
  const shown = prefix ? matches : groups[tab];
  const invalid = prefix && !/^[a-z0-9_]{3,30}$/.test(prefix);
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-8">
      <section className={card + " study-start space-y-4"}>
        <div className="flex items-center gap-3">
          <Users className="text-[var(--accent)]" />
          <h1 className="text-3xl font-bold">Friends</h1>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Follow someone by username. When you follow each other, you’re
          friends.
        </p>
        {self && edit ? (
          <UsernameForm
            account={self}
            close={() => editing(false)}
            onSave={(username) => {
              update({ ...self, username, confirmed: true });
              editing(false);
              tell("Username saved.");
            }}
          />
        ) : (
          self && (
            <div className="flex items-center flex-wrap gap-3">
              {self.confirmed && (
                <>
                  <strong className="break-all">@{self.username}</strong>
                  <button
                    aria-label="Copy username"
                    className={secondary}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          "@" + self.username,
                        );
                        tell("Username copied.");
                      } catch {
                        tell("Share @" + self.username);
                      }
                    }}
                  >
                    <Copy size={16} />
                  </button>
                </>
              )}
              <button onClick={() => editing(true)} className={secondary}>
                {self.confirmed ? "Change username" : "Choose username"}
              </button>
            </div>
          )
        )}
      </section>
      <section className={card + " space-y-4"}>
        <div className="grid grid-cols-3 gap-1">
          {tabs.map((name) => (
            <button
              key={name}
              aria-pressed={!prefix && tab === name}
              className="py-3 rounded-xl text-sm aria-pressed:bg-[var(--surface-subtle)] aria-pressed:text-[var(--accent)]"
              onClick={() => {
                search("");
                view(name);
                tell("");
              }}
            >
              <strong className="block text-xl">
                {loading || failure ? "—" : groups[name].length}
              </strong>
              {name}
            </button>
          ))}
        </div>
        <label className="flex items-center rounded-xl border border-[var(--border-default)] px-3 gap-2 focus-within:border-[var(--accent)]">
          <Search size={18} />
          <input
            type="search"
            value={query}
            maxLength={31}
            autoComplete="off"
            autoCapitalize="none"
            onChange={(e) => search(e.target.value)}
            placeholder="Find by @username"
            aria-label="Find by username"
            className="min-w-0 flex-1 bg-transparent py-3 text-base"
          />
        </label>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{prefix ? "Search results" : tab}</h2>
          <button
            className="text-sm underline py-2"
            onClick={() => retry((x) => x + 1)}
          >
            Refresh list
          </button>
        </div>
        <p role="status" className="text-sm">
          {failure ||
            notice ||
            (loading
              ? "Loading…"
              : invalid
                ? "Use at least 3 letters, numbers or underscores."
                : looking
                  ? "Searching…"
                  : shown.length
                    ? ""
                    : prefix
                      ? "No matches. Ask your friend to confirm their username."
                      : tab === "Friends"
                        ? "Search above or follow someone back to make your first connection."
                        : tab === "Followers"
                          ? "Share your username to help friends find you."
                          : "Search for someone to follow.")}
        </p>
        {!failure &&
          !loading &&
          !invalid &&
          !looking &&
          shown.map((p) => (
            <div
              className="border-t border-[var(--border-default)] py-3 flex flex-wrap gap-3 justify-between items-center"
              key={p.id}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] font-bold text-[var(--accent)]"
                >
                  {p.username[0].toUpperCase()}
                </span>
                <div className="min-w-0">
                  <strong className="break-all">@{p.username}</strong>
                  <p className="text-xs">
                    {p.follower
                      ? p.following
                        ? "Friends"
                        : "Follows you"
                      : p.following
                        ? "Following"
                        : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!p.following ? (
                  <button
                    className={primary}
                    disabled={busy}
                    onClick={() =>
                      self?.confirmed ? change(p) : editing(true)
                    }
                  >
                    <UserPlus className="inline" size={16} />{" "}
                    {self?.confirmed
                      ? p.follower
                        ? "Follow back"
                        : "Follow"
                      : "Choose username"}
                  </button>
                ) : (
                  <button
                    className={secondary}
                    disabled={busy}
                    onClick={() => ask({ person: p, direction: "following" })}
                  >
                    Unfollow
                  </button>
                )}
                {p.follower && (
                  <button
                    className={secondary}
                    disabled={busy}
                    onClick={() =>
                      ask({
                        person: p,
                        direction:
                          !prefix && tab === "Friends" ? "both" : "follower",
                      })
                    }
                  >
                    {!prefix && tab === "Friends"
                      ? "Remove friend"
                      : "Remove follower"}
                  </button>
                )}
              </div>
            </div>
          ))}
      </section>
      {confirm && (
        <dialog
          aria-labelledby="remove-title"
          className={
            card +
            " m-auto text-[var(--text-primary)] max-w-[90vw] space-y-4 backdrop:bg-black/70"
          }
          ref={dialog}
          onCancel={() => ask(undefined)}
        >
          <h2 id="remove-title" className="font-bold break-all">
            @{confirm.person.username}
          </h2>
          <p>
            {confirm.direction === "both"
              ? "Remove both follows and end this friendship?"
              : confirm.direction === "follower"
                ? "Remove this account from your followers?"
                : "Stop following this account?"}
          </p>
          <div className="flex gap-3">
            <button
              className={primary}
              disabled={busy}
              onClick={() => change(confirm.person, confirm.direction)}
            >
              Confirm
            </button>
            <button disabled={busy} onClick={() => ask(undefined)}>
              Cancel
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
