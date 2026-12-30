"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, ArrowUpCircle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import styles from "./UpdateNotice.module.css";

const build = process.env.NEXT_PUBLIC_QUBIRA_BUILD;
const preference = "qubira:postponed-release";

export default function UpdateNotice() {
  const [available, setAvailable] = useState("");
  const path = usePathname();
  const [expanded, setExpanded] = useState(false);
  const quiet =
    /^\/(battle|practice|interview|assessments|register|login|onboarding|placement-preparation)(\/|$)/.test(
      path,
    );
  useEffect(() => setExpanded(false), [path, available]);
  const dismissed = useRef("");
  useEffect(() => {
    if (!build) return;
    let active = true;
    let busy = false;
    let last = 0;
    let controller: AbortController | undefined;
    try {
      dismissed.current = sessionStorage.getItem(preference) || "";
    } catch {}
    async function check() {
      if (
        busy ||
        document.hidden ||
        !navigator.onLine ||
        Date.now() - last < 30000
      )
        return;
      last = Date.now();
      busy = true;
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => request.abort(), 10000);
      try {
        const res = await fetch("/release.json", {
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: request.signal,
        });
        if (!res.ok) return;
        const next = (await res.json()).build;
        if (active && typeof next === "string") {
          setAvailable(
            next !== build && next !== dismissed.current ? next : "",
          );
        }
      } catch {
        // Offline students can continue working.
      } finally {
        window.clearTimeout(timeout);
        busy = false;
      }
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
    try {
      sessionStorage.setItem(preference, available);
    } catch {}
    setAvailable("");
  }
  if (quiet && !expanded)
    return (
      <button
        type="button"
        className={styles.chip}
        onClick={() => setExpanded(true)}
        aria-label="Show Qubira update"
      >
        <ArrowUpCircle size={16} aria-hidden /> Update
      </button>
    );
  return (
    <aside aria-label="Website update" className={styles.notice}>
      <div className={styles.header}>
        <span className={styles.icon}>
          <ArrowUpCircle size={23} aria-hidden />
        </span>
        <div role="status">
          <p className={styles.brand}>Qubira</p>
          <p className={styles.title}>Update ready</p>
        </div>
        <button
          aria-label="Dismiss update for now"
          className={styles.dismiss}
          onClick={postpone}
        >
          <X size={18} />
        </button>
      </div>
      <p className={styles.copy}>
        Save your work before refreshing. You can also finish this session and
        update later.
      </p>
      <div className={styles.actions}>
        <button type="button" onClick={postpone}>
          Not now
        </button>
        <button type="button" onClick={() => window.location.reload()}>
          <RefreshCw size={16} aria-hidden />
          Refresh now
        </button>
      </div>
    </aside>
  );
}
