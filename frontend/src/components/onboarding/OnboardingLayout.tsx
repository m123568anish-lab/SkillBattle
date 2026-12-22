"use client";

import Link from "next/link";
import QubiraLogo from "@/components/brand/QubiraLogo";

interface Props {
  children: React.ReactNode;
  step: number;
  totalSteps?: number;
  onJumpToStep?: (step: number) => void;
  summary?: {
    languages?: string[];
    goals?: string[];
    languagesCount?: number;
    companiesCount?: number;
    level?: string;
    target?: string;
    goalsCount?: number;
    dailyHours?: number;
  };
}
const stages = [
  "Welcome",
  "Languages",
  "Companies",
  "Skill level",
  "Goals & schedule",
  "Build roadmap",
  "Your plan",
];
export default function OnboardingLayout({
  children,
  step,
  totalSteps = 7,
  onJumpToStep,
  summary,
}: Props) {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,#173944,#080f1e_52%)] px-4 pb-14 text-white sm:px-8">
      <div role="progressbar" aria-label="Onboarding progress" aria-valuemin={1} aria-valuemax={totalSteps} aria-valuenow={step+1} className="mx-auto grid max-w-6xl grid-cols-7 gap-1 pt-5">
        {stages.map((name, i) => (
          <div
            key={name}
            className={"h-1 rounded-full " + (i <= step ? "bg-teal-300" : "bg-slate-700")}
          />
        ))}
      </div>
      <header className="mx-auto flex max-w-6xl items-center justify-between py-6">
        <Link href="/" aria-label="Qubira home">
          <QubiraLogo variant="full" size="sm" />
        </Link>
        <span className="text-sm text-slate-300" aria-live="polite">
          Step {step + 1} of {totalSteps}
        </span>
      </header>
      <div className="mx-auto grid max-w-6xl items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#203246] to-[#101825] p-5">
          <p className="mb-4 text-xs font-bold uppercase tracking-widest text-teal-200">
            Your learning plan
          </p>
          <nav aria-label="Setup progress" className="grid grid-cols-7 gap-1 lg:grid-cols-1">
            {stages.map((title, i) => (
              <button
                key={title}
                type="button"
                aria-label={title}
                aria-current={i === step ? "step" : undefined}
                disabled={i >= step || !onJumpToStep}
                onClick={() => onJumpToStep?.(i)}
                className={
                  "flex min-h-11 items-center justify-center gap-3 rounded-xl text-sm lg:justify-start lg:px-3 " +
                  (i === step
                    ? "bg-[#dcfc70] font-bold text-slate-950"
                    : i < step
                      ? "text-teal-200 hover:bg-white/10"
                      : "text-slate-400")
                }
              >
                <span>{i < step ? "✓" : i + 1}</span>
                <span className="hidden lg:inline">{title}</span>
              </button>
            ))}
          </nav>
          <p className="mt-3 text-sm lg:hidden">{stages[step]}</p>
          {summary && step > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4 text-sm leading-6 text-slate-300">
              <h2 className="mb-3 font-semibold text-white">Your choices</h2>
              <dl className="grid gap-3 text-xs">
                {[
                  ["Languages", summary.languages?.join(", ") || "Choose your languages"],
                  ["Companies", String(summary.companiesCount ?? 0) + " selected"],
                  ["Level", summary.level],
                  ["Target", summary.target],
                  ["Goals", summary.goals?.join(", ") || "Choose your goals"],
                  ["Study time", String(summary.dailyHours) + " h/day"],
                ].map(([label, value]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-2">
                    <dt className="text-slate-400">{label}</dt>
                    <dd className="break-words text-teal-100">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {step < 5 && (
            <p className="mt-4 text-xs text-slate-300">About {Math.ceil((6 - step) / 2)} min left</p>
          )}
        </aside>
        <section
          key={step}
          className="min-w-0 rounded-3xl border border-white/10 bg-[#101825] p-4 sm:p-7"
        >
          {step > 0 && step < 5 && (
            <div className="mb-6 rounded-xl border-l-2 border-teal-300 bg-teal-300/5 px-4 py-3 text-sm leading-6 text-teal-100">
              {
                [
                  "",
                  "Pick languages you want to learn as well as those you already know.",
                  "Choose companies whose interview formats interest you.",
                  "Use your current skill level so the plan starts at the right difficulty.",
                  "Pick a daily commitment you can sustain during a busy week.",
                ][step]
              }
            </div>
          )}
          {children}
        </section>
      </div>
    </main>
  );
}
