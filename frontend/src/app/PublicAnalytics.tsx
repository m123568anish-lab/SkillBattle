"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const key = "qubira:analytics-choice:v1";
const pages = ["/", "/about", "/faq", "/privacy", "/support", "/terms", "/placement-preparation"];


// Never attach the tag to the application DOM, query string or a room identifier.
const learning = ["/dashboard", "/practice", "/practice/coding", "/practice/mcq",
  "/battle", "/battle/lobby", "/battle/round", "/battle/solo", "/placement", "/coach"];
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
  const student = learning.includes(path);
  if (!choice || (!pages.includes(path) && !student)) return null;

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

  // Prior public-only permission never opts a visitor into learning analytics.
  const expanded = choice === "learning";
  const canMeasure = expanded || (choice === "yes" && !student);
  if (canMeasure && path !== "/privacy") {
    return <iframe key={path} width="1" height="1" aria-hidden="true" tabIndex={-1} className="fixed left-0 top-0 pointer-events-none opacity-0" title="Optional traffic measurement" referrerPolicy="no-referrer"
      src={"/public-metrics.html#" + path} />;
  }
  if (choice !== "ask" && path !== "/privacy") return null;
  if (student && path !== "/dashboard" && path !== "/battle" && path !== "/practice") return null;
  return <aside aria-label="Analytics preferences" className="fixed bottom-24 left-3 right-3 mx-auto max-w-xl rounded-2xl border shadow-xl lg:bottom-5 z-[90] flex flex-wrap items-center justify-center gap-3 border-b border-[var(--border-default)] bg-[var(--surface-card)] px-4 py-2 text-sm text-[var(--text-primary)]">
    <span>{choice === "ask" ? "Allow Google Analytics cookies for public pages and learning sections? No answers, messages or account IDs are sent." : expanded ? "Analytics covers public and learning pages." : choice === "yes" ? "Analytics covers public pages only." : "Analytics is off."} <a className="underline" href="/privacy">Privacy</a></span>
    {!expanded && <button type="button" className="min-h-11 px-3 font-bold underline" onClick={()=>select("learning")}>Allow analytics</button>}
    {choice !== "yes" && <button type="button" className="min-h-11 px-3 font-bold underline" onClick={()=>select("yes")}>Public only</button>}
    {choice !== "no" && <button type="button" className="min-h-11 px-3 font-bold underline" onClick={()=>select("no")}>{choice === "ask" ? "Decline" : "Turn off analytics"}</button>}
  </aside>;
}
