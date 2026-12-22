"use client";

import { useAuthStore } from "@/store/authStore";
import LaunchDeck from "@/components/student/LaunchDeck";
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
      <LaunchDeck mode="setup" />
    </div>
  );
}
