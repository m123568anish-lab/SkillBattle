"use client";

import { useEffect, useRef, useState } from "react";

const supported = ["python", "javascript", "cpp", "java"];

export function useJudgeReadiness(scope: string) {
  const pending = useRef<AbortController | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => () => pending.current?.abort(), [scope]);

  async function check(warn: (message: string) => void, language?: string) {
    if (pending.current) return false;
    const operation = new AbortController();
    pending.current = operation;
    setChecking(true);
    const deadline = Date.now() + 75000;
    try {
      for (let attempt = 0; attempt < 10 && Date.now() < deadline; attempt++) {
        if (operation.signal.aborted) return false;
        const request = new AbortController();
        const stop = () => request.abort();
        operation.signal.addEventListener("abort", stop);
        const timeout = window.setTimeout(stop, Math.min(10000, deadline - Date.now()));
        try {
          const response = await fetch("/api/v1/compiler/health", {
            signal: request.signal, cache: "no-store",
          });
          if (operation.signal.aborted) return false;
          if (response.status === 401 || response.status === 403) {
            warn("Could not verify access to the judge. Check your session.");
            return false;
          }
          if (response.status === 429) {
            warn("Too many requests. Please wait before trying again.");
            return false;
          }
          const health = await response.json();
          if (operation.signal.aborted) return false;
          const choices = language ? [language] : supported;
          if (response.ok || response.status === 503) {
            if (choices.some(key => health?.languages?.[key]?.available === true)) return true;
            if (response.ok && !health?.languages && health?.status === "healthy") return true;
            if (choices.every(key => health?.languages?.[key]?.reason === "unsupported")) {
              const python = health?.languages?.python?.available === true;
              warn(language ? "This language is unsupported." + (python ? " Choose Python to start." : "") : "No supported language is available.");
              return false;
            }
          }
        } catch {
          // Retry only this read. Never replay a room creation or submission here.
        } finally {
          window.clearTimeout(timeout);
          operation.signal.removeEventListener("abort", stop);
        }
        if (operation.signal.aborted) return false;
        if (attempt < 9) await new Promise<void>(resolve => {
          const finish = () => {
            window.clearTimeout(timer);
            operation.signal.removeEventListener("abort", finish);
            resolve();
          };
          const timer = window.setTimeout(finish, Math.min(2000 + attempt * 1500, 12000, deadline - Date.now()));
          operation.signal.addEventListener("abort", finish);
        });
      }
      if (!operation.signal.aborted) warn("The judge is still unavailable. No match was created. Try again or play MCQ.");
      return false;
    } finally {
      pending.current = null;
      setChecking(false);
    }
  }

  const status = checking ? (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/20 p-3 text-sm">
      <p role="status">Checking the coding judge. Startup can take up to 75 seconds.</p>
      <button type="button" className="min-h-11 px-3 font-semibold underline" onClick={() => pending.current?.abort()}>Cancel check</button>
    </div>
  ) : null;
  return { check, checking, status };
}
