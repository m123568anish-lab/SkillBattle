"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const key = "qubira:analytics-choice:v1";
const pages = ["/", "/about", "/faq", "/privacy", "/support", "/terms", "/placement-preparation"];


export default function PublicAnalytics() {
  const path = usePathname();
  const [choice, setChoice] = useState("");
  useEffect(() => {
    if (location.origin !== "https://www.qubira.in") return;
    function sync() {
      try { setChoice(localStorage.getItem(key) || "ask"); }
      catch { setChoice("ask"); }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  if (!choice || !pages.includes(path)) return null;

  function select(next: string) {
    try { localStorage.setItem(key, next); } catch { /* Use this tab only. */ }
    setChoice(next);
    if (next === "no") {
      for (const name of ["_ga", "_ga_4D79390DEH"]) {
        for (const domain of ["qubira.in", "www.qubira.in"]) {
          document.cookie = name + "=; Max-Age=0; Path=/; Domain=" + domain + "; Secure";
        }
      }
    }
  }

  // Only allowlisted paths enter the frame. Unmount the tag on private routes.
  if (choice === "yes" && path !== "/privacy") {
    return <iframe key={path} hidden title="Optional traffic measurement" referrerPolicy="no-referrer"
      src={"/public-metrics.html#" + path} />;
  }
  if (choice !== "ask" && path !== "/privacy") return null;
  return <aside aria-label="Analytics preferences" className="relative z-50 flex flex-wrap items-center justify-center gap-3 border-b border-[var(--border-default)] bg-[var(--surface-card)] px-4 py-2 text-sm text-[var(--text-primary)]">
    <span>{choice === "ask" ? "Allow Google Analytics cookies to measure public page visits?" : "Google Analytics is " + (choice === "yes" ? "on" : "off") + "."} <a className="underline" href="/privacy">Privacy</a></span>
    {choice !== "yes" && <button type="button" className="min-h-11 px-3 font-bold underline" onClick={()=>select("yes")}>Allow analytics</button>}
    {choice !== "no" && <button type="button" className="min-h-11 px-3 font-bold underline" onClick={()=>select("no")}>{choice === "yes" ? "Turn off analytics" : "Decline"}</button>}
  </aside>;
}
