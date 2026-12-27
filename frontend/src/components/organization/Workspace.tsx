import Link from "next/link";
import { useState, type ReactNode } from "react";
import "./workspace.css";

export function Workspace({
  role,
  view,
  pages,
  children,
}: {
  role: "college" | "company";
  view: string;
  pages: Record<string, { title: string; subtitle: string }>;
  children: ReactNode;
}) {
  const page = pages[view] || pages.overview;
  return (
    <header className="orgHeader">
      <div className="orgBanner">
        <div>
          {role === "college" ? "Campus placements" : "Talent acquisition"} /
          Qubira
        </div>
        <h1>{page.title}</h1>
        <p>{page.subtitle}</p>
        {children}
      </div>
      <nav aria-label="Workspace">
        {[
          "overview",
          ...Object.keys(pages).filter(
            (k) => k !== "overview" && k !== "analytics",
          ),
          "analytics",
        ].map((key) => (
          <Link
            key={key}
            aria-current={view === key ? "page" : undefined}
            href={"/" + role + "/dashboard?view=" + key}
          >
            {key}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function useExplorer<T>(
  source: T[],
  label: string,
  keywords: (item: T) => string,
  facets: Record<string, (item: T) => string | null>,
) {
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const filters = Object.entries(facets);
  const rows = source.filter(
    (item) =>
      keywords(item).toLowerCase().includes(query.trim().toLowerCase()) &&
      filters.every(
        ([key, get]) => !choices[key] || get(item) === choices[key],
      ),
  );
  const controls = (
    <div className="orgFilters">
      <input
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {filters.map(([key, get]) => (
        <select
          key={key}
          aria-label={key}
          value={choices[key] || ""}
          onChange={(e) => setChoices({ ...choices, [key]: e.target.value })}
        >
          <option value="">{key} · All</option>
          {Array.from(new Set(source.map(get)))
            .sort()
            .map((value) => value && <option key={value}>{value}</option>)}
        </select>
      ))}
      <span role="status">
        {rows.length} of {source.length}
      </span>
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setChoices({});
        }}
      >
        Reset
      </button>
    </div>
  );
  return { rows, controls };
}
