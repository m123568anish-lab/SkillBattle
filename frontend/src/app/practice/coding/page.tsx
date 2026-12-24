"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import DraftLinks from "./DraftLinks";
import { drills } from "./companyDrills";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { practiceService, type PracticeProblem } from "@/services/practice.service";
import { Breadcrumbs, PracticeNav } from "@/components/arena";
import {
  CheckCircle2,
  Play,
  Search,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Layers,
  Swords,
  ArrowUpRight,
} from "lucide-react";

// Loading the catalogue should not load the editor and its dependencies.
const CodingWorkspace = dynamic(() => import("./CodingWorkspace"), {
  loading: () => <LoadingWorkspace />,
});
const PAGE_SIZE = 20;

function LoadingWorkspace() {
  return (
    <div
      role="status"
      className="flex min-h-dvh items-center justify-center bg-[#070A0F] text-sm text-slate-300"
    >
      Loading coding workspace…
    </div>
  );
}

function positiveId(value: string | null) {
  const n = Number(value);
  return value && /^\d+$/.test(value) && Number.isSafeInteger(n) && n > 0 ? n : null;
}

function catalogPath(values: URLSearchParams) {
  const search = values.toString();
  return "/practice/coding" + (search ? "?" + search : "");
}

type CatalogState = {
  includeIncomplete: boolean;
  query: string;
  difficulty: string;
  category: string;
  topic: string;
  sortBy: "problem_id" | "difficulty";
  status: "all" | "solved" | "unsolved";
  page: number;
};

function catalogStateFromParams(params: URLSearchParams): CatalogState {
  const status = params.get("status");
  return {
    includeIncomplete: params.get("incomplete") === "1",
    query: params.get("q") ?? "",
    difficulty: params.get("difficulty") ?? "",
    category: params.get("category") ?? "",
    topic: params.get("topic") ?? "",
    sortBy: params.get("sort_by") === "difficulty" ? "difficulty" : "problem_id",
    status: status === "solved" || status === "unsolved" ? status : "all",
    page: positiveId(params.get("page")) ?? 1,
  };
}

function paramsForCatalogState(current: URLSearchParams, state: CatalogState) {
  const next = new URLSearchParams(current);
  next.delete("problem");
  const values: Record<string, string> = {
    incomplete: state.includeIncomplete ? "1" : "",
    q: state.query,
    difficulty: state.difficulty,
    category: state.category,
    topic: state.topic,
    sort_by: state.sortBy === "problem_id" ? "" : state.sortBy,
    status: state.status === "all" ? "" : state.status,
    page: state.page === 1 ? "" : String(state.page),
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

function replaceCatalogUrl(state: Partial<CatalogState>) {
  const current = new URLSearchParams(window.location.search);
  const next = paramsForCatalogState(current, { ...catalogStateFromParams(current), ...state });
  window.history.replaceState(null, "", catalogPath(next));
}

function CodingPracticeInner() {
  const params = useSearchParams();
  const router = useRouter();
  const openedFromCatalog = useRef(false);
  const returnTarget = useRef<string | null>(null);
  const raw = params.get("problem");
  const requested = raw === null ? (drills.find(d => d.slug === params.get("drill"))?.id ?? null) : positiveId(raw);

  const closeProblem = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("problem");
    next.delete("drill");
    next.delete("draftLanguage");
    if (openedFromCatalog.current) {
      openedFromCatalog.current = false;
      router.back();
      return;
    }
    router.replace(catalogPath(next));
  };

  if (requested !== null) {
    return <CodingWorkspace key={requested} id={requested} onBack={closeProblem} />;
  }
  return (
    <Catalog
      invalidId={raw !== null}
      returnTarget={returnTarget}
      onProblemOpened={(target) => {
        returnTarget.current = target;
        openedFromCatalog.current = true;
      }}
    />
  );
}

function practicePick(items: PracticeProblem[]) {
  const rank = (item: PracticeProblem) => {
    const level = ["easy", "medium", "hard"].indexOf((item.difficulty || "").toLowerCase());
    return (item.status === "attempted" ? 0 : 4) + (level < 0 ? 3 : level);
  };
  return items.reduce<PracticeProblem | null>((best, item) => {
    if (!item.can_solve || !item.title || item.status === "solved" || item.metadata_status === "needs_repair") {
      return best;
    }
    return !best || rank(item) < rank(best) ? item : best;
  }, null);
}

function Catalog({
  invalidId,
  onProblemOpened,
  returnTarget,
}: {
  invalidId: boolean;
  onProblemOpened: (target: string) => void;
  returnTarget: { current: string | null };
}) {
  const params = useSearchParams();
  const router = useRouter();
  const [items, setItems] = useState<PracticeProblem[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [availableTotal, setAvailableTotal] = useState<number | null>(null);
  const [needsRepairTotal, setNeedsRepairTotal] = useState(0);
  const [summary, setSummary] = useState<{
    solved: number;
    attempted: number;
    accuracy: number | null;
  }>({
    solved: 0,
    attempted: 0,
    accuracy: null,
  });

  const [initialState] = useState(() => catalogStateFromParams(new URLSearchParams(params.toString())));
  const [includeIncomplete, setIncludeIncomplete] = useState(initialState.includeIncomplete);
  const [query, setQuery] = useState(initialState.query);
  const previousQuery = useRef(initialState.query);
  const [difficulty, setDifficulty] = useState(initialState.difficulty);
  const [category, setCategory] = useState(initialState.category);
  const [topic, setTopic] = useState(initialState.topic);
  const [sortBy, setSortBy] = useState(initialState.sortBy);
  const [status, setStatus] = useState(initialState.status);
  const [page, setPage] = useState(initialState.page);
  const [loadingList, setLoadingList] = useState(true);

  const [catalogRevision, setCatalogRevision] = useState(0);
  const [summaryRevision, setSummaryRevision] = useState(0);
  const [catalogError, setCatalogError] = useState("");
  const [summaryError, setSummaryError] = useState(false);
  const [summaryLoaded, setSummaryLoaded] = useState(false);

  const hasFilters = Boolean(
    includeIncomplete || query || difficulty || category || topic || status !== "all" || sortBy !== "problem_id",
  );

  useEffect(() => {
    const restoreFromHistory = () => {
      const state = catalogStateFromParams(new URLSearchParams(window.location.search));
      setIncludeIncomplete(state.includeIncomplete);
      setQuery(state.query);
      setDifficulty(state.difficulty);
      setCategory(state.category);
      setTopic(state.topic);
      setSortBy(state.sortBy);
      setStatus(state.status);
      setPage(state.page);
    };
    window.addEventListener("popstate", restoreFromHistory);
    return () => window.removeEventListener("popstate", restoreFromHistory);
  }, []);

  const clearFilters = () => {
    setIncludeIncomplete(false);
    setQuery("");
    setDifficulty("");
    setCategory("");
    setTopic("");
    setStatus("all");
    setSortBy("problem_id");
    setPage(1);
    replaceCatalogUrl({
      includeIncomplete: false,
      query: "",
      difficulty: "",
      category: "",
      topic: "",
      sortBy: "problem_id",
      status: "all",
      page: 1,
    });
  };

  // Wait for the refreshed list before restoring the keyboard and scroll position.
  useEffect(() => {
    if (loadingList || catalogError || !returnTarget.current) return;
    const target = returnTarget.current;
    const frame = window.requestAnimationFrame(() => {
      returnTarget.current = null;
      // A student may already be typing or navigating while the list loads.
      if (document.activeElement !== document.body) return;
      const button = document.getElementById(target);
      const destination = button ?? document.getElementById("coding-catalog-heading");
      destination?.focus({ preventScroll: true });
      destination?.scrollIntoView({ block: "center", behavior: "instant" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadingList, catalogError, returnTarget]);

  const openProblem = (id: number, target: string) => {
    const state = {
      includeIncomplete,
      query,
      difficulty,
      category,
      topic,
      sortBy,
      status,
      page,
    };
    const listParams = paramsForCatalogState(new URLSearchParams(window.location.search), state);
    window.history.replaceState(null, "", catalogPath(listParams));
    listParams.set("problem", String(id));
    onProblemOpened(target);
    router.push(catalogPath(listParams));
  };

  useEffect(() => {
    const controller = new AbortController();
    let pageCorrectionPending = false;
    // Only debounce typing. Initial visits, filters and pagination should start immediately.
    const typing = query !== previousQuery.current && query.length > 0;
    previousQuery.current = query;
    const timer = window.setTimeout(() => {
      setLoadingList(true);
      setCatalogError("");
      void practiceService
        .list(
          {
            ready_only: includeIncomplete ? undefined : "true",
            q: query || undefined,
            difficulty: difficulty || undefined,
            category: category || undefined,
            topic: topic || undefined,
            sort_by: sortBy,
            status,
            page,
            page_size: PAGE_SIZE,
          },
          controller.signal,
        )
        .then((catalog) => {
          if (controller.signal.aborted) return;
          if (
            !Array.isArray(catalog?.items) ||
            !Number.isFinite(catalog.total) ||
            !Number.isFinite(catalog.available_total) ||
            !Number.isFinite(catalog.needs_repair_total) ||
            !Array.isArray(catalog.categories) ||
            !Array.isArray(catalog.topics)
          )
            throw new Error("Invalid catalogue");
          const last = Math.max(1, Math.ceil(catalog.total / PAGE_SIZE));
          if (page > last) {
            pageCorrectionPending = true;
            setPage(last);
            setItems([]);
            setTotal(catalog.total);
            setAvailableTotal(catalog.available_total);
            setNeedsRepairTotal(catalog.needs_repair_total);
            setCategories(catalog.categories);
            setTopics(catalog.topics);
            replaceCatalogUrl({ page: last });
            return;
          }
          setItems(catalog.items);
          setTotal(catalog.total);
          setCategories(catalog.categories);
          setTopics(catalog.topics);
          setAvailableTotal(catalog.available_total);
          setNeedsRepairTotal(catalog.needs_repair_total);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setCatalogError("Practice catalogue could not be loaded. Please retry.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && !pageCorrectionPending) setLoadingList(false);
        });
    }, typing ? 200 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [includeIncomplete, query, difficulty, category, topic, sortBy, status, page, catalogRevision]);

  useEffect(() => {
    let active = true;
    setSummaryLoaded(false);
    setSummaryError(false);
    void practiceService
      .summary()
      .then((stats) => {
        if (
          !Number.isFinite(stats?.solved) ||
          !Number.isFinite(stats?.attempted) ||
          !(stats?.accuracy === null || Number.isFinite(stats?.accuracy))
        )
          throw new Error("Invalid practice summary");
        if (active) {
          setSummary(stats);
          setSummaryLoaded(true);
          setSummaryError(false);
        }
      })
      .catch(() => {
        if (active) setSummaryError(true);
      });
    return () => {
      active = false;
    };
  }, [summaryRevision]);

  const completionPercent =
    summaryLoaded && !summaryError && !loadingList && !catalogError && availableTotal !== null && availableTotal > 0
      ? Math.min(100, Math.round((summary.solved / availableTotal) * 100))
      : null;
  const pick = loadingList || catalogError ? null : practicePick(items);
  // CATALOG BROWSER VIEW
  return (
    <DashboardLayout>
      <main className="min-h-screen pb-10 space-y-6 max-w-7xl mx-auto">
        <Breadcrumbs
          items={[
            { label: "Practice Hub", href: "/practice" },
            { label: "Coding Practice", href: "/practice/coding", active: true },
          ]}
        />

        <PracticeNav />
        <DraftLinks />
        {invalidId && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
          >
            This problem link is invalid. Pick a problem below.
            <button
              type="button"
              onClick={() => {
                const url = new URLSearchParams(params.toString());
                url.delete("problem");
                router.replace(catalogPath(url));
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="q-panel p-4 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-400">
                Problem library
              </p>
              <h1 id="coding-catalog-heading" tabIndex={-1} className="mt-2 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Coding Practice
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Find a problem, run the examples, and submit your solution.
              </p>
              <nav
                aria-label="Related pages"
                className="mt-5 flex flex-wrap items-center gap-3 text-sm font-semibold [&>a]:min-h-11 [&>a]:rounded-xl [&>a]:border [&>a]:border-[var(--line-action)] [&>a]:px-3"
              >
                <Link
                  className="inline-flex items-center gap-1.5 text-lime-300 hover:underline"
                  href="/battle/solo/coding"
                  prefetch={false}
                >
                  <Swords className="h-4 w-4" />
                  Solo coding battle
                </Link>
                <Link
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                  href="/battle"
                  prefetch={false}
                >
                  Battle arena <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                  href="/dashboard"
                  prefetch={false}
                >
                  Dashboard <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </nav>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 sm:min-w-[390px]">
              <div className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-2 sm:p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Available</p>
                <p className="mt-1 text-xl font-bold text-white">
                  {loadingList || catalogError || availableTotal === null ? "—" : availableTotal}
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-2 sm:p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Solved</p>
                <p className="mt-1 text-xl font-bold text-lime-300">                {summaryLoaded && !summaryError ? summary.solved : "—"}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-2 sm:p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Completion</p>
                <p className="mt-1 text-xl font-bold text-white">
                  {completionPercent === null ? "—" : `${completionPercent}%`}
                </p>
                {completionPercent !== null && (
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-lime-400"
                      style={{ width: `${completionPercent}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <details className="rounded-2xl border border-sky-300/25 bg-gradient-to-br from-[#14233f] to-[#102629] px-5 py-4 text-white">
          <summary className="cursor-pointer text-base font-semibold">
            Company practice · 9 coding drills
            <span className="mt-1 block text-sm font-normal text-sky-100">TCS, Amazon and Infosys preparation · Easy to Hard</span>
          </summary>
          <p className="my-4 text-sm text-slate-300">Original exercises for interview practice. No employer affiliation or past-paper claims. Each includes four public examples and a hint. No XP or graded submissions.</p>
          <div className="grid gap-4 lg:grid-cols-3">
            {["TCS","Amazon","Infosys"].map(company => (
              <section key={company} className="rounded-xl border border-white/10 bg-black/15 p-3">
                <h2 className="mb-2 px-2 font-bold">{company} prep</h2>
                {drills.filter(d => d.tags[0] === company+" prep").map(d => {
                  const query = new URLSearchParams(params.toString());
                  query.delete("problem");
                  query.set("drill",d.slug);
                  return <Link key={d.id} href={catalogPath(query)} prefetch={false}
                    className="flex min-h-12 items-center justify-between gap-2 rounded-lg px-2 text-sm hover:bg-white/10 focus-visible:ring-2">
                    <span>{d.title}</span><span className={d.difficulty === "Easy" ? "text-emerald-300" : d.difficulty === "Medium" ? "text-amber-200" : "text-rose-300"}>{d.difficulty}</span>
                  </Link>;
                })}
              </section>
            ))}
          </div>
        </details>

        {/* Filters */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0D10] p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative w-full lg:flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search coding problems"
                value={query}
                onChange={(e) => {
                const value = e.target.value;
                setQuery(value);
                  setPage(1);
                replaceCatalogUrl({ query: value, page: 1 });
                }}
                placeholder="Search problem titles, categories, or topics"
                className="w-full rounded-lg border border-white/10 bg-[#070809] pl-9 pr-3 py-2.5 text-sm text-slate-200 outline-none focus:border-lime-400/60 placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-3/5">
              <select
                aria-label="Difficulty"
                value={difficulty}
                onChange={(e) => {
                  const value = e.target.value;
                  setDifficulty(value);
                  setPage(1);
                  replaceCatalogUrl({ difficulty: value, page: 1 });
                }}
                className="min-w-0 rounded-lg border border-white/10 bg-[#070809] px-3 py-2.5 text-xs font-semibold text-slate-300 outline-none hover:border-lime-400/50"
              >
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>

              <select
                aria-label="Category"
                value={category}
                onChange={(e) => {
                  const value = e.target.value;
                  setCategory(value);
                  setPage(1);
                  replaceCatalogUrl({ category: value, page: 1 });
                }}
                className="min-w-0 rounded-lg border border-white/10 bg-[#070809] px-3 py-2.5 text-xs font-semibold text-slate-300 outline-none hover:border-lime-400/50"
              >
                <option value="">All Categories</option>
                {category && !categories.includes(category) && <option value={category}>{category}</option>}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Topic"
                value={topic}
                onChange={(e) => {
                  const value = e.target.value;
                  setTopic(value);
                  setPage(1);
                  replaceCatalogUrl({ topic: value, page: 1 });
                }}
                className="min-w-0 rounded-lg border border-white/10 bg-[#070809] px-3 py-2.5 text-xs font-semibold text-slate-300 outline-none hover:border-lime-400/50"
              >
                <option value="">All Verified Topics</option>
                {topic && !topics.includes(topic) && <option value={topic}>{topic}</option>}
                {topics.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort by"
                value={sortBy}
                onChange={(e) => {
                  const value = e.target.value === "difficulty" ? "difficulty" : "problem_id";
                  setSortBy(value);
                  setPage(1);
                  replaceCatalogUrl({ sortBy: value, page: 1 });
                }}
                className="min-w-0 rounded-lg border border-white/10 bg-[#070809] px-3 py-2.5 text-xs font-semibold text-slate-300 outline-none hover:border-lime-400/50"
              >
                <option value="problem_id">Newest problem ID</option>
                <option value="difficulty">Sort by difficulty</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex w-fit items-center rounded-lg border border-white/10 bg-[#070809] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setStatus("all");
                  replaceCatalogUrl({ status: "all", page: 1 });
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  status === "all" ? "bg-lime-400/15 text-lime-200" : "text-slate-400 hover:text-white"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus("unsolved");
                  replaceCatalogUrl({ status: "unsolved", page: 1 });
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  status === "unsolved" ? "bg-lime-400/15 text-lime-200" : "text-slate-400 hover:text-white"
                }`}
              >
                Unsolved
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus("solved");
                  replaceCatalogUrl({ status: "solved", page: 1 });
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  status === "solved" ? "bg-lime-400/15 text-lime-200" : "text-slate-400 hover:text-lime-300"
                }`}
              >
                Solved
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span role="status">
                {loadingList
                  ? "Finding problems…"
                  : catalogError
                    ? ""
                    : `${total} ${total === 1 ? "problem" : "problems"}`}
              </span>
              {hasFilters && (
                <button
                  type="button"
                  className="font-semibold text-lime-300 hover:underline"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>

        {(needsRepairTotal > 0 || includeIncomplete) && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3 text-xs text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {needsRepairTotal} {needsRepairTotal === 1 ? "problem needs" : "problems need"} updated details.
              <button type="button" className="ml-2 min-h-11 font-semibold underline underline-offset-4" onClick={() => {
                setIncludeIncomplete(!includeIncomplete);
                setPage(1);
                replaceCatalogUrl({includeIncomplete: !includeIncomplete, page: 1});
              }}>{includeIncomplete ? "Show ready problems only" : "Include incomplete entries"}</button>
            </p>
          </div>
        )}

        {summaryError && (
          <div role="alert" className="flex flex-wrap gap-3 text-sm text-amber-200">
            Progress could not be loaded.
            <button type="button" className="underline" onClick={() => setSummaryRevision((r) => r + 1)}>
              Retry progress
            </button>
          </div>
        )}
        {catalogError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{catalogError}</span>
            <button
              type="button"
              className="ml-auto underline"
              onClick={() => setCatalogRevision((r) => r + 1)}
            >
              Retry
            </button>
          </div>
        )}

        {pick && (
          <section
            aria-label="Suggested practice"
            className="flex flex-col gap-3 rounded-2xl border border-lime-400/20 bg-lime-400/5 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-lime-300">
                {pick.status === "attempted" ? "Continue where you left off" : "Suggested from this page"}
              </p>
              <p className="mt-1 break-words font-semibold text-white"><span className="sr-only">Suggested problem: </span>{pick.title}</p>
              <p className="mt-1 text-xs capitalize text-slate-300">
                {[pick.difficulty, pick.category].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button
              type="button"
              id={`coding-pick-${pick.id}`}
              onClick={event => openProblem(pick.id, event.currentTarget.id)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-black hover:bg-lime-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-300"
            >
              <Play aria-hidden="true" className="h-4 w-4" />
              {pick.status === "attempted" ? "Resume problem" : "Try suggestion"}
            </button>
          </section>
        )}

        {/* Problem Catalog */}
        {catalogError ? null : loadingList ? (
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0D10]">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-16 border-b border-white/[0.06] bg-[#0E1012] animate-pulse last:border-0"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0B0D10] p-12 text-center">
            <Layers className="h-10 w-10 text-slate-500 mb-3" />
            <h3 className="text-base font-semibold text-slate-200">No problems match these filters</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Try another title, topic, difficulty, or progress filter.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0D10]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="hidden md:table-header-group border-b border-white/10 bg-white/[0.025]">
                  <tr className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    <th className="px-4 py-3">Problem</th>
                    <th className="px-4 py-3">Topics</th>
                    <th className="px-4 py-3">Difficulty</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((prob) => {
                    const diff = (prob.difficulty || "unknown").toLowerCase();
                    const diffBadge =
                      diff === "easy"
                        ? "border-lime-400/20 bg-lime-400/[0.06] text-lime-300"
                        : diff === "hard"
                          ? "border-rose-400/20 bg-rose-400/[0.06] text-rose-300"
                          : diff === "medium"
                            ? "border-amber-400/20 bg-amber-400/[0.06] text-amber-300"
                            : "border-white/10 bg-white/[0.04] text-slate-300";
                    const statusLabel =
                      prob.status === "solved"
                        ? "Solved"
                        : prob.status === "attempted"
                          ? "Attempted"
                          : "Unsolved";

                    return (
                      <tr
                        key={prob.id}
                        className="grid grid-cols-[1fr_auto] items-center gap-y-2 px-4 py-4 md:table-row align-middle transition hover:bg-white/[0.025]"
                      >
                        <td className="min-w-0 md:px-4 md:py-3.5">
                          <div className="space-y-1">
                            <h3
                              className={`text-sm break-words pr-2 font-semibold ${prob.title ? "text-white" : "text-amber-200"}`}
                            >
                              {prob.title ?? "Metadata repair required"}
                            </h3>
                            <p className="font-mono text-[10px] text-slate-500">Problem ID #{prob.id}</p>
                            {prob.metadata_status === "needs_repair" && (
                              <p className="text-[11px] text-amber-300">{prob.metadata_warnings?.[0]}</p>
                            )}
                          </div>
                        </td>
                        <td className="col-span-2 min-w-0 md:px-4 md:py-3.5">
                          <div className="flex max-w-sm flex-wrap gap-1.5">
                            {prob.tags?.length > 0 ? (
                              prob.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-lime-400/15 bg-lime-400/[0.04] px-2 py-0.5 text-[10px] text-lime-200"
                                >
                                  {tag}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-500">No verified topics</span>
                            )}
                            {prob.category && (
                              <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">
                                Category: {prob.category}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="min-w-0 md:px-4 md:py-3.5">
                          <span
                            className={`rounded-full border px-2 py-1 text-[10px] font-semibold uppercase ${diffBadge}`}
                          >
                            {prob.difficulty || "Unknown"}
                          </span>
                        </td>
                        <td className="min-w-0 md:px-4 md:py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs ${
                              prob.status === "solved"
                                ? "text-lime-300"
                                : prob.status === "attempted"
                                  ? "text-slate-300"
                                  : "text-slate-500"
                            }`}
                          >
                            {prob.status === "solved" && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {statusLabel}
                          </span>
                        </td>
                        <td className="col-start-2 row-start-1 text-right md:px-4 md:py-3.5">
                          <button
                            type="button"
                            id={`coding-row-${prob.id}`}
                            onClick={event => openProblem(prob.id, event.currentTarget.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-lime-400/25 bg-lime-400/[0.06] px-3 py-2 text-xs font-semibold text-lime-200 transition hover:bg-lime-400/15"
                          >
                            {prob.can_solve ? (
                              <Play className="h-3 w-3 fill-current" />
                            ) : (
                              <AlertCircle className="h-3 w-3" />
                            )}
                            <span>
                              {prob.can_solve
                                ? prob.status === "solved"
                                  ? "Review"
                                  : "Solve"
                                : "Review metadata"}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {!catalogError && !loadingList && total > PAGE_SIZE && (
          <div className="flex flex-wrap gap-3 items-center justify-between border-t border-white/[0.08] pt-4 text-xs text-slate-400">
            <div>
              Showing <span className="font-semibold text-slate-200">{(page - 1) * PAGE_SIZE + 1}</span> to{" "}
              <span className="font-semibold text-slate-200">{Math.min(page * PAGE_SIZE, total)}</span> of{" "}
              <span className="font-semibold text-slate-200">{total}</span> problems
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const value = Math.max(1, page - 1);
                  setPage(value);
                  replaceCatalogUrl({ page: value });
                }}
                disabled={page <= 1}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <span className="px-2 font-mono font-bold text-slate-200">
                {page} / {Math.ceil(total / PAGE_SIZE)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const value = page + 1;
                  setPage(value);
                  replaceCatalogUrl({ page: value });
                }}
                disabled={page * PAGE_SIZE >= total}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </main>
    </DashboardLayout>
  );
}

export default function CodingPracticePage() {
  return (
    <Suspense fallback={<LoadingWorkspace />}>
      <CodingPracticeInner />
    </Suspense>
  );
}
