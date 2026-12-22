"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Circle, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { BattleNav, PageHeader } from "@/components/arena";
import { api } from "@/lib/api";
import API_ENDPOINTS from "@/lib/api-constants";

interface PlacementPrepStep {
  id: string;
  title: string;
}

interface PlacementPrepResponse {
  steps: PlacementPrepStep[];
  session: {
    completed_steps?: string[];
  } | null;
}

function PlacementPrepContent() {
  const params = useSearchParams();
  const [steps, setSteps] = useState<PlacementPrepStep[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingStep, setSavingStep] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadPrep = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<PlacementPrepResponse>(API_ENDPOINTS.MATCHMAKING.PLACEMENT_PREP);
      if (!Array.isArray(data.steps)) {
        throw new Error("Placement prep returned an invalid step list.");
      }
      setSteps(data.steps);
      setDone(data.session?.completed_steps ?? []);
    } catch {
      setError("Placement preparation could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPrep();
  }, [loadPrep, reloadKey]);

  async function toggle(step: string) {
    const previous = done;
    const next = previous.includes(step)
      ? previous.filter((item) => item !== step)
      : [...previous, step];
    setDone(next);
    setSaved(false);
    setError(null);
    setSavingStep(step);

    try {
      await api.post(API_ENDPOINTS.MATCHMAKING.PLACEMENT_PREP, {
        match_id: params.get("room"),
        completed_steps: next,
        status: next.length === steps.length ? "ready" : "in_progress",
      });
      setSaved(true);
    } catch {
      setDone(previous);
      setError("Your preparation progress could not be saved. Please try again.");
    } finally {
      setSavingStep(null);
    }
  }

  const completedCount = steps.filter((step) => done.includes(step.id)).length;
  const progress = steps.length ? Math.round((completedCount / steps.length) * 100) : 0;
  const ready = steps.length > 0 && completedCount === steps.length;

  return (
    <DashboardLayout>
      <main className="mx-auto max-w-6xl space-y-6 p-4 pb-12 sm:p-7">
        <PageHeader
          title="Placement Prep"
          subtitle="A quick readiness check before you enter the arena."
          theme="battle"
          breadcrumbs={[
            { label: "Qubira Arena", href: "/battle" },
            { label: "Placement Prep", href: "/battle/placement-prep", current: true },
          ]}
        />
        <BattleNav />

        <section className="relative isolate overflow-hidden rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 shadow-[0_24px_70px_rgba(4,8,20,0.28)] sm:p-8 lg:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,var(--accent-secondary-subtle),transparent_68%)]"
          />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-[var(--accent-strong)]">
                <Sparkles aria-hidden="true" size={14} />
                Ready when you are
              </span>
              <h2 className="q-display mt-5 text-3xl text-[var(--text-primary)] sm:text-4xl">
                Get battle-ready
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
                Confirm the essentials, review how the arena works, and start your next challenge with confidence.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <ShieldCheck aria-hidden="true" size={17} className="text-[var(--accent-strong)]" />
                  Your readiness
                </div>
                <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                  {loading ? "—" : `${completedCount}/${steps.length}`}
                </span>
              </div>
              <div
                className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"
                role="progressbar"
                aria-label="Placement preparation progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={loading ? 0 : progress}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-secondary)] transition-[width] duration-300"
                  style={{ width: `${loading ? 0 : progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {loading ? "Loading your checklist…" : ready ? "All set for the arena." : `${progress}% complete`}
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-strong)]">
                  Before the match
                </p>
                <h3 className="mt-1 text-lg font-bold text-[var(--text-primary)]">Readiness checklist</h3>
              </div>
              {saved && <p role="status" className="text-xs font-medium text-emerald-500">Progress saved</p>}
            </div>

            {error && (
              <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300">
                <span>{error}</span>
                {loading ? (
                  <Loader2 aria-label="Retrying" className="h-4 w-4 animate-spin" />
                ) : (
                  <button
                    type="button"
                    onClick={() => setReloadKey((key) => key + 1)}
                    className="font-semibold underline underline-offset-4"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
                <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-[var(--accent-strong)]" />
                Loading your checklist…
              </div>
            ) : error ? (
              <div className="min-h-24" />
            ) : steps.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-default)] px-4 py-8 text-center text-sm text-[var(--text-secondary)]">
                No preparation steps are available right now.
              </p>
            ) : (
              <ol className="space-y-3">
                {steps.map((step, index) => {
                  const isDone = done.includes(step.id);
                  const isSaving = savingStep === step.id;
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        aria-pressed={isDone}
                        disabled={savingStep !== null}
                        onClick={() => void toggle(step.id)}
                        className={`group flex min-h-16 w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors disabled:cursor-wait disabled:opacity-70 sm:p-5 ${
                          isDone
                            ? "border-[var(--accent)]/35 bg-[var(--accent)]/5"
                            : "border-[var(--border-default)] bg-[var(--surface-elevated)] hover:border-[var(--accent)]/35"
                        }`}
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-bold text-[var(--text-muted)]">
                          {isSaving ? (
                            <Loader2 aria-label="Saving" className="h-4 w-4 animate-spin" />
                          ) : isDone ? (
                            <Check aria-hidden="true" className="h-5 w-5 text-[var(--accent-strong)]" />
                          ) : (
                            <span>{String(index + 1).padStart(2, "0")}</span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-[var(--text-primary)]">{step.title}</span>
                          <span className="mt-1 block text-xs text-[var(--text-muted)]">
                            {isDone ? "Confirmed" : "Tap when you have reviewed this step"}
                          </span>
                        </span>
                        {isDone ? (
                          <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--accent-strong)]" />
                        ) : (
                          <Circle aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-strong)]" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <aside className="flex flex-col justify-between rounded-3xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-5 sm:p-6">
            <div>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--accent-secondary-subtle)] text-[var(--accent-secondary)]">
                <ShieldCheck aria-hidden="true" size={21} />
              </div>
              <h3 className="mt-4 font-bold text-[var(--text-primary)]">A fair fight starts here</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                Your battle state and rewards are recorded by the server. Keep your profile current and review the match rules before you queue.
              </p>
            </div>
            <Link
              href="/battle/lobby"
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-strong)]"
            >
              Open battle lobby <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </aside>
        </section>
      </main>
    </DashboardLayout>
  );
}

export default function PlacementPrepPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-[var(--text-secondary)]">Loading placement preparation…</main>}>
      <PlacementPrepContent />
    </Suspense>
  );
}
