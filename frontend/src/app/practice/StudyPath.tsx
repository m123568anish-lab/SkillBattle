"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCcw, Route, Target } from "lucide-react";
import {
  practiceService,
  type PracticeRecommendation,
} from "@/services/practice.service";
import { drills } from "./coding/companyDrills";
const tracks = Array.from(new Set(drills.map((d) => d.tags[0])));
const panel = "min-w-0 rounded-3xl border border-white/10 p-5 sm:p-6";
const eyebrow =
  "flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em]";
function dueCards(id: string) {
  try {
    const cards = JSON.parse(
      localStorage.getItem("qubira:placement:v1:" + id) || "{}",
    )?.cards;
    if (!Array.isArray(cards)) return null;
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    return cards.filter(
      (c) =>
        typeof c?.due === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(c.due) &&
        c.due <= today,
    ).length;
  } catch {
    return null;
  }
}
export default function StudyPath({
  id,
  categories,
}: {
  id: string;
  categories: string[];
}) {
  const [track, setTrack] = useState(tracks[0]);
  const [due, setDue] = useState<number | null>(null);
  const [pick, setPick] = useState<PracticeRecommendation>();
  const [message, setMessage] = useState("Finding your next challenge…");
  const [choice, setChoice] = useState("");
  const topic =
    choice ||
    categories.find((c) => c === pick?.category) ||
    categories[0] ||
    "";
  const [progress, setProgress] = useState<{
    topic: string;
    solved: number;
    total: number;
  } | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!id) return;
    let active = true;
    const refresh = () => setDue(dueCards(id));
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    practiceService
      .recommendations()
      .then((r) => {
        if (!active) return;
        const rec = r.recommendations?.[0];
        if (rec && /^\/practice\/coding\?problem=\d+$/.test(rec.href))
          setPick(rec);
        else
          setMessage(
            r.message || "Submit a coding problem to personalise your path.",
          );
      })
      .catch(() => {
        if (active)
          setMessage(
            "Recommendations are unavailable. Choose a topic to keep practising.",
          );
      });
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [id, retry]);
  useEffect(() => {
    if (!topic || !id) return;
    const ctl = new AbortController();
    const params = {
      category: topic,
      page: 1,
      page_size: 1,
      ready_only: "true",
    };
    setProgress(undefined);
    Promise.all([
      practiceService.list(params, ctl.signal),
      practiceService.list({ ...params, status: "solved" }, ctl.signal),
    ])
      .then(([all, done]) => {
        if (ctl.signal.aborted) return;
        if (
          ![all.total, done.total].every(
            (n) => Number.isInteger(n) && n >= 0,
          ) ||
          done.total > all.total
        )
          throw Error();
        setProgress({ topic, total: all.total, solved: done.total });
      })
      .catch(() => {
        if (!ctl.signal.aborted) setProgress(null);
      });
    return () => ctl.abort();
  }, [id, topic, retry]);
  const result = progress?.topic === topic ? progress : null;
  return (
    <section
      aria-label="Personal study path"
      className="grid gap-4 text-white lg:grid-cols-[1.15fr_1fr]"
    >
      <div
        className={
          panel +
          " flex flex-col bg-[radial-gradient(ellipse_at_top_right,#25414a,#101b2b_65%)]"
        }
      >
        <div className={eyebrow + " text-teal-200"}>
          <Route size={18} />
          Your study path
        </div>
        <div className="mt-6 space-y-6 border-l border-teal-200/25 ml-2 pl-6">
          <div className="relative">
            <span className="absolute -left-[31px] top-1.5 size-3 rounded-full bg-[#daff75] ring-4 ring-[#243944]" />
            <h2 className="text-xl font-bold break-words">
              {pick?.title || "Find your focus"}
            </h2>
            <p
              aria-live="polite"
              className="mt-1 text-sm leading-6 text-slate-300"
            >
              {pick?.reason || message}
            </p>
            {pick && (
              <Link
                className="inline-flex min-h-11 items-center gap-2 font-bold text-[#daff75]"
                href={pick.href}
              >
                Practise {pick.category}
                <ArrowUpRight size={16} />
              </Link>
            )}
          </div>
          <div className="relative">
            <Target
              className="absolute -left-[34px] top-0.5 bg-[#112131] text-teal-200"
              size={18}
            />
            <label className="block text-sm font-semibold">
              Topic mastery
              <select
                className="mt-2 block min-h-11 w-full rounded-xl border border-white/20 bg-[#101a29] px-3"
                value={topic}
                disabled={!topic}
                onChange={(e) => setChoice(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {result ? (
              <>
                <div className="mt-3 h-2 rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-teal-300"
                    style={{
                      width: (100 * result.solved) / (result.total || 1) + "%",
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span aria-live="polite">
                    {result.total
                      ? result.solved +
                        " of " +
                        result.total +
                        " ready problems solved"
                      : "No ready problems"}
                  </span>
                  <Link
                    href={
                      "/practice/coding?category=" + encodeURIComponent(topic)
                    }
                    className="py-3 text-teal-200"
                  >
                    Open topic →
                  </Link>
                </div>
              </>
            ) : progress === null ? (
              <button className="py-3" onClick={() => setRetry((n) => n + 1)}>
                Retry progress
              </button>
            ) : (
              <Link
                className="block py-3 text-teal-200"
                href="/practice/topics"
              >
                Explore all topics →
              </Link>
            )}
          </div>
          <Link
            className="relative block"
            href="/placement-studio?view=revision"
          >
            <RotateCcw
              className="absolute -left-[34px] top-1 bg-[#101b2b] text-violet-300"
              size={18}
            />
            <span className="font-bold">Revision queue ↗</span>
            <span className="mt-1 block text-sm text-slate-300">
              {due === null
                ? "Build your own flashcards in Placement Studio."
                : due + " due today or overdue on this device"}
            </span>
          </Link>
        </div>
      </div>
      <div className={panel + " bg-gradient-to-br from-[#252344] to-[#111728]"}>
        <div className={eyebrow + " text-violet-200"}>Company prep</div>
        <h2 className="mt-5 text-2xl font-bold">Pick a practice track</h2>
        <p className="mt-2 text-sm text-slate-300">
          Original Qubira drills · Sample runs only · No XP
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {tracks.map((t) => (
            <button
              key={t}
              aria-pressed={track === t}
              className={
                "min-h-11 rounded-full px-4 text-sm font-semibold " +
                (track === t
                  ? "bg-violet-200 text-slate-950"
                  : "bg-white/10 hover:bg-white/20")
              }
              onClick={() => setTrack(t)}
            >
              {t.replace(/ prep$/, "")}
            </button>
          ))}
        </div>
        <ol className="mt-4 divide-y divide-white/10">
          {drills
            .filter((d) => d.tags[0] === track)
            .map((d, i) => (
              <li key={d.slug}>
                <Link
                  className="group flex items-center gap-3 py-4 hover:text-violet-200"
                  href={"/practice/coding?drill=" + d.slug}
                >
                  <span className="font-mono text-sm text-violet-300">
                    0{i + 1}
                  </span>
                  <span className="flex-1 font-bold">
                    {d.title}
                    <span className="block text-xs font-normal text-slate-300 mt-1">
                      {d.difficulty} · {d.category}
                    </span>
                  </span>
                  <ArrowUpRight size={18} />
                </Link>
              </li>
            ))}
        </ol>
      </div>
    </section>
  );
}
