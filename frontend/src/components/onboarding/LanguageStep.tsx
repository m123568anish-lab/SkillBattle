"use client";

import { useMemo, useState } from "react";
import { languages } from "@/data/languages";

interface Props {
  selected: string[];
  onChange: (value: string[]) => void;
  onNext: () => void;
}

export default function LanguageStep({ selected, onChange, onNext }: Props) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return languages.filter((language) => language.toLowerCase().includes(search.trim().toLowerCase()));
  }, [search]);

  function toggle(language: string) {
    if (selected.includes(language)) {
      onChange(selected.filter((item) => item !== language));
    } else {
      onChange([...selected, language]);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-white">Programming Languages</h1>
      <label className="mt-6 block text-sm text-slate-200">
        Search languages
        <input
          type="search"
          placeholder="Try Python or Java"
          className="mt-2 block w-full rounded-xl border border-white/15 bg-[#0b1120] px-4 py-3 text-white"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {filtered.map((language) => (
          <button
            key={language}
            type="button"
            aria-pressed={selected.includes(language)}
            onClick={() => toggle(language)}
            className={
              "rounded-2xl border px-3 py-4 text-left text-sm font-semibold " +
              (selected.includes(language)
                ? "border-teal-300 bg-teal-300/10 text-teal-100"
                : "border-white/10 bg-white/5 text-slate-200 hover:border-white/40")
            }
          >
            <span aria-hidden="true" className="mb-3 flex justify-between font-mono text-lg">
              <span>{language.slice(0, 2).toUpperCase()}</span>
              <span>{selected.includes(language) ? "✓" : "+"}</span>
            </span>
            {language}
          </button>
        ))}
      </div>
      {!filtered.length && (
        <button type="button" className="text-sm text-teal-200 underline" onClick={() => setSearch("")}>
          No matches · Clear search
        </button>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
        <p role="status" className="text-sm text-slate-200">
          {selected.length ? selected.length + " selected" : "Select at least 1 language to continue"}
        </p>
        <button
          type="button"
          disabled={!selected.length}
          onClick={onNext}
          className="rounded-xl bg-[#dcfc70] px-6 py-3 font-bold text-slate-950 disabled:opacity-40"
        >
          Continue →
        </button>
      </div>
    </div>
  );
}
