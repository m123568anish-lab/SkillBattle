"use client";

import Link from "next/link";
import { Check, Compass, Sparkles, Target, Trophy, Clock, ShieldCheck, ChevronRight } from "lucide-react";
import QubiraLogo from "@/components/brand/QubiraLogo";

interface Props {
  children: React.ReactNode;
  step: number;
  totalSteps?: number;
  onJumpToStep?: (step: number) => void;
  summary?: {
    languagesCount?: number;
    companiesCount?: number;
    level?: string;
    target?: string;
    goalsCount?: number;
    dailyHours?: number;
  };
}

const setupStages = [
  {
    stepIndex: 0,
    label: "Welcome",
    detail: "Setup overview & goals",
    icon: Sparkles,
  },
  {
    stepIndex: 1,
    label: "Core Stack",
    detail: "Programming languages",
    icon: Compass,
  },
  {
    stepIndex: 2,
    label: "Target Companies",
    detail: "Dream hiring tiers",
    icon: Target,
  },
  {
    stepIndex: 3,
    label: "Skill & Readiness",
    detail: "Current proficiency level",
    icon: ShieldCheck,
  },
  {
    stepIndex: 4,
    label: "Goals & Schedule",
    detail: "Daily practice commitment",
    icon: Clock,
  },
  {
    stepIndex: 5,
    label: "AI Curriculum",
    detail: "Milestone roadmap",
    icon: Trophy,
  },
];

export default function OnboardingLayout({
  children,
  step,
  totalSteps = 6,
  onJumpToStep,
  summary,
}: Props) {
  // Estimate time left based on current step
  const remainingMinutes = Math.max(1, Math.ceil((totalSteps - step) * 0.5));

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#070A11] text-[#F3F4F6] selection:bg-emerald-500/30 selection:text-white">
      {/* Background ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-[500px] w-full max-w-7xl overflow-hidden opacity-30 blur-3xl"
      >
        <div className="absolute -left-20 -top-20 h-96 w-96 rounded-full bg-emerald-500/15" />
        <div className="absolute right-0 top-10 h-96 w-96 rounded-full bg-cyan-500/15" />
        <div className="absolute left-1/3 top-32 h-64 w-64 rounded-full bg-violet-600/10" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Top Navbar */}
        <header className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#0C101A]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <Link
            href="/"
            aria-label="Qubira home"
            className="inline-flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <QubiraLogo variant="full" size="sm" />
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
              <Clock className="h-3.5 w-3.5" />
              <span>Est. {remainingMinutes} min to finish</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-400">
                Step <strong className="text-white font-bold">{Math.min(step + 1, totalSteps)}</strong> of {totalSteps}
              </span>
              <div className="h-2 w-20 sm:w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round(((step + 1) / totalSteps) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Main 2-column layout */}
        <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr] xl:grid-cols-[360px_1fr]">
          {/* Left Sidebar Steps Navigator (Desktop) */}
          <aside className="hidden lg:flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-[#0C101D]/90 p-6 backdrop-blur-xl shadow-2xl shadow-black/50">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                <Sparkles className="h-3 w-3" />
                Adaptive Journey
              </span>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-white">
                Personalized Setup
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                We use your exact targets to tailor the coding arena, mock interviews, and curriculum roadmap.
              </p>
            </div>

            {/* Stepper list */}
            <nav aria-label="Onboarding Steps" className="space-y-1.5">
              {setupStages.map((stageItem) => {
                const isComplete = step > stageItem.stepIndex;
                const isCurrent = step === stageItem.stepIndex;
                const isClickable = isComplete && onJumpToStep;
                const IconComponent = stageItem.icon;

                return (
                  <button
                    key={stageItem.label}
                    onClick={() => isClickable && onJumpToStep(stageItem.stepIndex)}
                    disabled={!isClickable}
                    type="button"
                    className={`group w-full flex items-center gap-3.5 rounded-xl border p-3 text-left transition-all duration-150 ${
                      isCurrent
                        ? "border-emerald-500/40 bg-emerald-500/10 shadow-lg shadow-emerald-950/20"
                        : isComplete
                        ? "border-white/[0.06] bg-[#0E1424]/60 hover:border-emerald-500/30 hover:bg-[#0E1424]"
                        : "border-transparent bg-transparent opacity-60"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold transition-colors ${
                        isCurrent
                          ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30"
                          : isComplete
                          ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                          : "border border-white/10 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {isComplete ? <Check className="h-4 w-4 stroke-[2.5]" /> : <IconComponent className="h-4 w-4" />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className={`block text-xs font-bold leading-none ${isCurrent ? "text-white" : isComplete ? "text-slate-200" : "text-slate-400"}`}>
                        {stageItem.label}
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-500 truncate">
                        {stageItem.detail}
                      </span>
                    </span>

                    {isComplete && (
                      <ChevronRight className="h-4 w-4 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Live Preference Summary Card */}
            {summary && (
              <div className="mt-2 rounded-2xl border border-white/[0.06] bg-[#080C16] p-4 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Your Configuration Preview
                </p>
                <div className="mt-2.5 space-y-1.5 text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tech Stack:</span>
                    <span className="font-semibold text-emerald-400">
                      {summary.languagesCount ? `${summary.languagesCount} selected` : "Pending"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Target Companies:</span>
                    <span className="font-semibold text-cyan-400">
                      {summary.companiesCount ? `${summary.companiesCount} chosen` : "Pending"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Experience Tier:</span>
                    <span className="font-semibold text-violet-400">{summary.level || "Pending"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Package Target:</span>
                    <span className="font-semibold text-amber-400">{summary.target || "Pending"}</span>
                  </div>
                </div>
              </div>
            )}
          </aside>

          {/* Right Main Step Canvas */}
          <section className="relative min-w-0 rounded-3xl border border-white/[0.08] bg-[#0C101D]/90 p-6 sm:p-8 lg:p-10 backdrop-blur-xl shadow-2xl shadow-black/50">
            {children}
          </section>
        </div>
      </div>
    </main>
  );
}
