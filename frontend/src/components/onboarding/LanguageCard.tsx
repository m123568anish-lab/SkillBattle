"use client";

import { Check } from "lucide-react";

interface Props {
  language: string;
  category?: string;
  selected: boolean;
  onClick: () => void;
}

const LANGUAGE_META: Record<string, { tag: string; color: string; desc: string }> = {
  Python: { tag: "General / AI", color: "from-blue-500/20 to-yellow-500/20", desc: "AI, DSA, Scripting, Web" },
  Java: { tag: "Enterprise", color: "from-red-500/20 to-orange-500/20", desc: "Backend, Android, System Design" },
  "C++": { tag: "Performance", color: "from-blue-600/20 to-cyan-500/20", desc: "Competitive Coding, Systems" },
  C: { tag: "Systems", color: "from-slate-500/20 to-slate-400/20", desc: "Low-level, OS, Embedded" },
  JavaScript: { tag: "Web", color: "from-yellow-500/20 to-amber-500/20", desc: "Fullstack, Node.js, Frontend" },
  TypeScript: { tag: "Fullstack", color: "from-blue-500/20 to-indigo-500/20", desc: "Type-safe Modern Web" },
  Go: { tag: "Cloud / Microservices", color: "from-cyan-500/20 to-teal-500/20", desc: "Distributed Systems, Backend" },
  Rust: { tag: "Memory-Safe", color: "from-orange-600/20 to-amber-600/20", desc: "High-performance systems" },
  "C#": { tag: "Enterprise / .NET", color: "from-purple-500/20 to-indigo-500/20", desc: "Desktop, Game Dev, Backend" },
  Kotlin: { tag: "Mobile / JVM", color: "from-violet-500/20 to-pink-500/20", desc: "Android, Modern JVM" },
  Swift: { tag: "Apple Ecosystem", color: "from-orange-500/20 to-rose-500/20", desc: "iOS, macOS Development" },
  SQL: { tag: "Databases", color: "from-emerald-500/20 to-teal-500/20", desc: "Data queries, RDBMS, Analytics" },
  PHP: { tag: "Web Backend", color: "from-indigo-500/20 to-blue-500/20", desc: "Legacy & Modern Web APIs" },
  Ruby: { tag: "Rapid Prototyping", color: "from-red-600/20 to-rose-600/20", desc: "Rails, Web Applications" },
  Dart: { tag: "Cross-Platform", color: "from-teal-500/20 to-cyan-500/20", desc: "Flutter Mobile Apps" },
  Shell: { tag: "DevOps", color: "from-slate-600/20 to-zinc-600/20", desc: "Automation & Linux Shells" },
};

export default function LanguageCard({ language, selected, onClick }: Props) {
  const meta = LANGUAGE_META[language] || {
    tag: "Language",
    color: "from-slate-700/20 to-slate-800/20",
    desc: "Coding & Problem Solving",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 active:scale-[0.98] ${
        selected
          ? "border-emerald-500/60 bg-[#0E1B28] shadow-lg shadow-emerald-950/30"
          : "border-white/[0.08] bg-[#0E1424] hover:border-white/20 hover:bg-[#121A2E]"
      }`}
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div>
          <span className="inline-block rounded-md border border-white/10 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
            {meta.tag}
          </span>
          <h3 className="mt-2 text-base font-bold text-white group-hover:text-emerald-300 transition-colors">
            {language}
          </h3>
        </div>

        <div
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border transition-all ${
            selected
              ? "border-emerald-500 bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/40"
              : "border-white/10 bg-slate-900/60 text-transparent"
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </div>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-400 line-clamp-1">
        {meta.desc}
      </p>
    </button>
  );
}
