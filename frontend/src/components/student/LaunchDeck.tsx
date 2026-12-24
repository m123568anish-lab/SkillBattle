"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Braces,
  Target,
  Users,
  Trophy,
  Layers,
  Brain,
  Bookmark,
  Map,
  RefreshCw,
} from "lucide-react";

const decks = {
  arena: [
    [
      "MCQ Practice",
      "Solo",
      "Pick a topic and race the clock.",
      "/battle/solo?mode=mcq",
      Target,
      "#ffac85",
    ],
    [
      "Start Coding Battle",
      "Solo",
      "Solve a programming challenge.",
      "/battle/solo?mode=coding",
      Braces,
      "#abafff",
    ],
    ["Multiplayer Queue", "Versus", "Find a live opponent.", "/battle/lobby", Users, "#66e4ce"],
    ["Tournaments", "Events", "Explore upcoming competitions.", "/tournament", Trophy, "#ffd878"],
  ],
  learn: [
    ["Coding Lab", "Build", "Write, run and review solutions.", "/practice/coding", Braces, "#71e5d2"],
    ["MCQ Review", "Recall", "Test your knowledge by topic.", "/practice/mcq", Brain, "#c1abff"],
    ["Topic Library", "Explore", "Study one concept at a time.", "/practice/topics", Layers, "#ffb298"],
    ["Saved problems", "Revisit", "Return to your bookmarks.", "/practice/saved", Bookmark, "#ffe18f"],
  ],
  setup: [
    ["Languages", "01", "Choose your tools.", "", Braces, "#86e6df"],
    ["Companies", "02", "Set your targets.", "", Target, "#c6adff"],
    ["Study plan", "03", "Decide your pace.", "", Map, "#ffe18f"],
  ],
} as const;

export default function LaunchDeck({ mode }: { mode: keyof typeof decks }) {
  return (
    <div
      className={
        mode === "setup" ? "grid gap-3 sm:grid-cols-3" : "grid grid-cols-2 gap-3 xl:grid-cols-4"
      }
    >
      {decks[mode].map(([title, tag, detail, url, Icon, color], index) => {
        const art = (
          <>
            <div
              className="flex items-center justify-between text-xs font-bold uppercase tracking-widest"
              style={{ color }}
            >
              {tag}
              {url && <ArrowUpRight size={17} />}
            </div>
            <div
              aria-hidden="true"
              className="relative mx-auto my-3 h-24 w-28 transition-transform duration-300 motion-safe:group-hover:-translate-y-1"
            >
              <svg viewBox="0 0 120 104" className="absolute inset-0 h-full w-full" fill="none">
                <ellipse
                  cx="60"
                  cy="64"
                  rx="56"
                  ry="24"
                  stroke={color}
                  strokeDasharray="3 5"
                  opacity=".45"
                />
                {[18, 9, 0].map((offset, i) => (
                  <g key={i} transform={"translate(0 " + offset + ")"}>
                    <path
                      d="M16 49L60 28L104 49V58L60 80L16 58Z"
                      fill="#151929"
                      stroke={color}
                      strokeOpacity=".45"
                    />
                    <path
                      d="M16 49L60 28L104 49L60 71Z"
                      fill={color}
                      fillOpacity={i === 2 ? 0.38 : 0.12}
                      stroke={color}
                    />
                  </g>
                ))}
                <path
                  d="M38 13L60 4L82 13V39L60 52L38 39Z"
                  fill={color}
                  stroke="white"
                  strokeOpacity=".6"
                />
                <path d="M12 24h10m-5-5v10M94 10h8m-4-4v8" stroke={color} strokeWidth="2" />
              </svg>
              <Icon
                className="absolute left-1/2 top-[15%] -translate-x-1/2 text-[#101724]"
                size={23}
                strokeWidth={2.4}
              />
            </div>
            <h3 className="text-base font-bold leading-tight text-white sm:text-lg">{title}</h3>
            <p className="mt-2 text-xs leading-5 text-slate-300">{detail}</p>
          </>
        );
        const props = {
          className:
            "q-illustration group block min-w-0 overflow-hidden rounded-[22px] border p-3 sm:p-5 " +
            (url ? "hover:brightness-125 focus-visible:outline focus-visible:outline-offset-4" : ""),
          style: {
            background: "radial-gradient(ellipse at 50% 32%, " + color + "29, transparent 72%), #101727",
            borderColor: color + "42",
          },
        };
        return url ? (
          <Link key={index} href={url} {...props}>
            {art}
          </Link>
        ) : (
          <div key={index} {...props}>
            {art}
          </div>
        );
      })}
    </div>
  );
}

export function JudgePanel() {
  const [attempt, setAttempt] = useState(0);
  const [info, setInfo] = useState<Record<string, { available?: boolean }> | null>(null);
  const [pending, setPending] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 8000);
    async function check() {
      try {
        const r = await fetch("/api/v1/compiler/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await r.json();
        if (active) setInfo(r.ok || r.status === 503 ? (body?.languages ?? null) : null);
      } catch {
        if (active) setInfo(null);
      } finally {
        clearTimeout(timer);
        if (active) setPending(false);
      }
    }
    void check();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  const langs = [
    ["python", "Python"],
    ["javascript", "JavaScript"],
    ["cpp", "C++"],
    ["java", "Java"],
  ];
  return (
    <section className="rounded-2xl border border-white/10 bg-[#101727] p-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Coding judge</h2>
        <button
          type="button"
          disabled={pending}
          className="inline-flex min-h-10 items-center gap-2 text-sm text-teal-200"
          onClick={() => {
            setPending(true);
            setAttempt((n) => n + 1);
          }}
        >
          <RefreshCw size={14} />
          Check again
        </button>
      </div>
      <div aria-live="polite" className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {langs.map(([key, name]) => {
          const value = info?.[key]?.available;
          return (
            <div
              key={key}
              className="flex flex-wrap justify-between gap-1 rounded-xl bg-white/5 p-3 text-xs"
            >
              <b>{name}</b>
              <span
                className={
                  pending
                    ? "text-slate-300"
                    : value === true
                      ? "text-teal-300"
                      : value === false
                        ? "text-orange-200"
                        : "text-slate-300"
                }
              >
                {pending
                  ? "Checking…"
                  : value === true
                    ? "Ready"
                    : value === false
                      ? "Offline"
                      : "Unknown"}
              </span>
            </div>
          );
        })}
      </div>
      {!pending && langs.every(([k]) => info?.[k]?.available === false) && (
        <p className="mt-3 text-sm text-slate-300">
          Grading is offline. Try a warm-up below, or keep editing in{" "}
          <Link className="underline" href="/practice/coding">
            Coding Lab
          </Link>
          .
        </p>
      )}
    </section>
  );
}
