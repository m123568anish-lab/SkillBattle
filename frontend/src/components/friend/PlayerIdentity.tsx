"use client";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { AtSign, PartyPopper, X } from "lucide-react";
import styles from "./party.module.css";

export type Identity = {
  id: string;
  username: string;
  confirmed: boolean;
  level: number | null;
};
const requests = new Map<string, Promise<Identity>>();
export function identity(id: string) {
  const pending = requests.get(id);
  if (pending) return pending;
  const request = api
    .get<Identity>("/friend/me", { timeout: 6000 })
    .then(({ data }) => {
      if (
        data?.id !== id ||
        typeof data.confirmed !== "boolean" ||
        useAuthStore.getState().user?.id !== id
      )
        throw Error();
      return data;
    })
    .finally(() => requests.delete(id));
  requests.set(id, request);
  return request;
}
export const primary =
  "rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold min-h-11 px-4 disabled:opacity-50";
export function UsernameForm({
  account,
  close,
  onSave,
}: {
  account: Identity;
  close: () => void;
  onSave: (handle: string) => void;
}) {
  const [name, setName] = useState(account.confirmed ? account.username : "");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const handle = name.trim().replace(/^@/, "").toLowerCase();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || useAuthStore.getState().user?.id !== account.id) return;
    setBusy(true);
    fail("");
    try {
      const { data } = await api.put<{ username: string }>("/friend/username", {
        username: handle,
      });
      if (useAuthStore.getState().user?.id !== account.id) return;
      if (data.username !== handle) throw Error();
      useAuthStore.getState().updateUserPartial({ username: handle });
      window.dispatchEvent(new Event("qubira:username"));
      onSave(handle);
    } catch (e) {
      const code = (e as { response?: { status?: number } }).response?.status;
      fail(
        code === 409
          ? "That username is taken. Try another."
          : code === 422
            ? "Choose another name. Official names are reserved."
            : "Could not save your username. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <h2 id="username-title" className="font-bold text-2xl">
        {account.confirmed ? "Change username" : "Choose your username"}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">
        Other signed-in users can find and follow you by this public handle.
        Choose a nickname. Keep your email and phone number private.
      </p>
      <label className="block text-sm font-semibold">
        Username
        <span className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--border-default)] p-3">
          <AtSign size={18} />
          <input
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              fail("");
            }}
            placeholder="your_username"
            maxLength={31}
            className="min-w-0 flex-1 bg-transparent text-base"
          />
        </span>
      </label>
      <p className="text-xs text-[var(--text-secondary)]">
        3–30 letters, numbers or underscores. Capital letters become lowercase.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-4">
        <button
          className={primary}
          disabled={busy || !/^[a-z0-9_]{3,30}$/.test(handle)}
        >
          {busy ? "Saving…" : "Save username"}
        </button>
        <button disabled={busy} type="button" onClick={close}>
          {account.confirmed ? "Cancel" : "Maybe later"}
        </button>
      </div>
    </form>
  );
}

export default function PlayerIdentity({
  id,
  path,
}: {
  id: string;
  path: string;
}) {
  const [prompt, setPrompt] = useState<Identity>();
  const [level, setLevel] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    let delayed: ReturnType<typeof setTimeout>;
    const later = "qubira:later:" + id;
    const baseline = "qubira:level:" + id;
    const dismiss = () => setPrompt(undefined);
    async function check() {
      if (document.hidden || !active) return;
      try {
        const self = await identity(id);
        if (!active) return;
        if (
          !self.confirmed &&
          !path.startsWith("/battle/") &&
          path !== "/friends" &&
          !sessionStorage.getItem(later)
        )
          setPrompt(self);
        if (self.confirmed) dismiss();
        if (self.level && Number.isInteger(self.level)) {
          const previous = Number(localStorage.getItem(baseline));
          if (self.level > previous) {
            localStorage.setItem(baseline, String(self.level));
            if (previous > 0) setLevel(self.level);
          }
        }
      } catch {
        /* Social features never block navigation. */
      }
    }
    const schedule = () => {
      clearTimeout(delayed);
      delayed = setTimeout(check, 700);
    };
    void check();
    const interval = setInterval(check, 90000);
    window.addEventListener("skillbattle:dashboard-invalidated", schedule);
    window.addEventListener("qubira:username", dismiss);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearTimeout(delayed);
      clearInterval(interval);
      window.removeEventListener("skillbattle:dashboard-invalidated", schedule);
      window.removeEventListener("qubira:username", dismiss);
      document.removeEventListener("visibilitychange", check);
    };
  }, [id, path]);
  useEffect(() => {
    if (prompt && !dialog.current?.open) dialog.current?.showModal();
  }, [prompt]);
  useEffect(() => {
    if (!level) return;
    const t = setTimeout(() => setLevel(0), 5200);
    return () => clearTimeout(t);
  }, [level]);
  function later() {
    try {
      sessionStorage.setItem("qubira:later:" + id, "1");
    } catch {}
    setPrompt(undefined);
  }
  if (!prompt && !level) return null;
  return createPortal(
    <>
      {prompt && (
        <dialog
          ref={dialog}
          aria-labelledby="username-title"
          onCancel={later}
          className="m-auto w-[min(92vw,27rem)] rounded-3xl bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-default)] p-6 backdrop:bg-black/70"
        >
          <UsernameForm
            account={prompt}
            close={later}
            onSave={() => setPrompt(undefined)}
          />
          <Link
            href="/friends"
            onClick={later}
            className="mt-4 inline-block text-sm underline"
          >
            Open Friends
          </Link>
        </dialog>
      )}
      {level > 0 && (
        <div key={level} className={styles.party}>
          <div aria-hidden className={styles.burst}>
            {Array.from({ length: 54 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    "--dx":
                      Math.round(Math.cos(i * 2.4) * (100 + (i % 9) * 34)) +
                      "px",
                    "--dy":
                      Math.round(Math.sin(i * 2.4) * (90 + (i % 7) * 30)) +
                      "px",
                    background: [
                      "#64efd7",
                      "#ffd166",
                      "#fa81b3",
                      "#a2abff",
                      "#fff",
                    ][i % 5],
                    animationDelay: (i % 6) * 40 + "ms",
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <div role="status" className={styles.toast}>
            <PartyPopper aria-hidden />
            <strong>Level up! You reached level {level} 🎉</strong>
            <button
              aria-label="Dismiss celebration"
              onClick={() => setLevel(0)}
            >
              <X />
            </button>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
