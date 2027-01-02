"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import DraftLinks from "./coding/DraftLinks";
import dynamic from "next/dynamic";
import styles from "@/components/student/LearningHub.module.css";
import StudentChoices, { HubLinks, LearnPaths } from "@/components/student/StudentChoices";


import Link from "next/link";
import DashboardLayout from "@/components/dashboard/DashboardLayout";

import { DifficultyBadge, EmptyState, LoadingSkeleton } from "@/components/arena";
import { useAuthStore } from "@/store/authStore";
import { practiceService, type PracticeProblem } from "@/services/practice.service";
import { dashboardService } from "@/services/dashboard.service";
import {
  BookOpen,
  CheckCircle2,
  Flame,
  ArrowRight,
  TrendingUp,
  Layers,
  Sparkles,
  Play,
  RotateCcw,
  Clock,
} from "lucide-react";

const StudyPath = dynamic(() => import("./StudyPath"));
const JudgePanel = dynamic(() => import("@/components/student/LaunchDeck").then(m => m.JudgePanel));
const Warmup = dynamic(() => import("@/components/student/Warmup"));

function PracticeHomeContent() {
  const user = useAuthStore((state) => state.user);
  const [showPlan, setShowPlan] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);

  const [pending, setPending] = useState(["progress", "attempts", "catalogue", "streak"]);
  const [stats, setStats] = useState({
    solved: 0,
    attempted: 0,
    accuracy: null as number | null,
    streak: 0,
  });
  const [activeProblems, setActiveProblems] = useState<PracticeProblem[]>([]);
  const [availableProblems, setAvailableProblems] = useState<PracticeProblem[]>([]);
  const [availableProblemTotal, setAvailableProblemTotal] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);

  // Time-based greeting
  const [topicQuery, setTopicQuery] = useState("");
  const [retry, setRetry] = useState(0);
  const [missing, setMissing] = useState<string[]>([]);
  const load = useCallback(async <T,>(signal: AbortSignal, key: string, request: Promise<T>, apply: (value: T) => void) => {
    try {
      const value = await request;
      if (!signal.aborted) apply(value);
    } catch {
      if (!signal.aborted) setMissing(keys => [...keys, key]);
    } finally {
      if (!signal.aborted) setPending(keys => keys.filter(k => k !== key));
    }
  }, []);

  useEffect(() => setHasHydrated(true), []);
  useEffect(() => {
    const controller = new AbortController();
    setMissing([]);
    setPending(["progress", "attempts", "catalogue", "streak"]);
    setActiveProblems([]);
    setAvailableProblems([]);
    setCategories([]);
    void load(controller.signal, "attempts", practiceService.list({ page: 1, page_size: 3, status: "attempted" }, controller.signal), list => {
      setActiveProblems(list.items);
    });
    void load(controller.signal, "catalogue", practiceService.list({ page: 1, page_size: 4, status: "unsolved", ready_only: "true" }, controller.signal), list => {
      setAvailableProblems(list.items);
      setAvailableProblemTotal(list.available_total);
      setCategories([...new Set<string>(list.categories ?? [])]);
    });
    return () => controller.abort();
  }, [load, retry, user?.id]);

  // Expanding the plan should never restart the two problem-list requests.
  useEffect(() => {
    if (!showPlan || !user?.id) return;
    const controller = new AbortController();
    void load(controller.signal, "progress", practiceService.summary(), metrics => {
      setStats(prev => ({ ...prev, solved: metrics.solved, attempted: metrics.attempted, accuracy: metrics.accuracy }));
    });
    void load(controller.signal, "streak", dashboardService.getDashboard(), dashboard => {
      setStats(prev => ({ ...prev, streak: dashboard.stats.streak }));
    });
    return () => controller.abort();
  }, [load, showPlan, retry, user?.id]);
  const loadError = missing.length ? "Could not load " + missing.join(", ") + "." : "";
  const metricValue = (value: string | number, key = "progress") =>
    pending.includes(key) || missing.includes(key) ? "—" : value;
  const next =
    activeProblems.find((p) => p.can_solve && p.title) ??
    (pending.includes("attempts") ? undefined : availableProblems.find((p) => p.can_solve && p.title));
  const name = hasHydrated && user?.full_name?.trim().split(/\s+/)[0];
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6 pb-12">
        <StudentChoices>
          {!next && (pending.includes("attempts") || pending.includes("catalogue")) &&
            <div role="status" className={styles.loading}>Finding your next problem…</div>}
          {next && <Link className={styles.resume} href={"/practice/coding?problem=" + encodeURIComponent(next.id)}>
            <span><small>{name ? name + " · " : ""}{activeProblems.includes(next) ? "Continue coding" : "Suggested problem"}</small>
              <strong>{next.title}</strong></span>
            <b>{activeProblems.includes(next) ? "Resume problem" : "Try this problem"} <ArrowRight size={16}/></b>
          </Link>}
        </StudentChoices>
        <nav aria-label="Placement question bank" className="grid gap-2 sm:grid-cols-3">
          {([["Coding","Coding · 250"],["MCQ","CS MCQs · 450"],["Aptitude","Aptitude & reasoning · 750"]] as const).map(([track,label]) => (
            <Link key={track} prefetch={false} className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] px-4 py-3 text-sm font-semibold hover:border-[var(--accent)]" href={"/battle/round?track="+track}>{label} →</Link>
          ))}
        </nav>
        <DraftLinks />
        <HubLinks />
        <LearnPaths />
        {loadError && (
          <div role="alert" className="text-sm text-amber-200">
            {loadError}{" "}
            <button className="underline" onClick={() => setRetry((v) => v + 1)}>
              Retry
            </button>
          </div>
        )}
        <details onToggle={event => { if (event.currentTarget.open) setShowPlan(true); }} className={styles.drawer}>
        <summary className="cursor-pointer py-1 font-semibold">Study plan, progress and recommendations</summary>
        {showPlan && <>
        <StudyPath key={String(user?.id)} id={String(user?.id ?? "")} categories={categories} />
        <section
          aria-label="Practice progress"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 md:grid-cols-4"
        >
          {(
            [
              [Flame, "Learning Streak", metricValue(stats.streak + " days", "streak"), "#ffc18a"],
              [CheckCircle2, "Problems Solved", metricValue(stats.solved), "#6de9d1"],
              [
                TrendingUp,
                "Accuracy",
                metricValue(stats.accuracy == null ? "N/A" : Math.round(stats.accuracy) + "%"),
                "#b8b1ff",
              ],
              [
                BookOpen,
                "Available Problems",
                metricValue(availableProblemTotal, "catalogue"),
                "#f5df98",
              ],
            ] as const
          ).map(([Icon, label, value, color]) => (
            <div key={label} className="bg-[#101727] p-4 sm:p-6">
              <Icon size={20} style={{ color }} />
              <p className="mt-3 text-2xl font-bold tabular-nums text-white">{value}</p>
              <p className="mt-1 text-xs text-slate-300">{label}</p>
              {label === "Problems Solved" && (
                <p className="text-xs text-slate-400">{metricValue(stats.attempted)} attempted</p>
              )}
            </div>
          ))}
        </section>

        <JudgePanel />
        <Warmup />
        {/* Continue Learning Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <RotateCcw className="h-4 w-4 text-[var(--accent-strong)]" />
                <span>Unfinished Problems</span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Problems with a saved attempt and no accepted solution.
              </p>
            </div>
            <Link
              href="/practice/topics"
              className="flex items-center gap-1 text-xs font-semibold text-[var(--accent-strong)] hover:text-[var(--text-primary)]"
            >
              <span>View All Topics</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pending.includes("attempts") ? (
            <LoadingSkeleton count={3} />
          ) : !missing.includes("attempts") && activeProblems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeProblems.map((prob) => (
                <div
                  key={prob.id}
                  className="flex flex-col justify-between space-y-4 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--accent)]/30 hover:bg-[var(--surface-elevated)]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-400">
                        {prob.category || "Uncategorized"}
                      </span>
                      <DifficultyBadge difficulty={prob.difficulty || "Unknown"} size="sm" />
                    </div>
                    <h4
                      className={`font-bold text-base line-clamp-1 ${prob.title ? "text-white" : "text-amber-200"}`}
                    >
                      {prob.title ?? "Metadata repair required"}
                    </h4>
                    {!prob.can_solve && (
                      <p className="text-[11px] text-amber-300">
                        This saved problem is unavailable until its metadata is repaired.
                      </p>
                    )}
                    <p className="text-xs text-slate-400 line-clamp-2">
                      {prob.tags.length > 0
                        ? `Tags: ${prob.tags.join(", ")}`
                        : "No problem tags provided."}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Saved attempt</span>
                    </div>
                    <Link
                      href={`/practice/coding?problem=${prob.id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-strong)]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>{prob.can_solve ? "Continue" : "Review metadata"}</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : !missing.includes("attempts") ? (
            <EmptyState
              title="No unfinished problems"
              description="No attempted problems are currently waiting for an accepted solution."
              actionLabel="Explore Topics"
              actionHref="/practice/topics"
            />
          ) : null}
        </div>

        {/* Explore Categories */}
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--accent-strong)]" />
              <span>Explore Categories</span>
            </h3>
            <p className="text-xs text-slate-400">Systematic learning modules organized by domain.</p>
          </div>

          {missing.includes("catalogue") ? (
            <p role="status" className="text-sm text-[var(--text-muted)]">
              Catalog categories are unavailable right now.
            </p>
          ) : pending.includes("catalogue") && categories.length === 0 ? (
            <LoadingSkeleton count={4} />
          ) : categories.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                aria-label="Filter categories"
                placeholder="Search topics…"
                className="mb-2 w-full rounded-xl border border-white/15 bg-[#101727] px-4 py-3 text-white"
              />
              {!categories.some((category) =>
                category.toLowerCase().includes(topicQuery.trim().toLowerCase()),
              ) && (
                <button
                  type="button"
                  onClick={() => setTopicQuery("")}
                  className="text-sm text-teal-200"
                >
                  No topics found · Clear search
                </button>
              )}
              {categories
                .filter((category) => category.toLowerCase().includes(topicQuery.trim().toLowerCase()))
                .map((category) => (
                  <Link
                    key={category}
                    href={`/practice/coding?category=${encodeURIComponent(category)}`}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
                  >
                    <Layers className="h-4 w-4 text-[var(--accent-strong)]" aria-hidden="true" />
                    {category}
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </Link>
                ))}
            </div>
          ) : (
            <EmptyState
              title="No categories available"
              description="Categories will appear when the problem catalog has active problems."
              actionLabel="Browse all problems"
              actionHref="/practice/coding"
            />
          )}
        </div>

        {/* Recommended for You */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <span>More Problems</span>
              </h3>
              <p className="text-xs text-slate-400">Unsolved problems available in the catalog.</p>
            </div>
            <Link
              href="/practice/coding"
              className="flex items-center gap-1 text-xs font-semibold text-[var(--accent-strong)] hover:text-[var(--text-primary)]"
            >
              <span>Start Assessment Session</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missing.includes("catalogue") ? (
              <div role="alert" className="col-span-2 text-center py-6 text-rose-300 text-xs">
                Available problems could not be loaded.
              </div>
            ) : availableProblems.length > 0 ? (
              availableProblems.map((prob) => (
                <div
                  key={prob.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 transition-colors hover:border-[var(--accent)]/30 hover:bg-[var(--surface-elevated)]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-400">
                        {prob.category || "Uncategorized"}
                      </span>
                      <DifficultyBadge difficulty={prob.difficulty || "Unknown"} size="sm" />
                    </div>
                    <h4 className="font-bold text-white text-sm sm:text-base line-clamp-1">
                      {prob.title ?? "Metadata repair required"}
                    </h4>
                  </div>

                  <Link
                    href={`/practice/coding?problem=${prob.id}`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--accent-strong)]"
                  >
                    <span>Solve</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))
            ) : (
              <div className="col-span-2 text-center py-6 text-slate-400 text-xs">
                {pending.includes("catalogue") ? "Loading available problems…" : "No unsolved active problems are available."}
              </div>
            )}
          </div>
        </div>
        </>}
        </details>
      </div>
    </DashboardLayout>
  );
}

export default function PracticeHomePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading Practice Arena...</div>}>
      <PracticeHomeContent />
    </Suspense>
  );
}
