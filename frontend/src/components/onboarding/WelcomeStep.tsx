"use client";

import { useAuthStore } from "@/store/authStore";
import { ArrowRight, Sparkles, Swords, BrainCircuit, Rocket, Target, CheckCircle2 } from "lucide-react";

interface Props {
  onNext: () => void;
}

export default function WelcomeStep({ onNext }: Props) {
  const user = useAuthStore((s) => s.user);
  const displayName = user?.full_name?.split(" ")[0] || user?.username || "Developer";

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300">
      {/* Kicker badge */}
      <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
        <Sparkles className="h-3.5 w-3.5" />
        <span>Welcome to Qubira</span>
      </div>

      {/* Main headline */}
      <div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Welcome aboard, <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">{displayName}</span>.
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
          Let&apos;s build your tailored engineering profile and custom AI learning roadmap. In the next 3 minutes, we&apos;ll configure your preferred tech stack, dream companies, and daily learning targets.
        </p>
      </div>

      {/* Three Feature Highlight Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="group rounded-2xl border border-white/[0.08] bg-[#0E1424] p-5 transition-all hover:border-emerald-500/40 hover:bg-[#12192D]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition-transform">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-bold text-base text-white">AI Roadmap</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            A week-by-week curriculum structured for your target company&apos;s interview rounds.
          </p>
        </div>

        <div className="group rounded-2xl border border-white/[0.08] bg-[#0E1424] p-5 transition-all hover:border-cyan-500/40 hover:bg-[#12192D]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 group-hover:scale-110 transition-transform">
            <Swords className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-bold text-base text-white">Skill Arena</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Real-time 1v1 multiplayer coding duels, speedrun drills, and placement simulations.
          </p>
        </div>

        <div className="group rounded-2xl border border-white/[0.08] bg-[#0E1424] p-5 transition-all hover:border-violet-500/40 hover:bg-[#12192D]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400 border border-violet-500/20 group-hover:scale-110 transition-transform">
            <Target className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-bold text-base text-white">Placement Readiness</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Automated resume analytics, mock AI interviews, and direct recruiter visibility.
          </p>
        </div>
      </div>

      {/* Summary of Steps Banner */}
      <div className="rounded-2xl border border-white/[0.06] bg-[#0A0E18] p-4 sm:p-5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          What we will set up together:
        </h4>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Languages & Stack</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>Dream Companies</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-violet-400 shrink-0" />
            <span>Skill Level & Goals</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0" />
            <span>AI Roadmap Blueprint</span>
          </div>
        </div>
      </div>

      {/* Call to action bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/[0.08]">
        <p className="text-xs text-slate-400">
          Progress is automatically saved as you move forward.
        </p>

        <button
          onClick={onNext}
          type="button"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-emerald-500/20 hover:brightness-110 active:scale-[0.98] transition-all"
        >
          <span>Get Started</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
