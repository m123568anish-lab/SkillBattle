"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import styles from "./UpdateNotice.module.css";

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
  function applyUpdate() {
    if (window.confirm("Update Qubira now? Unsaved work may be lost. Cancel to skip this version for this session.")) {
      window.location.reload();
    } else {
      postpone();
    }
  }

  return (
    <button
      type="button"
      className={styles.chip}
      onClick={applyUpdate}
      aria-label="Update Qubira"
      title="A new version of Qubira is available"
    >
      <ArrowUp size={18} strokeWidth={2.5} aria-hidden="true" />
      Update
    </button>
  );
}
