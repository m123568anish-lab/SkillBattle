"use client";

import { useAuthStore } from "@/store/authStore";
import Horizon, { primary } from "@/components/student/Horizon";

interface Props {
  onNext: () => void;
}

export default function WelcomeStep({ onNext }: Props) {
  const user = useAuthStore((s) => s.user);
  const displayName = user?.full_name?.split(" ")[0] || user?.username || "Developer";
  return (
    <div className="space-y-6">
      <Horizon
        tone="learn"
        label="Welcome to Qubira"
        title={"Hi " + displayName + ", let’s plan your week."}
      >
        <p className="mt-4 text-sm leading-6 text-slate-100">
          Choose what to learn, where you want to work and how much time you have each day.
        </p>
        <button type="button" onClick={onNext} className={primary + " mt-6"}>
          Get Started →
        </button>
      </Horizon>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["01", "Pick your tools", "Choose languages and target companies."],
          ["02", "Set your pace", "Share your skill level, goals and daily study time."],
          ["03", "Review your plan", "Preview your roadmap before starting practice."],
        ].map(([number, title, detail]) => (
          <div key={number} className="border-t border-white/15 pt-4">
            <span className="font-mono text-xs text-teal-300">{number}</span>
            <h2 className="my-2 font-bold">{title}</h2>
            <p className="text-sm leading-6 text-slate-300">{detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
