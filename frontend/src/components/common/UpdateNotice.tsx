"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

const build = process.env.NEXT_PUBLIC_QUBIRA_BUILD;
const preference = "qubira:postponed-release";

export default function UpdateNotice() {
  const [available, setAvailable] = useState("");
  const dismissed = useRef("");
  useEffect(() => {
    if (!build) return;
    let active = true;
    let busy = false;
    let last = 0;
    let controller: AbortController | undefined;
    try { dismissed.current = sessionStorage.getItem(preference) || ""; } catch {}
    async function check() {
      if (busy || document.hidden || !navigator.onLine || Date.now() - last < 30000) return;
      last = Date.now();
      busy = true;
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => request.abort(), 10000);
      try {
        const res = await fetch("/release.json", {
          cache: "no-store", credentials: "omit", redirect: "error",
          signal: request.signal,
        });
        if (!res.ok) return;
        const next = (await res.json()).build;
        if (active && typeof next === "string") {
          setAvailable(next !== build && next !== dismissed.current ? next : "");
        }
      } catch {
        // Offline students can continue working.
      } finally { window.clearTimeout(timeout); busy = false; }
    }
    const timer = window.setInterval(check, 120000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", check);
    void check();
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
  if (!available) return null;
  function postpone() {
    dismissed.current = available;
    try { sessionStorage.setItem(preference, available); } catch {}
    setAvailable("");
  }
  return (
    <aside aria-label="Website update" className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[80] mx-auto max-w-sm rounded-2xl border border-[var(--border-focus)] bg-[var(--surface-card)] p-4 text-[var(--text-primary)] shadow-2xl lg:bottom-6 lg:left-auto lg:right-6">
      <div role="status">
        <p className="flex items-center gap-2 font-semibold"><RefreshCw size={17} /> A Qubira update is ready</p>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Save your work before refreshing. You can keep using this page and update later.</p>
      </div>
      <div className="mt-3 flex gap-2 text-sm font-semibold">
        <button type="button" className="min-h-11 flex-1 rounded-xl border border-[var(--border-default)]" onClick={postpone}>Not now</button>
        <button type="button" className="min-h-11 flex-1 rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)]" onClick={() => window.location.reload()}>Refresh now</button>
      </div>
    </aside>
  );
}
