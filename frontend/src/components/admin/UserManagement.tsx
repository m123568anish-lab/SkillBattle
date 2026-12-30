"use client";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  Search,
  RefreshCw,
  Swords,
  ListChecks,
  Code2,
  BookOpen,
  ClipboardCheck,
  Mic,
  Flag,
  Zap,
  Target,
  Layers,
} from "lucide-react";
import { adminService, AdminUser } from "@/services/admin.service";
import api from "@/services/api";
import styles from "./Monitor.module.css";

type Account = AdminUser & { last_login?: string; login_count?: number };
type Entry = {
  id: string;
  title: string;
  at: string | null;
  status: string | number;
} & Record<string, string | number | null>;
const categories = [
  ["Matches", Swords, "Joined"],
  ["Tasks", ListChecks, "Completed"],
  ["Coding", Code2, "Submitted"],
  ["Practice", BookOpen, "Updated"],
  ["Assessments", ClipboardCheck, "Started"],
  ["Interviews", Mic, "Started"],
  ["Quests", Flag, "Updated"],
  ["XP", Zap, "Recorded"],
  ["Rounds", Target, "Synced"],
  ["Campaigns", Layers, "Updated"],
  ["Compiler", Code2, "Submitted"],
  ["College", ClipboardCheck, "Submitted"],
] as const;
const roles = [
  "student",
  "user",
  "mentor",
  "admin",
  "college_admin",
  "company_admin",
  "placement_officer",
  "faculty",
  "trainer",
  "recruiter",
  "hiring_manager",
];
const label = (v: string) => v.replaceAll("_", " ");
const date = (v?: string) =>
  v
    ? new Date(
        /T.*\d$/.test(v) && !/[+-]\d\d:\d\d$/.test(v) ? v + "Z" : v,
      ).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "Not recorded";

function useRecords<T>(url: string, revision: number) {
  const [result, set] = useState<{ key: string; data?: T }>();
  const key = url + "#" + revision;
  useEffect(() => {
    const c = new AbortController();
    api
      .get<T>(url, { signal: c.signal })
      .then(({ data }) => {
        if (!c.signal.aborted) set({ key, data });
      })
      .catch(() => {
        if (!c.signal.aborted) set({ key });
      });
    return () => c.abort();
  }, [key, url]);
  return result?.key === key ? result : undefined;
}

function Pages({
  offset,
  size,
  more,
  go,
}: {
  offset: number;
  size: number;
  more: boolean;
  go: (n: number) => void;
}) {
  if (!offset && !more) return null;
  return (
    <footer>
      <button disabled={!offset} onClick={() => go(offset - size)}>
        Previous
      </button>
      Page {offset / size + 1}
      <button disabled={!more} onClick={() => go(offset + size)}>
        Next
      </button>
    </footer>
  );
}

function History({
  account,
  refresh,
}: {
  account: Account;
  refresh: () => void;
}) {
  const [index, choose] = useState(0);
  const [offset, go] = useState(0);
  const [rev, reload] = useState(0);
  const [busy, lock] = useState(false);
  const [error, fail] = useState(false);
  const [name, , when] = categories[index];
  const result = useRecords<{ items: Entry[]; more: boolean }>(
    "/admin/activity/" +
      encodeURIComponent(account.id) +
      "/" +
      name.toLowerCase() +
      "?offset=" +
      offset,
    rev,
  );
  async function change(patch: Partial<Account>, action: string) {
    if (!confirm(action + " for " + account.email + "?")) return;
    lock(true);
    fail(false);
    try {
      await adminService.updateUser(account.id, patch);
      refresh();
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }
  return (
    <section className={styles.panel} aria-label="Account activity">
      <header>
        <div>
          <small>ACTIVITY RECORD</small>
          <h3>{account.full_name}</h3>@{account.username} ·{" "}
          {label(account.role)}
        </div>
        <button aria-label="Refresh history" onClick={() => reload(rev + 1)}>
          <RefreshCw size={16} />
        </button>
      </header>
      <div className={styles.stats}>
        <div>
          Last login<strong>{date(account.last_login)}</strong>
        </div>
        <div>
          Logins<strong>{account.login_count ?? "—"}</strong>
        </div>
        <div>
          Access<strong>{account.is_active ? "Enabled" : "Disabled"}</strong>
        </div>
      </div>
      <details>
        <summary>Account settings</summary>
        <p>
          {account.email} · Joined {date(account.created_at)}
        </p>
        <select
          aria-label="Change role"
          disabled={busy || account.is_superuser}
          value={account.role}
          onChange={(e) =>
            change(
              { role: e.target.value },
              "Change role to " + label(e.target.value),
            )
          }
        >
          {Array.from(new Set([account.role, ...roles])).map((r) => (
            <option value={r} key={r}>
              {label(r)}
            </option>
          ))}
        </select>{" "}
        <button
          disabled={busy || account.is_superuser}
          onClick={() =>
            change(
              { is_active: !account.is_active },
              account.is_active ? "Disable access" : "Enable access",
            )
          }
        >
          {account.is_active ? "Disable" : "Enable"}
        </button>
        {error && <p role="alert">Account change failed.</p>}
      </details>
      <div className={styles.tabs}>
        {categories.map(([text, Icon], i) => (
          <button
            key={text}
            aria-pressed={index === i}
            onClick={() => {
              choose(i);
              go(0);
            }}
          >
            <Icon size={16} />
            {text}
          </button>
        ))}
      </div>
      {index === 1 && <p>Pending roadmap tasks first, then completed tasks.</p>}
      {!result ? (
        <p role="status">Loading {name}…</p>
      ) : !result.data ? (
        <p role="alert">
          History unavailable.{" "}
          <button onClick={() => reload(rev + 1)}>Retry</button>
        </p>
      ) : (
        <>
          {!result.data.items.length && (
            <p>No {name.toLowerCase()} recorded for this account.</p>
          )}
          {result.data.items.map(({ id, title, status, at, ...metrics }) => (
            <article key={id}>
              <header>
                <strong>{title || name}</strong>
                <b>
                  {status}
                  {name === "XP" ? " XP" : ""}
                </b>
              </header>
              {at && (
                <time>
                  {when} {date(at)}
                </time>
              )}
              <div className={styles.metrics}>
                {Object.entries(metrics).map(
                  ([k, v]) =>
                    v != null && (
                      <span key={k}>
                        {label(k)}{" "}
                        <strong>
                          {k.endsWith("_at") ? date(String(v)) : v}
                        </strong>
                      </span>
                    ),
                )}
              </div>
            </article>
          ))}
          <Pages offset={offset} size={12} more={result.data.more} go={go} />
        </>
      )}
    </section>
  );
}

export default function UserManagement() {
  const [input, type] = useState("");
  const [query, search] = useState("");
  const [role, filter] = useState("");
  const [enabled, status] = useState("");
  const [offset, page] = useState(0);
  const [id, select] = useState("");
  const [rev, reload] = useState(0);
  function go(n: number) {
    page(n);
    select("");
  }
  useEffect(() => {
    if (input.trim() === query) return;
    const timer = setTimeout(() => {
      search(input.trim());
      page(0);
      select("");
    }, 300);
    return () => clearTimeout(timer);
  }, [input, query]);
  const params = new URLSearchParams({
    q: query,
    role,
    offset: String(offset),
  });
  if (enabled) params.set("enabled", enabled);
  const result = useRecords<{ users: Account[]; total: number }>(
    "/admin/activity?" + params,
    rev,
  );
  const data = result?.data;
  const user = data?.users.find((u) => u.id === id);
  return (
    <div className={styles.root}>
      <div className={styles.filters}>
        <label>
          <Search size={18} />
          <input
            aria-label="Find users"
            placeholder="Name, @username, email or ID"
            maxLength={100}
            value={input}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="">All roles</option>
          {roles.map((r) => (
            <option value={r} key={r}>
              {label(r)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by access"
          value={enabled}
          onChange={(e) => {
            status(e.target.value);
            go(0);
          }}
        >
          <option value="">All accounts</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
        <button aria-label="Refresh accounts" onClick={() => reload(rev + 1)}>
          <RefreshCw size={17} />
        </button>
      </div>
      {!result ? (
        <p role="status">Finding accounts…</p>
      ) : !data ? (
        <p role="alert">
          Could not load accounts.{" "}
          <button onClick={() => reload(rev + 1)}>Retry</button>
        </p>
      ) : (
        <div className={styles.grid}>
          <section className={styles.panel + " " + (user ? styles.hide : "")}>
            <header>
              <h3>Directory</h3>
              <b>{data.total.toLocaleString()} accounts</b>
            </header>
            {!data.users.length && (
              <p>No accounts found. Try a different filter.</p>
            )}
            <div className={styles.list}>
              {data.users.map((u) => (
                <button
                  key={u.id}
                  aria-pressed={u.id === id}
                  onClick={() => {
                    select(u.id);
                    if (innerWidth < 900)
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLElement>("." + styles.back)
                          ?.focus(),
                      );
                  }}
                >
                  <i>{(u.full_name || u.username || "?")[0].toUpperCase()}</i>
                  <span>
                    <strong>{u.full_name}</strong>@{u.username} ·{" "}
                    {label(u.role)}
                    {!u.is_active ? " · Disabled" : ""}
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
            <Pages
              offset={offset}
              size={20}
              more={offset + 20 < data.total}
              go={go}
            />
          </section>
          {user ? (
            <div>
              <button className={styles.back} onClick={() => select("")}>
                ← Directory
              </button>
              <History
                key={user.id}
                account={user}
                refresh={() => reload(rev + 1)}
              />
            </div>
          ) : (
            <div className={styles.empty}>
              <ListChecks size={32} />
              <h3>Select an account</h3>Review match scores, task progress and
              submissions.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
