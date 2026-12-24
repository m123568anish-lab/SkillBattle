"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { drills } from "./companyDrills";

const labels = new Map([["python", "Python"], ["javascript", "JavaScript"], ["cpp", "C++"], ["java", "Java"]]);
type Entry = { id: number; title: string; language: string; href: string };

function readKeys(account: string) {
  const prefix = "skillbattle_draft_user_" + encodeURIComponent(account) + "_task_";
  const entries: Entry[] = [];
  // Inspect key names only. Source code stays in the editor's storage.
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const match = /^(-?[1-9]\d*):([a-z]+)$/.exec(key.slice(prefix.length));
    if (!match) continue;
    const id = Number(match[1]);
    const language = labels.get(match[2]);
    if (!Number.isSafeInteger(id) || !language) continue;
    const drill = id < 0 ? drills.find(item => item.id === id) : undefined;
    if (id < 0 && !drill) continue;
    const query = new URLSearchParams();
    if (drill) query.set("drill", drill.slug);
    else query.set("problem", String(id));
    query.set("draftLanguage", match[2]);
    entries.push({ id, title: drill?.title || "Problem #" + id, language, href: "/practice/coding?" + query });
  }
  return entries.sort((a, b) => b.id - a.id || a.language.localeCompare(b.language));
}

export default function DraftLinks() {
  const account = useAuthStore(s => s.isAuthenticated ? s.user?.id : null);
  return account ? <AccountDrafts key={String(account)} account={String(account)} /> : null;
}

function AccountDrafts({ account }: { account: string }) {
  const [items, setItems] = useState<Entry[]>([]);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    function refresh() {
      try { setItems(readKeys(account)); } catch { setItems([]); }
    }
    function changed(event: StorageEvent) {
      if (!event.key || event.key.startsWith("skillbattle_draft_user_")) refresh();
    }
    refresh();
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", refresh);
    };
  }, [account]);
  if (!items.length) return null;
  return (
    <section aria-label="Coding drafts" className="q-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-[var(--text-primary)]">Continue coding</h2>
        <span className="text-xs text-[var(--text-secondary)]">Saved in this browser · {items.length}</span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {(expanded ? items : items.slice(0, 3)).map(item => (
          <Link key={item.href} href={item.href} prefetch={false}
            className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-3 text-sm hover:border-[var(--accent)]">
            <span className="min-w-0 break-words font-semibold text-[var(--text-primary)]">{item.title}
              <span className="block text-xs font-normal text-[var(--text-secondary)]">{item.language}</span>
            </span>
            <span className="shrink-0 font-semibold text-[var(--accent-strong)]">Resume →</span>
          </Link>
        ))}
      </div>
      {items.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
        className="mt-2 min-h-11 text-sm font-semibold text-[var(--accent-strong)]">
        {expanded ? "Show fewer" : "Show all drafts"}
      </button>}
    </section>
  );
}
